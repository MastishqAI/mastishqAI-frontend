import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../api";
import { Icon } from "../../components/icons.jsx";
import { useGet } from "../../hooks";
import { Can } from "../../components/admin/AdminCtx.jsx";
import { ErrorNote, Loading, Modal, ago, dateOf, nf } from "../../components/admin/parts.jsx";

export default function ReportReview() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data, loading, error, reload } = useGet(`/admin/reports/${id}`);
  const [modal, setModal] = useState(null);       // "resolve" | "bank"
  const [note, setNote] = useState("");
  const [correct, setCorrect] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  if (loading && !data) return <div className="adm-page"><Loading /></div>;
  if (error || !data) return <div className="adm-page"><Link className="adm-back" to="/admin/reports"><Icon.arrowLeft size={16} />Back to reports</Link><ErrorNote error={error || "Report not found"} /></div>;
  const { report: r, question: q, signals: s, reports } = data;
  const open = r.status === "new";

  const run = async (fn) => { setBusy(true); setErr(""); try { await fn(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  const resolve = () => run(async () => { await api.post(`/admin/reports/${id}/resolve`, { resolution: note }); setModal(null); reload(); });
  const toBank = () => run(async () => { const b = await api.post(`/admin/reports/${id}/save-to-bank`, { correctIndex: correct ?? q.correctIndex }); nav(`/admin/questions/${b.id}`); });

  return (
    <div className="adm-page">
      <Link className="adm-back" to="/admin/reports"><Icon.arrowLeft size={16} />Back to reports</Link>
      <div className="adm-head">
        <div><h1 style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>Review report <span className={`adm-chip ${open ? "red" : "green"}`}>{open ? `Open · ${reports.filter((x) => x.status === "new").length}` : "Resolved"}</span></h1>
          <p>{r.kind} · reported by {r.learner} {ago(r.at)}{q?.subject ? ` · ${q.subject}${q.topic ? ` › ${q.topic}` : ""}` : ""}</p></div>
        {open && <div className="adm-actions">
          <Can module="questions" action="create">{q && <button type="button" className="adm-btn" onClick={() => { setCorrect(q.correctIndex); setModal("bank"); }}>Save corrected copy to bank</button>}</Can>
          <Can module="reports" action="approve"><button type="button" className="adm-btn primary" onClick={() => setModal("resolve")}><Icon.check size={16} />Resolve</button></Can>
        </div>}
      </div>
      {!open && <div className="adm-note" style={{ marginBottom: 16 }}>Resolved by <b>{r.resolvedBy || "an admin"}</b> on {dateOf(r.resolvedAt)}{r.resolution ? `: ${r.resolution}` : "."}</div>}

      <div className="adm-cols">
        <div>
          <div className="adm-card">
            <h3>{q ? "Question" : "Reported item"}</h3>
            {q ? (
              <>
                <div className="adm-field"><span className="adm-lbl">Question text</span><div className="adm-in" style={{ height: "auto", padding: 14, background: "var(--gray-50)", lineHeight: "22px" }}>{q.text}</div></div>
                <div className="adm-field"><span className="adm-lbl">Options</span>
                  <div className="adm-opts">{q.options.map((o, i) => <div key={i} className={`adm-opt ${i === q.correctIndex ? "ok" : ""}`}><span className="ltr">{"ABCD"[i]}</span><span style={{ flex: 1 }}>{o}</span>{i === q.correctIndex && <span className="pick"><Icon.check size={12} /> Correct answer</span>}</div>)}</div>
                </div>
                {q.explanation && <div className="adm-field"><span className="adm-lbl">Explanation</span><div className="adm-in" style={{ height: "auto", padding: 14, background: "var(--gray-50)", lineHeight: "22px" }}>{q.explanation}</div></div>}
              </>
            ) : (
              <>
                <p className="sub" style={{ marginTop: 8 }}>The original question is no longer stored, so only what the learner saved is shown.</p>
                {r.text && <div className="adm-field"><span className="adm-lbl">Question</span><div className="adm-in" style={{ height: "auto", padding: 14, background: "var(--gray-50)" }}>{r.text}</div></div>}
                {r.answer && <div className="adm-field"><span className="adm-lbl">AI answer that was reported</span><div className="adm-in" style={{ height: "auto", padding: 14, background: "var(--gray-50)", whiteSpace: "pre-wrap" }}>{r.answer}</div></div>}
              </>
            )}
          </div>
        </div>
        <div>
          {s && (
            <div className="adm-card">
              <h3>Learner signals</h3><div className="sub">{nf(s.attempts)} answers · avg {s.avgSeconds} s</div>
              <div className="adm-bars" style={{ marginTop: 16 }}>{s.options.map((o) => <div key={o.label} className={`adm-bar ${o.correct ? "green" : ""}`}><div className="t"><span>{o.label} · {o.text}</span><span>{o.pct}%</span></div><i><u style={{ width: `${o.pct}%` }} /></i></div>)}</div>
            </div>
          )}
          <div className="adm-card">
            <h3>Learner reports</h3><div className="sub">{reports.length} about this question</div>
            <div className="adm-list">{reports.map((x) => <div key={x.id}><span className="dot">{x.learner.slice(0, 2).toUpperCase()}</span><div><p><b>{x.learner}</b> <span className="adm-chip red">{x.kind}</span></p>{x.note && <small>“{x.note}”</small>}<br /><small>{ago(x.at)}{x.status === "resolved" ? " · resolved" : ""}</small></div></div>)}</div>
          </div>
        </div>
      </div>

      {modal === "resolve" && (
        <Modal title="Resolve this report?" onClose={() => !busy && setModal(null)}>
          <p>All open reports about this question are marked resolved. Add a short note for the audit log.</p>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="What did you decide? (optional)" maxLength={300} />
          <ErrorNote error={err} />
          <div className="row"><button type="button" className="adm-btn" onClick={() => setModal(null)} disabled={busy}>Cancel</button><button type="button" className="adm-btn primary" onClick={resolve} disabled={busy}>{busy ? "Saving…" : "Resolve"}</button></div>
        </Modal>
      )}
      {modal === "bank" && q && (
        <Modal title="Save a corrected copy?" onClose={() => !busy && setModal(null)}>
          <p>Adds this question to the question bank as a draft so it can be fixed and reviewed. Choose the correct answer for the copy.</p>
          <div className="adm-opts" style={{ marginTop: 14 }}>{q.options.map((o, i) => <label key={i} className={`adm-opt ${correct === i ? "ok" : ""}`} style={{ cursor: "pointer" }}><span className="ltr">{"ABCD"[i]}</span><span style={{ flex: 1 }}>{o}</span><input type="radio" name="c" checked={correct === i} onChange={() => setCorrect(i)} /></label>)}</div>
          <ErrorNote error={err} />
          <div className="row"><button type="button" className="adm-btn" onClick={() => setModal(null)} disabled={busy}>Cancel</button><button type="button" className="adm-btn primary" onClick={toBank} disabled={busy}>{busy ? "Saving…" : "Save to bank"}</button></div>
        </Modal>
      )}
    </div>
  );
}
