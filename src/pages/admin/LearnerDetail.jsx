import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../../api";
import { Icon } from "../../components/icons.jsx";
import { useGet } from "../../hooks";
import { Avatar } from "../../components/ui.jsx";
import { ErrorNote, Loading, Modal, PlanChip, Stat, StatusChip, Tabs, ago, dateOf, inrf, nf } from "../../components/admin/parts.jsx";

const human = (t = "") => { const s = t.replace(/[_-]+/g, " ").trim(); return s ? s[0].toUpperCase() + s.slice(1) : "Activity"; };
const barTone = (p) => (p >= 70 ? "green" : p >= 50 ? "" : p >= 40 ? "amber" : "red");

export default function LearnerDetail() {
  const { id } = useParams();
  const { data, loading, error, reload } = useGet(`/admin/learners/${id}`);
  const [tab, setTab] = useState("overview");
  const [modal, setModal] = useState(null);       // "suspend" | "reinstate"
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  if (loading && !data) return <div className="adm-page"><Loading /></div>;
  if (error || !data) return <div className="adm-page"><Link className="adm-back" to="/admin/learners"><Icon.arrowLeft size={16} />Back to learners</Link><ErrorNote error={error || "Learner not found"} /></div>;
  const { learner: l, stats: s, mastery, activity, subscription: sub, billing, referrals } = data;
  const suspended = l.status === "suspended";

  const submit = async () => {
    setBusy(true); setErr("");
    try {
      await api.post(`/admin/learners/${id}/${modal}`, modal === "suspend" ? { reason } : {});
      setModal(null); setReason(""); reload();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="adm-page">
      <Link className="adm-back" to="/admin/learners"><Icon.arrowLeft size={16} />Back to learners</Link>
      <div className="adm-card adm-prof-card">
        <div className="adm-prof">
          <Avatar user={l} />
          <div>
            <h2>{l.name} {l.pro && <PlanChip pro />} <StatusChip value={l.status} /><span className="adm-chip gray">L{l.level}</span></h2>
            <p>{[l.email, l.phone, l.city].filter(Boolean).join("  ·  ")}</p>
          </div>
          {l.role === "student" && (suspended
            ? <button type="button" className="adm-btn primary" onClick={() => { setErr(""); setModal("reinstate"); }}>Reinstate learner</button>
            : <button type="button" className="adm-btn danger" onClick={() => { setErr(""); setModal("suspend"); }}><Icon.lock size={16} />Suspend</button>)}
        </div>
        <Tabs value={tab} onChange={setTab} tabs={[{ key: "overview", label: "Overview" }, { key: "billing", label: "Billing" }, { key: "referrals", label: "Referrals" }]} />
      </div>

      {suspended && <div className="adm-err" style={{ marginTop: 16 }}>Suspended {l.suspendedAt ? dateOf(l.suspendedAt) : ""}{l.suspendReason ? ` · ${l.suspendReason}` : ""}. They are signed out and cannot sign in.</div>}

      {tab === "overview" && (
        <>
          <div className="adm-grid c4" style={{ marginTop: 16 }}>
            <Stat label="Points" value={nf(s.points)} sub={`Rank #${nf(s.rank)} of ${nf(s.ofLearners)}`} />
            <Stat label="Current streak" value={`${s.streak} ${s.streak === 1 ? "day" : "days"}`} sub={`Best: ${s.bestStreak} ${s.bestStreak === 1 ? "day" : "days"}`} />
            <Stat label="Level" value={`L${s.level}`} sub={`${s.badges} badges earned`} />
            <Stat label="Questions solved" value={nf(s.answered)} sub={s.accuracy == null ? "No accuracy yet" : `${s.accuracy}% accuracy`} />
          </div>
          <div className="adm-cols">
            <div>
              <div className="adm-card">
                <div className="hd"><div><h3>Subject mastery</h3><div className="sub">{l.exam || "No target exam"} · from finished quizzes</div></div></div>
                {mastery.length ? (
                  <div className="adm-bars">{mastery.map((m) => (
                    <div key={m.subject} className={`adm-bar ${barTone(m.pct)}`}><div className="t"><span>{m.subject}</span><span>{m.pct}%</span></div><i><u style={{ width: `${m.pct}%` }} /></i></div>
                  ))}</div>
                ) : <div className="adm-empty">No finished quizzes yet.</div>}
              </div>
              <div className="adm-card">
                <div className="hd"><div><h3>Recent activity</h3><div className="sub">Latest points earned</div></div></div>
                {activity.length ? (
                  <div className="adm-list">{activity.map((a, i) => (
                    <div key={i}><span className="dot"><Icon.zap size={16} /></span><div style={{ flex: 1 }}><p>{human(a.type)}</p><small>{a.xp >= 0 ? "+" : ""}{a.xp} pts</small></div><small>{ago(a.at)}</small></div>
                  ))}</div>
                ) : <div className="adm-empty">No activity yet.</div>}
              </div>
            </div>
            <div>
              <div className="adm-card">
                <h3>Account details</h3>
                <div style={{ marginTop: 8 }}>
                  <div className="adm-kv"><span>Joined</span><b>{dateOf(l.joined)}</b></div>
                  <div className="adm-kv"><span>Target exam</span><b>{l.exam || "–"}</b></div>
                  <div className="adm-kv"><span>Class</span><b>{l.className || "–"}</b></div>
                  <div className="adm-kv"><span>Daily goal</span><b>{l.dailyGoal ? `${l.dailyGoal} questions` : "–"}</b></div>
                  <div className="adm-kv"><span>Sign-in</span><b>{l.signIn}</b></div>
                  <div className="adm-kv"><span>Last login</span><b>{l.lastLogin ? `${ago(l.lastLogin.at)}${l.lastLogin.device ? ` · ${l.lastLogin.device}` : ""}` : "–"}</b></div>
                  <div className="adm-kv"><span>Referred by</span><b>{l.referredBy || "–"}</b></div>
                </div>
              </div>
              <div className="adm-card">
                <div className="hd" style={{ marginBottom: 8 }}><div><h3>Subscription</h3><div className="sub">{sub.active ? "Pro" : "Free"}</div></div>{sub.active && <span className="adm-chip green">Active</span>}</div>
                {sub.active && <div className="adm-kv"><span>Auto-pay</span><b>{sub.autopay ? "On (charged monthly)" : "Off (ends on expiry)"}</b></div>}
                <div className="adm-kv"><span>Last payment</span><b>{sub.amount != null ? inrf(sub.amount) : "–"}</b></div>
                <div className="adm-kv"><span>Paid on</span><b>{sub.lastPaidAt ? dateOf(sub.lastPaidAt) : "–"}</b></div>
                <div className="adm-kv"><span>{sub.active ? (sub.autopay ? "Paid until" : "Expires") : "Plan"}</span><b>{sub.active ? dateOf(sub.expires) : "No active Pro"}</b></div>
                <div className="adm-kv"><span>Payments made</span><b>{sub.passes}</b></div>
                <div className="adm-kv"><span>Lifetime value</span><b>{inrf(sub.lifetime)}</b></div>
                <div className="adm-kv"><span>Bonus chats left</span><b>{sub.bonusChats}</b></div>
              </div>
            </div>
          </div>
        </>
      )}

      {tab === "billing" && (
        <div className="adm-card adm-tablewrap" style={{ marginTop: 16 }}>
          <div className="hd"><div><h3>Payments</h3><div className="sub">Lifetime value {inrf(sub.lifetime)} · {sub.passes} passes</div></div></div>
          {billing.length === 0 ? <div className="adm-empty">No payments yet.</div> : (
            <table className="adm-table"><thead><tr><th>Order</th><th>Date</th><th className="num">Amount</th><th>Status</th></tr></thead>
              <tbody>{billing.map((p) => <tr key={p.id}><td>{p.orderId}</td><td>{dateOf(p.at)}</td><td className="num">{inrf(p.amount)}</td><td><StatusChip value={p.status === "paid" ? "paid" : p.status === "failed" ? "failed" : "pending"} /></td></tr>)}</tbody></table>
          )}
        </div>
      )}

      {tab === "referrals" && (
        <div className="adm-card adm-tablewrap" style={{ marginTop: 16 }}>
          <div className="hd"><div><h3>Friends invited</h3><div className="sub">{referrals.length} joined with this learner&apos;s link</div></div></div>
          {referrals.length === 0 ? <div className="adm-empty">No friends have joined with this learner&apos;s link.</div> : (
            <table className="adm-table"><thead><tr><th>Friend</th><th>Joined</th><th>Status</th></tr></thead>
              <tbody>{referrals.map((r) => <tr key={r.id}><td>{r.name}</td><td>{dateOf(r.joined)}</td><td><span className={`adm-chip dot ${r.rewarded ? "green" : "gray"}`}>{r.rewarded ? "Finished first level" : "Joined"}</span></td></tr>)}</tbody></table>
          )}
        </div>
      )}

      {modal && (
        <Modal title={modal === "suspend" ? "Suspend this learner?" : "Reinstate this learner?"} onClose={() => !busy && setModal(null)}>
          <p>{modal === "suspend" ? `${l.name} will be signed out everywhere and will not be able to sign in until you reinstate them. The reason is saved in the audit log.` : `${l.name} will be able to sign in again.`}</p>
          {modal === "suspend" && <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (required), for example: abusive chat messages" maxLength={300} aria-label="Reason" />}
          <ErrorNote error={err} />
          <div className="row">
            <button type="button" className="adm-btn" onClick={() => setModal(null)} disabled={busy}>Cancel</button>
            <button type="button" className={`adm-btn ${modal === "suspend" ? "danger" : "primary"}`} onClick={submit} disabled={busy || (modal === "suspend" && !reason.trim())}>{busy ? "Saving…" : modal === "suspend" ? "Suspend learner" : "Reinstate"}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
