import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../api";
import { Icon } from "../../components/icons.jsx";
import { useGet } from "../../hooks";
import { Avatar } from "../../components/ui.jsx";
import { Can } from "../../components/admin/AdminCtx.jsx";
import SuspendModal from "../../components/admin/SuspendModal.jsx";
import { Switch } from "../../components/admin/more.jsx";
import { ErrorNote, Loading, Modal, Stat, StatusChip, Tabs, ago, dateOf, inrf, nf } from "../../components/admin/parts.jsx";

const LABEL = { ai_chat: "Asked Mastishq AI", ai_ask: "Asked Mastishq AI", ai_doubt: "Asked a doubt in a quiz", mistake_fixed: "Fixed a Mistake Bank item", quiz_complete: "Completed a quiz", diagnostic: "Finished the diagnostic" };
const human = (t = "") => { if (LABEL[t]) return LABEL[t]; const s = t.replace(/[_-]+/g, " ").trim(); return s ? s[0].toUpperCase() + s.slice(1) : "Activity"; };
// one icon per kind of activity, as in the Figma "Recent activity" list
const iconFor = (t = "") => (/streak/.test(t) ? Icon.flame : /refer/.test(t) ? Icon.gift : /goal/.test(t) ? Icon.star : /quiz|stage|diagnostic|practice|mock/.test(t) ? Icon.target : /mistake|fix/.test(t) ? Icon.circleCheck : /ai|chat|doubt|ask/.test(t) ? Icon.sparkles : Icon.zap);
const NEEDS_REASON = new Set(["plan", "refund", "delete"]);
const DANGER = new Set(["suspend", "refund", "delete", "approve"]);
const TITLE = { suspend: "Suspend this learner?", reinstate: "Reinstate this learner?", plan: "Change plan", refund: "Issue a refund?", reset: "Password reset link", delete: "Delete this account?", cancelDelete: "Cancel deletion request?", approve: "Delete this account for good?" };
const BUTTON = { suspend: "Suspend learner", reinstate: "Reinstate", plan: "Save plan", refund: "Refund payment", reset: "Make link", delete: "Ask to delete", cancelDelete: "Cancel request", approve: "Delete account" };
const barTone = (p) => (p >= 70 ? "green" : p >= 50 ? "" : p >= 40 ? "amber" : "red");

