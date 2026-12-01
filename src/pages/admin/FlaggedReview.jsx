import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../api";
import Markdown from "../../components/Markdown.jsx";
import { Icon } from "../../components/icons.jsx";
import { useGet } from "../../hooks";
import { ErrorNote, Loading, dateOf } from "../../components/admin/parts.jsx";

const DONE = { corrected: "A corrected answer was published", original_ok: "The original answer was marked correct", dismissed: "The flag was dismissed" };

// A.11.6: what the learner asked, what the AI said, and the decision
export default function FlaggedReview() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data, loading, error, reload } = useGet(`/admin/ai/flagged/${id}`);
  const [fix, setFix] = useState("");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const f = data?.flag;
  const decide = async (action) => {
    setBusy(action); setErr("");
    try { await api.post(`/admin/ai/flagged/${id}/decision`, { action, correction: fix }); reload(); } catch (e) { setErr(e.message); } finally { setBusy(""); }
  };
  if (loading && !data) return <div className="adm-page"><Loading /></div>;
  if (error || !f) return <div className="adm-page"><Link className="adm-back" to="/admin/ai?tab=flagged"><Icon.arrowLeft size={16} />Back to Flagged</Link><ErrorNote error={error || "Not found"} /></div>;
  const open = f.status === "new";
  return (
    <div className="adm-page">
      <div className="adm-head">
        <div><h1>Review flagged answer</h1><p>{f.learner} · flagged {f.waiting} ago</p></div>
        <button type="button" className="adm-btn" onClick={() => nav("/admin/ai?tab=flagged")}>Back to Flagged</button>
      </div>
      <div className="adm-grid s3">
        <div className="adm-card">
          <h3>Conversation</h3><div className="sub">What the learner asked and what Mastishq AI replied</div>
          <div className="ai-thread" style={{ marginTop: 14 }}>
            <div className="learner"><small>Learner asked</small><p>{f.question || "(question not saved)"}</p></div>
            <div className="ai bad"><small>Mastishq AI replied</small>{f.answer ? <div className="ai-md"><Markdown text={f.answer} /></div> : <p>(answer not saved)</p>}</div>
          </div>
          {open ? (
            <div className="ai-fix"><small>Corrected answer (what the learner will see)</small>
              <textarea value={fix} onChange={(e) => setFix(e.target.value)} maxLength={2000} placeholder="Write the correct answer here…" aria-label="Corrected answer" /></div>
          ) : f.correction && <div className="ai-fix"><small>Corrected answer (published)</small><div className="ai-md"><Markdown text={f.correction} /></div></div>}
        </div>
        <div>
          <div className="adm-card">
            <h3>Why it was flagged</h3><div className="sub">Details from the learner and the system</div>
            <div className="adm-kv"><span>Flag reason</span><b>{f.reason}</b></div>
            <div className="adm-kv"><span>Flagged by</span><b>{f.flaggedBy}</b></div>
            <div className="adm-kv"><span>Flagged on</span><b>{dateOf(f.at)}</b></div>
            <div className="adm-kv"><span>Waiting for</span><b>{open ? f.waiting : "Decided"}</b></div>
          </div>
          <div className="adm-card" style={{ marginTop: 16 }}>
            <h3>Your decision</h3><div className="sub">This is saved with your name</div>
            {open ? (
              data.canDecide ? (
                <div className="ai-decide">
                  <button type="button" className="adm-btn primary" onClick={() => decide("publish")} disabled={!!busy || fix.trim().length < 3}>{busy === "publish" ? "Publishing…" : "Publish corrected answer"}</button>
                  <button type="button" className="adm-btn" onClick={() => decide("original")} disabled={!!busy}>Mark original as correct</button>
                  <button type="button" className="adm-btn" onClick={() => decide("dismiss")} disabled={!!busy}>Dismiss flag</button>
                  <small>Publishing sends the corrected answer to {f.learner.split(" ")[0]} as a notification.</small>
                </div>
              ) : <p className="adm-empty">Your role can view flagged answers but not decide on them.</p>
            ) : <div className="adm-note" style={{ marginTop: 12 }}>{DONE[f.resolution] || "Decided"}{f.decidedBy ? ` by ${f.decidedBy}` : ""}{f.decidedAt ? ` on ${dateOf(f.decidedAt)}` : ""}.</div>}
            <ErrorNote error={err} />
          </div>
        </div>
      </div>
    </div>
  );
}
