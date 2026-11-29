import { useState } from "react";
import api from "../../api";
import { Icon } from "../../components/icons.jsx";
import { useGet } from "../../hooks";
import { Can } from "../../components/admin/AdminCtx.jsx";
import { ErrorNote, Loading, Modal, nf } from "../../components/admin/parts.jsx";

export default function Subjects() {
  const { data, loading, error, reload } = useGet("/admin/subjects");
  const [q, setQ] = useState("");
  const [modal, setModal] = useState(null);          // { kind: "add" | "rename" | "delete", name? }
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const rows = (data?.subjects || []).filter((s) => s.name.toLowerCase().includes(q.toLowerCase()));

  const open = (m) => { setModal(m); setName(m.name || ""); setErr(""); };
  const submit = async () => {
    setBusy(true); setErr("");
    try {
      if (modal.kind === "add") await api.post("/admin/subjects", { name });
      else if (modal.kind === "rename") await api.patch("/admin/subjects", { from: modal.name, to: name });
      else await api.delete(`/admin/subjects?name=${encodeURIComponent(modal.name)}`);
      setModal(null); reload();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="adm-page">
      <div className="adm-head">
        <div><h1>Subjects</h1><p>{data ? `${data.subjects.length} subjects` : "Subjects"} · learners pick from these while signing up in the Mastishq app</p></div>
        <Can module="subjects" action="create"><button type="button" className="adm-btn primary" onClick={() => open({ kind: "add" })}><Icon.plus size={16} />Add subject</button></Can>
      </div>
      <ErrorNote error={error} />
      <div className="adm-card adm-tablewrap">
        <div className="adm-filters"><div className="adm-search"><Icon.search size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search subjects" aria-label="Search subjects" /></div></div>
        {loading && !data ? <Loading /> : (
          <table className="adm-table">
            <thead><tr><th>Subject name</th><th className="num">Learners</th><th className="num">Bank questions</th><th className="num">Actions</th></tr></thead>
            <tbody>{rows.map((s) => (
              <tr key={s.name}>
                <td><b>{s.name}</b></td><td className="num">{nf(s.learners)}</td><td className="num">{nf(s.questions)}</td>
                <td className="num"><Can module="subjects" action="edit"><button type="button" className="adm-btn sm" onClick={() => open({ kind: "rename", name: s.name })} aria-label={`Rename ${s.name}`}><Icon.pencil size={14} /></button></Can>{" "}
                  <Can module="subjects" action="delete"><button type="button" className="adm-btn sm" onClick={() => open({ kind: "delete", name: s.name, ...s })} aria-label={`Delete ${s.name}`}><Icon.trash size={14} /></button></Can></td>
              </tr>
            ))}</tbody>
          </table>
        )}
        {data && !rows.length && <div className="adm-empty">No subjects match.</div>}
        {data && <div className="adm-foot"><span>Showing {rows.length} of {data.subjects.length} subjects</span></div>}
      </div>
      {modal && (
        <Modal title={modal.kind === "add" ? "Add subject" : modal.kind === "rename" ? "Rename subject" : "Delete subject?"} onClose={() => !busy && setModal(null)}>
          {modal.kind === "delete" ? (
            <p>Remove <b>{modal.name}</b> from the list learners choose from? {modal.learners ? `${nf(modal.learners)} learner${modal.learners === 1 ? " has" : "s have"} already picked it and will keep it. ` : ""}{modal.questions ? `It is used by ${nf(modal.questions)} bank questions, so delete will be refused until they are moved.` : ""}</p>
          ) : (
            <><p>{modal.kind === "rename" ? "Learners and bank questions that use the old name are updated too." : "This shows up in the subject list during onboarding."}</p>
              <input className="adm-in" style={{ marginTop: 14 }} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Subject name" aria-label="Subject name" autoFocus onKeyDown={(e) => e.key === "Enter" && name.trim() && submit()} /></>
          )}
          <ErrorNote error={err} />
          <div className="row"><button type="button" className="adm-btn" onClick={() => setModal(null)} disabled={busy}>Cancel</button><button type="button" className={`adm-btn ${modal.kind === "delete" ? "danger" : "primary"}`} onClick={submit} disabled={busy || (modal.kind !== "delete" && !name.trim())}>{busy ? "Saving…" : modal.kind === "delete" ? "Delete subject" : "Save"}</button></div>
        </Modal>
      )}
    </div>
  );
}