export default function LearnerDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data, loading, error, reload } = useGet(`/admin/learners/${id}`);
  const [tab, setTab] = useState("overview");
  const [modal, setModal] = useState(null);       // suspend | reinstate | plan | refund | reset | delete | cancelDelete | approve
  const [days, setDays] = useState(30);
  const [planAction, setPlanAction] = useState("grant");
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  if (loading && !data) return <div className="adm-page"><Loading /></div>;
  if (error || !data) return <div className="adm-page"><Link className="adm-back" to="/admin/learners"><Icon.arrowLeft size={16} />Back to learners</Link><ErrorNote error={error || "Learner not found"} /></div>;
  const { learner: l, stats: s, mastery, activity, subscription: sub, billing, referrals } = data;
  const suspended = l.status === "suspended";

  const submit = async (form) => {
    setBusy(true); setErr("");
    try {
      if (modal === "suspend") await api.post(`/admin/learners/${id}/suspend`, form);
      else if (modal === "reinstate") await api.post(`/admin/learners/${id}/reinstate`, {});
      else if (modal === "plan") await api.post(`/admin/learners/${id}/plan`, { action: planAction, days: Number(days), reason });
      else if (modal === "refund") await api.post(`/admin/payments/${sub.lastPaymentId}/refund`, { reason });
      else if (modal === "delete") await api.post(`/admin/learners/${id}/delete-request`, { reason });
      else if (modal === "cancelDelete") await api.post(`/admin/learners/${id}/delete-cancel`, {});
      else if (modal === "approve") { await api.post(`/admin/learners/${id}/delete-approve`, {}); nav("/admin/learners?tab=deletion"); return; }
      else if (modal === "reset") { const r = await api.post(`/admin/learners/${id}/reset-link`, {}); setLink(r.link); setBusy(false); return; }
      setModal(null); setReason(""); reload();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const open = (m) => { setErr(""); setReason(""); setLink(""); setCopied(false); setModal(m); };
  const setControl = async (key, on) => {
    try { await api.patch(`/admin/learners/${id}/controls`, { [key]: on }); reload(); } catch (e) { setErr(e.message); }
  };

  return (
    <div className="adm-page">
      <Link className="adm-back" to="/admin/learners"><Icon.arrowLeft size={16} />Back to learners</Link>
      <div className="adm-card adm-prof-card">
        <div className="adm-prof">
          <Avatar user={l} />
          <div>
            <h2>{l.name} {l.pro && <span className="adm-chip blue">Pro · Monthly</span>} <StatusChip value={l.status} /><span className="adm-chip gray">L{l.level} · {l.levelName}</span></h2>
            <p>{[l.email, l.phone, l.city].filter(Boolean).join("  ·  ")}</p>
          </div>
          {l.role === "student" && (suspended
            ? <button type="button" className="adm-btn primary" onClick={() => { setErr(""); setModal("reinstate"); }}>Reinstate learner</button>
            : <button type="button" className="adm-btn danger" onClick={() => { setErr(""); setModal("suspend"); }}><Icon.lock size={16} />Suspend</button>)}
        </div>
        <Tabs value={tab} onChange={setTab} tabs={[{ key: "overview", label: "Overview" }, { key: "billing", label: "Billing" }, { key: "referrals", label: "Referrals" }]} />
      </div>

      {l.deletion && (
        <div className="adm-err" style={{ marginTop: 16 }}>
          Deletion requested {dateOf(l.deletion.at)}{l.deletion.reason ? ` · ${l.deletion.reason}` : ""}. {l.deletion.byMe ? "You made this request, so another admin has to approve it." : "You can approve it below under Danger zone."}
        </div>
      )}
      {suspended && <div className="adm-err" style={{ marginTop: 16 }}>Suspended {l.suspendedAt ? dateOf(l.suspendedAt) : ""}{l.suspendReason ? ` · ${l.suspendReason}` : ""}. {l.suspendedUntil ? `Ends ${dateOf(l.suspendedUntil)} on its own. ` : "Until you reinstate them. "}They are signed out and cannot sign in.</div>}

      {tab === "overview" && (
        <>
          <div className="adm-grid c4" style={{ marginTop: 16 }}>
            <Stat label="Points" value={nf(s.points)} sub={`Rank #${nf(s.rank)} of ${nf(s.ofLearners)}`} />
            <Stat label="Current streak" value={`${s.streak} ${s.streak === 1 ? "day" : "days"}`} sub={`Best: ${s.bestStreak} ${s.bestStreak === 1 ? "day" : "days"}`} />
            <Stat label="Level" value={`L${s.level}`} sub={`${l.levelName} · ${s.badges} badges earned`} />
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
                    <div key={i}><span className="dot">{(() => { const I = iconFor(a.type); return <I size={16} />; })()}</span><div style={{ flex: 1 }}><p>{human(a.type)}</p><small>{a.xp >= 0 ? "+" : ""}{a.xp} pts</small></div><small>{ago(a.at)}</small></div>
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
                <div className="hd" style={{ marginBottom: 8 }}><div><h3>Subscription</h3><div className="sub">{sub.active ? "Pro · Monthly" : "Free"}</div></div>{sub.active && <span className={`adm-chip ${sub.autopay ? "green" : "gray"}`}>{sub.autopay ? "Auto-pay on" : "Auto-pay off"}</span>}</div>
                <div className="adm-kv"><span>Amount</span><b>{sub.amount != null ? `${inrf(sub.amount)} / month` : "–"}</b></div>
                <div className="adm-kv"><span>Started</span><b>{sub.startedAt ? dateOf(sub.startedAt) : "–"}</b></div>
                <div className="adm-kv"><span>{sub.active ? (sub.autopay ? "Renews" : "Expires") : "Plan"}</span><b>{sub.active ? dateOf(sub.expires) : "No active Pro"}</b></div>
                <div className="adm-kv"><span>Last payment</span><b>{sub.lastPaidAt ? dateOf(sub.lastPaidAt) : "–"}</b></div>
                <div className="adm-kv"><span>Payments made</span><b>{sub.passes}</b></div>
                <div className="adm-kv"><span>Lifetime value</span><b>{inrf(sub.lifetime)}</b></div>
                <div className="adm-kv"><span>Bonus chats left</span><b>{sub.bonusChats}</b></div>
                {l.role === "student" && (
                  <div className="adm-pill" style={{ marginTop: 14, width: "100%" }}>
                    <Can module="learners" action="edit"><button type="button" className="adm-btn" style={{ flex: 1 }} onClick={() => { setPlanAction(sub.active ? "revoke" : "grant"); open("plan"); }}>Change plan</button></Can>
                    <Can module="subscriptions" action="edit"><button type="button" className="adm-btn" style={{ flex: 1 }} disabled={!sub.lastPaymentId} title={sub.lastPaymentId ? "" : "No paid payment to refund"} onClick={() => open("refund")}>Issue refund</button></Can>
                  </div>
                )}
              </div>
              {l.role === "student" && (
                <div className="adm-card">
                  <h3>Admin controls</h3>
                  <div className="sub" style={{ fontSize: 13, color: "var(--gray-600)" }}>Changes are written to the audit log</div>
                  <Can module="learners" action="edit" fallback={<p className="adm-empty">You can view but not change these.</p>}>
                    <div style={{ marginTop: 6 }}>
                      <div className="adm-switchrow"><span>Mastishq AI access</span><Switch checked={l.controls.ai} onChange={(v) => setControl("ai", v)} label="Mastishq AI access" /></div>
                      <div className="adm-switchrow"><span>Show on leaderboard</span><Switch checked={l.controls.leaderboard} onChange={(v) => setControl("leaderboard", v)} label="Show on leaderboard" /></div>
                      <div className="adm-switchrow"><span>Referral rewards</span><Switch checked={l.controls.referrals} onChange={(v) => setControl("referrals", v)} label="Referral rewards" /></div>
                    </div>
                    <button type="button" className="adm-btn" style={{ width: "100%", marginTop: 8 }} disabled={!l.canReset} title={l.canReset ? "" : "This learner signs in with Google, so there is no password"} onClick={() => open("reset")}><Icon.mail size={16} />Send password reset link</button>
                  </Can>
                  <Can module="learners" action="delete">
                    <div className="adm-danger">
                      <h4>Danger zone</h4>
                      <p>Deleting removes progress, Mistake Bank and AI chats for good. It needs a second admin to approve.</p>
                      {l.deletion ? (
                        <div className="adm-pill">
                          <Can module="learners" action="approve">{!l.deletion.byMe && <button type="button" className="adm-btn danger" onClick={() => open("approve")}><Icon.trash size={16} />Approve deletion</button>}</Can>
                          <button type="button" className="adm-btn" onClick={() => open("cancelDelete")}>Cancel request</button>
                        </div>
                      ) : <button type="button" className="adm-btn danger" onClick={() => open("delete")}><Icon.trash size={16} />Delete account</button>}
                    </div>
                  </Can>
                </div>
              )}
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

      {modal === "suspend" && <SuspendModal who={l.name} onClose={() => setModal(null)} onSubmit={(form) => submit(form)} busy={busy} err={err} />}
      {modal && modal !== "suspend" && (
        <Modal title={TITLE[modal]} onClose={() => !busy && setModal(null)}>
          {modal === "reinstate" && <p>{l.name} will be able to sign in again.</p>}
          {modal === "plan" && (
            <>
              <p>Give {l.name} Pro without a payment, or end their Pro now. Learners who pay by auto-pay must cancel that first.</p>
              <div className="adm-pill" style={{ marginBottom: 10 }}>
                <label><input type="radio" name="pa" checked={planAction === "grant"} onChange={() => setPlanAction("grant")} /> Give Pro</label>
                <label><input type="radio" name="pa" checked={planAction === "revoke"} onChange={() => setPlanAction("revoke")} /> End Pro</label>
              </div>
              {planAction === "grant" && <label style={{ display: "block", marginBottom: 10 }}>Days of Pro <input type="number" min="1" max="365" value={days} onChange={(ev) => setDays(ev.target.value)} aria-label="Days of Pro" style={{ width: 90, marginLeft: 8 }} /></label>}
            </>
          )}
          {modal === "refund" && <p>Refund the last payment of {inrf(sub.amount || 0)} ({sub.lastPaidAt ? dateOf(sub.lastPaidAt) : ""}) to {l.name} through Razorpay. This cannot be undone.</p>}
          {modal === "delete" && <p>This only asks for deletion. A second admin has to approve before {l.name}&apos;s progress, Mistake Bank and AI chats are removed for good.</p>}
          {modal === "cancelDelete" && <p>Cancel the deletion request for {l.name}?</p>}
          {modal === "approve" && <p>This permanently deletes {l.name}&apos;s account, progress, Mistake Bank, chats and files. Payment records are kept. It cannot be undone.</p>}
          {modal === "reset" && (link
            ? <><p>Send this one-time link to {l.name}. It works for 30 minutes.</p><input readOnly value={link} aria-label="Reset link" onFocus={(ev) => ev.target.select()} style={{ width: "100%" }} /></>
            : <p>This makes a one-time link ({l.name} sets a new password with it). It works for 30 minutes. No email is sent, you pass the link on yourself.</p>)}
          {NEEDS_REASON.has(modal) && <textarea value={reason} onChange={(ev) => setReason(ev.target.value)} placeholder="Reason (required)" maxLength={300} aria-label="Reason" />}
          <ErrorNote error={err} />
          <div className="row">
            {link
              ? <><button type="button" className="adm-btn" onClick={() => { navigator.clipboard?.writeText(link); setCopied(true); }}>{copied ? "Copied" : "Copy link"}</button><button type="button" className="adm-btn primary" onClick={() => setModal(null)}>Done</button></>
              : <>
                  <button type="button" className="adm-btn" onClick={() => setModal(null)} disabled={busy}>Cancel</button>
                  <button type="button" className={`adm-btn ${DANGER.has(modal) ? "danger" : "primary"}`} onClick={submit} disabled={busy || (NEEDS_REASON.has(modal) && !reason.trim())}>{busy ? "Saving…" : BUTTON[modal]}</button>
                </>}
          </div>
        </Modal>
      )}
    </div>
  );
}
