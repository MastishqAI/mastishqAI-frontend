import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import api from "../../api";
import { Icon } from "../../components/icons.jsx";
import { useGet } from "../../hooks";
import { Can } from "../../components/admin/AdminCtx.jsx";
import QuestionForm from "../../components/admin/QuestionForm.jsx";
import { Chip, DIFF, QSTATUS, SOURCE, downloadCsv } from "../../components/admin/more.jsx";
import { ErrorNote, Loading, Modal, nf } from "../../components/admin/parts.jsx";

const TEMPLATE = "text,optionA,optionB,optionC,optionD,correct,explanation,subject,topic,difficulty,language\nWhich article abolishes untouchability?,Article 14,Article 17,Article 15,Article 23,B,Article 17 abolishes untouchability,Polity,Fundamental Rights,easy,en\n";

function ImportModal({ onClose, onDone }) {
  const [csv, setCsv] = useState("");
  const [res, setRes] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const file = useRef(null);
  const pick = async (e) => { const f = e.target.files?.[0]; if (f) setCsv(await f.text()); };
  const go = async () => {
    setBusy(true); setErr("");
    try { const r = await api.post("/admin/questions/import", { csv }); setRes(r); onDone(); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title="Import questions from CSV" onClose={() => !busy && onClose()}>
      <p>Columns: text, optionA to optionD, correct (A to D), explanation, subject, topic, difficulty, language. Up to 500 questions. They are added as drafts.</p>
      <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
        <input ref={file} type="file" accept=".csv,text/csv" onChange={pick} style={{ display: "none" }} />
        <button type="button" className="adm-btn sm" onClick={() => file.current.click()}><Icon.upload size={16} />Choose file</button>
        <button type="button" className="adm-btn sm" onClick={() => { const u = URL.createObjectURL(new Blob([TEMPLATE], { type: "text/csv" })); const a = Object.assign(document.createElement("a"), { href: u, download: "question-template.csv" }); a.click(); URL.revokeObjectURL(u); }}>Download template</button>
      </div>
      <textarea value={csv} onChange={(e) => setCsv(e.target.value)} placeholder="…or paste CSV text here" style={{ minHeight: 120 }} aria-label="CSV text" />
      <ErrorNote error={err} />
      {res && <div className="adm-note" style={{ marginTop: 12 }}>Added <b>{res.created}</b> question{res.created === 1 ? "" : "s"}{res.skipped.length ? `, skipped ${res.skipped.length}: ` + res.skipped.slice(0, 5).map((s) => `row ${s.row} (${s.reason})`).join("; ") : ""}.</div>}
      <div className="row"><button type="button" className="adm-btn" onClick={onClose} disabled={busy}>{res ? "Close" : "Cancel"}</button>{!res && <button type="button" className="adm-btn primary" onClick={go} disabled={busy || !csv.trim()}>{busy ? "Importing…" : "Import"}</button>}</div>
    </Modal>
  );
}

export default function Questions() {
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const f = { subject: sp.get("subject") || "", topic: sp.get("topic") || "", difficulty: sp.get("difficulty") || "", source: sp.get("source") || "", language: sp.get("language") || "", status: sp.get("status") || "", q: sp.get("q") || "", page: Number(sp.get("page")) || 1 };
  const [text, setText] = useState(f.q);
  const [find, setFind] = useState("");
  const [modal, setModal] = useState(null);
  const [tick, setTick] = useState(0);
  const set = (patch) => { const n = new URLSearchParams(sp); Object.entries({ page: 1, ...patch }).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k))); if (n.get("page") === "1") n.delete("page"); setSp(n, { replace: true }); };
  useEffect(() => { const t = setTimeout(() => text !== f.q && set({ q: text }), 350); return () => clearTimeout(t); }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  const qs = new URLSearchParams({ limit: 10, page: f.page, ...Object.fromEntries(["subject", "topic", "difficulty", "source", "language", "status", "q"].filter((k) => f[k]).map((k) => [k, f[k]])), t: tick }).toString();
  const { data, loading, error } = useGet(`/admin/questions?${qs}`);
  const subjects = useGet("/admin/subjects");
  const open = data?.status?.in_review || 0;
  const tree = (data?.tree || []).filter((s) => !find || s.name.toLowerCase().includes(find.toLowerCase()));

  const create = async (v) => { const r = await api.post("/admin/questions", v); setModal(null); nav(`/admin/questions/${r.id}`); };

  return (
    <div className="adm-page">
      <div className="adm-head">
        <div><h1>Question bank</h1><p>{data ? `${nf(data.all)} questions · ${nf(open)} waiting for review` : "Questions curated by your team"}</p></div>
        <div className="adm-actions">
          <Can module="questions" action="export"><button type="button" className="adm-btn" onClick={() => downloadCsv("/admin/questions/export", "question-bank.csv")}><Icon.download size={16} />Export</button></Can>
          <Can module="questions" action="create"><button type="button" className="adm-btn" onClick={() => setModal("import")}><Icon.upload size={16} />Import CSV</button><button type="button" className="adm-btn primary" onClick={() => setModal("add")}><Icon.plus size={16} />Add question</button></Can>
        </div>
      </div>
      <ErrorNote error={error} />
      <div className="adm-bank">
        <div className="adm-card adm-tree">
          <div className="adm-search"><Icon.search size={16} /><input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search subjects" aria-label="Search subjects" /></div>
          <button type="button" className={!f.subject ? "on" : ""} onClick={() => set({ subject: "", topic: "" })}><span>All subjects</span><span>{nf(data?.all)}</span></button>
          {tree.map((s) => (
            <div key={s.name}>
              <button type="button" className={f.subject === s.name && !f.topic ? "on" : ""} onClick={() => set({ subject: s.name, topic: "" })}><span>{s.name}</span><span>{nf(s.n)}</span></button>
              {f.subject === s.name && s.topics.length > 0 && <div className="sub">{s.topics.map((t) => <button key={t.name} type="button" className={f.topic === t.name ? "on" : ""} onClick={() => set({ subject: s.name, topic: t.name })}><span>{t.name}</span><span>{nf(t.n)}</span></button>)}</div>}
            </div>
          ))}
          {data && !tree.length && <p className="sub" style={{ padding: 8 }}>No subjects yet.</p>}
        </div>
        <div className="adm-card adm-tablewrap">
          <div className="adm-filters">
            <div className="adm-search"><Icon.search size={18} /><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search question text or ID" aria-label="Search questions" /></div>
            <select className="adm-sel" value={f.difficulty} onChange={(e) => set({ difficulty: e.target.value })} aria-label="Difficulty"><option value="">Difficulty</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select>
            <select className="adm-sel" value={f.source} onChange={(e) => set({ source: e.target.value })} aria-label="Source"><option value="">Source</option><option value="expert">Expert</option><option value="ai">AI</option><option value="import">Import</option></select>
            <select className="adm-sel" value={f.status} onChange={(e) => set({ status: e.target.value })} aria-label="Status"><option value="">Status</option><option value="draft">Draft</option><option value="in_review">In review</option><option value="live">Live</option><option value="rejected">Rejected</option></select>
            <select className="adm-sel" value={f.language} onChange={(e) => set({ language: e.target.value })} aria-label="Language"><option value="">Language</option><option value="en">English</option><option value="hi">Hindi</option></select>
          </div>
          {loading && !data ? <Loading /> : (
            <table className="adm-table">
              <thead><tr><th>Question</th><th>Difficulty</th><th>Source</th><th>Status</th><th /></tr></thead>
              <tbody>{data?.questions.map((q) => (
                <tr key={q.id} className="click" onClick={() => nav(`/admin/questions/${q.id}`)}>
                  <td><div className="adm-qtext">{q.text}</div><small style={{ color: "#6B7280" }}>{q.subject}{q.topic ? ` › ${q.topic}` : ""}</small></td>
                  <td><Chip map={DIFF} value={q.difficulty} /></td><td><span className="adm-chip gray">{SOURCE[q.source]}</span></td><td><Chip map={QSTATUS} value={q.status} /></td><td><Icon.chevronRight size={18} /></td>
                </tr>
              ))}</tbody>
            </table>
          )}
          {data && data.questions.length === 0 && <div className="adm-empty">{data.all ? "No questions match these filters." : "No questions yet. Add one or import a CSV file."}</div>}
          {data && data.total > 0 && (
            <div className="adm-foot"><span>Showing {(f.page - 1) * 10 + 1}–{Math.min(f.page * 10, data.total)} of {nf(data.total)}</span>
              <div className="adm-pager"><button type="button" disabled={f.page <= 1} onClick={() => set({ page: f.page - 1 })} aria-label="Previous page"><Icon.chevronLeft size={16} /></button><span>{f.page} / {data.pages}</span><button type="button" disabled={f.page >= data.pages} onClick={() => set({ page: f.page + 1 })} aria-label="Next page"><Icon.chevronRight size={16} /></button></div>
            </div>
          )}
        </div>
      </div>
      {modal === "add" && <Modal title="Add question" onClose={() => setModal(null)}><div style={{ marginTop: 12, maxHeight: "68vh", overflowY: "auto", paddingRight: 4 }}><QuestionForm subjects={(subjects.data?.subjects || []).map((s) => s.name)} onSubmit={create} onCancel={() => setModal(null)} submitText="Create draft" /></div></Modal>}
      {modal === "import" && <ImportModal onClose={() => setModal(null)} onDone={() => setTick((t) => t + 1)} />}
    </div>
  );
}
