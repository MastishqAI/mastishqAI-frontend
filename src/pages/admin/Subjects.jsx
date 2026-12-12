import { useState } from "react";
import api from "../../api";
import { Icon } from "../../components/icons.jsx";
import { useGet } from "../../hooks";
import { Can } from "../../components/admin/AdminCtx.jsx";
import { ErrorNote, Loading, Modal } from "../../components/admin/parts.jsx";

const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

// head of the two-step "Add a subject" dialogs (Figma M.7.1)
const Head = ({ title, sub, onClose }) => (
  <div className="adm-mhead sb-mhead">
    <span className="adm-mic sb-mic"><Icon.lightbulb size={20} /></span>
    <div><h3>{title}</h3><p>{sub}</p></div>
    <button type="button" className="sb-x" onClick={onClose} aria-label="Close"><Icon.x size={18} /></button>
  </div>
);

export default function Subjects() {
  const { data, loading, error, reload } = useGet("/admin/subjects");
  const [q, setQ] = useState("");
  const [goalFilter, setGoalFilter] = useState("");
  // modal: { kind: "pick" | "newGoal" | "name" | "rename" | "delete", goal?, name? }
  const [modal, setModal] = useState(null);
  const [pick, setPick] = useState("");               // goal id chosen in step 1
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const goals = data?.goals || [];
  const needle = q.trim().toLowerCase();
  const shown = goals
    .filter((g) => !goalFilter || g.id === goalFilter)
    .map((g) => ({ ...g, rows: !needle || g.name.toLowerCase().includes(needle) ? g.subjects : g.subjects.filter((s) => s.toLowerCase().includes(needle)) }))
    .filter((g) => !needle || g.rows.length || g.name.toLowerCase().includes(needle));
  const shownCount = shown.reduce((n, g) => n + g.rows.length, 0);

  const close = () => !busy && setModal(null);
  const open = (m, nm = "") => { setModal(m); setName(nm); setDesc(""); setErr(""); };
  const startAdd = (goal) => (goal ? open({ kind: "name", goal }) : (setPick(goals[0]?.id || ""), open({ kind: "pick" })));
  const run = async (fn, after) => {
    setBusy(true); setErr("");
    try { const r = await fn(); after?.(r); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const createGoal = () => run(() => api.post("/admin/goals", { name, description: desc }), (r) => { reload(); open({ kind: "name", goal: r.goal }); });
  const save = () => run(async () => {
    if (modal.kind === "name") await api.post("/admin/subjects", { goalId: modal.goal.id, name });
    else await api.patch("/admin/subjects", { goalId: modal.goal.id, from: modal.name, to: name });
  }, () => { setModal(null); reload(); });
  const remove = () => run(() => api.delete(`/admin/subjects?goalId=${modal.goal.id}&name=${encodeURIComponent(modal.name)}`), () => { setModal(null); reload(); });

  return (
    <div className="adm-page">
      <div className="adm-head">
        <div>
          <h1>Subjects</h1>
          <p>{data ? `${plural(data.totalSubjects, "subject")} across ${plural(goals.length, "goal")} · ` : ""}Learners pick a goal first, then the subjects under it, while onboarding in the Mastishq app</p>
        </div>
        <Can module="subjects" action="create"><button type="button" className="adm-btn primary" onClick={() => startAdd()} disabled={!data}><Icon.plus size={16} />Add subject</button></Can>
      </div>
      <ErrorNote error={error} />
      <div className="adm-card adm-tablewrap">
        <div className="adm-filters">
          <div className="adm-search"><Icon.search size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search subjects or goals" aria-label="Search subjects or goals" /></div>
          <select className="adm-sel" value={goalFilter} onChange={(e) => setGoalFilter(e.target.value)} aria-label="Filter by goal">
            <option value="">All goals</option>
            {goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </div>
        {loading && !data ? <Loading /> : (
          <table className="adm-table sb-table">
            <thead><tr><th>Subject name</th><th className="num">Actions</th></tr></thead>
            <tbody>{shown.map((g) => [
              <tr key={g.id} className="sb-goal">
                <td>
                  <span className="sb-gname"><Icon.target size={18} /><b>{g.name}</b>
                    <span className={`sb-chip ${g.custom ? "custom" : ""}`}>{g.custom ? "Custom" : "Pre-made"}</span>
                    <span className="sb-count">{plural(g.subjects.length, "subject")}</span></span>
                  {g.description && <div className="sb-gdesc">{g.description}</div>}
                </td>
                <td className="num"><Can module="subjects" action="create"><button type="button" className="adm-btn sm" onClick={() => startAdd(g)}><Icon.plus size={14} />Add subject</button></Can></td>
              </tr>,
              ...g.rows.map((s) => (
                <tr key={`${g.id}:${s}`} className="sb-sub">
                  <td><b>{s}</b></td>
                  <td className="num">
                    <Can module="subjects" action="edit"><button type="button" className="adm-iconbtn" onClick={() => open({ kind: "rename", goal: g, name: s }, s)} aria-label={`Rename ${s}`} title="Rename"><Icon.pencil size={18} /></button></Can>
                    <Can module="subjects" action="delete"><button type="button" className="adm-iconbtn" onClick={() => open({ kind: "delete", goal: g, name: s })} aria-label={`Delete ${s}`} title="Delete"><Icon.trash size={18} /></button></Can>
                  </td>
                </tr>
              )),
              !g.rows.length && !needle && <tr key={`${g.id}:none`} className="sb-sub"><td colSpan={2} className="sb-none">No subjects under this goal yet.</td></tr>,
            ])}</tbody>
          </table>
        )}
        {data && !shown.length && <div className="adm-empty">No subjects or goals match.</div>}
        {data && <div className="adm-foot"><span>Showing {plural(shownCount, "subject")} across {plural(shown.length, "goal")}</span></div>}
      </div>

      {modal?.kind === "pick" && (
        <Modal head={<Head title="Add a subject" sub="Step 1 of 2 · Pick the goal this subject belongs to" onClose={close} />} title="Add a subject" onClose={close}>
          {[false, true].map((custom) => {
            const list = goals.filter((g) => g.custom === custom);
            return list.length ? (
              <div key={String(custom)}>
                {!custom && <div className="sb-over">Pre-made goals</div>}
                {custom && <div className="sb-over">Custom goals</div>}
                {list.map((g) => (
                  <label key={g.id} className={`sb-opt ${pick === g.id ? "on" : ""}`}>
                    <input type="radio" name="goal" checked={pick === g.id} onChange={() => setPick(g.id)} />
                    <span className="sb-radio" />
                    <span className="sb-otext"><b>{g.name}</b><small>{g.custom ? "Custom goal · created by admin" : `Pre-made${g.description ? ` · ${g.description}` : ""}`}</small></span>
                    <span className="sb-pill">{plural(g.subjects.length, "subject")}</span>
                  </label>
                ))}
              </div>
            ) : null;
          })}
          <button type="button" className="sb-new" onClick={() => open({ kind: "newGoal" })}>
            <Icon.plus size={18} /><span><b>Create a new goal</b><small>Goal not listed? Name it here, then add its subjects.</small></span>
          </button>
          <div className="row"><button type="button" className="adm-btn" onClick={close}>Cancel</button><button type="button" className="adm-btn primary" disabled={!pick} onClick={() => open({ kind: "name", goal: goals.find((g) => g.id === pick) })}>Continue<Icon.arrowRight size={16} /></button></div>
        </Modal>
      )}

      {modal?.kind === "newGoal" && (
        <Modal head={<Head title="Create a goal" sub="Step 1 of 2 · Name the goal this subject will sit under" onClose={close} />} title="Create a goal" onClose={close}>
          <button type="button" className="sb-back" onClick={() => { setPick(goals[0]?.id || ""); open({ kind: "pick" }); }}>Back to existing goals</button>
          <label className="sb-lbl" htmlFor="sb-goal">Goal name</label>
          <input id="sb-goal" className="adm-in" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. UPSC Civil Services (CSE)" autoFocus onKeyDown={(e) => e.key === "Enter" && name.trim() && createGoal()} />
          <small className="sb-help">Learners see this first while onboarding in the Mastishq app, e.g. UPSC Civil Services (CSE)</small>
          <label className="sb-lbl" htmlFor="sb-gdesc">Description <span className="sb-opt-tag">(optional)</span></label>
          <input id="sb-gdesc" className="adm-in" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={140} placeholder="e.g. Civil services prep covering Prelims, Mains and CSAT" onKeyDown={(e) => e.key === "Enter" && name.trim() && createGoal()} />
          <ErrorNote error={err} />
          <div className="row"><button type="button" className="adm-btn" onClick={close} disabled={busy}>Cancel</button><button type="button" className="adm-btn primary" disabled={busy || !name.trim()} onClick={createGoal}>{busy ? "Creating…" : "Create goal & continue"}{!busy && <Icon.arrowRight size={16} />}</button></div>
        </Modal>
      )}

      {(modal?.kind === "name" || modal?.kind === "rename") && (
        <Modal head={<Head title={modal.kind === "name" ? "Add a subject" : "Rename subject"} sub={modal.kind === "name" ? "Step 2 of 2 · Shown to learners under this goal while they onboard" : "Learners of this goal who picked it are updated too"} onClose={close} />} title="Subject" onClose={close}>
          <div className="sb-goalbox"><Icon.target size={20} /><span><small>Goal</small><b>{modal.goal.name}</b></span>
            {modal.kind === "name" && <button type="button" className="sb-link" onClick={() => { setPick(modal.goal.id); open({ kind: "pick" }); }}>Change</button>}</div>
          <label className="sb-lbl" htmlFor="sb-name">Subject name</label>
          <input id="sb-name" className="adm-in" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="e.g. Polity" autoFocus onKeyDown={(e) => e.key === "Enter" && name.trim() && save()} />
          <small className="sb-help">Use the exact name learners should see, e.g. Modern History</small>
          <ErrorNote error={err} />
          <div className="row"><button type="button" className="adm-btn" onClick={close} disabled={busy}>Cancel</button><button type="button" className="adm-btn primary" disabled={busy || !name.trim()} onClick={save}>{busy ? "Saving…" : modal.kind === "name" ? "Add subject" : "Save"}</button></div>
        </Modal>
      )}

      {modal?.kind === "delete" && (
        <Modal title="Delete subject?" onClose={close}>
          <p>Remove <b>{modal.name}</b> from <b>{modal.goal.name}</b>? Learners who already picked it keep it. It is refused while bank questions still use it.</p>
          <ErrorNote error={err} />
          <div className="row"><button type="button" className="adm-btn" onClick={close} disabled={busy}>Cancel</button><button type="button" className="adm-btn danger" onClick={remove} disabled={busy}>{busy ? "Deleting…" : "Delete subject"}</button></div>
        </Modal>
      )}
    </div>
  );
}
