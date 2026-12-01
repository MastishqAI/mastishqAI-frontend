import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../../../api";
import { Icon } from "../../icons.jsx";
import { useGet } from "../../../hooks";
import { Switch } from "../more.jsx";
import { ErrorNote, Loading, Modal, Stat, dateOf } from "../parts.jsx";
import { Card, Row, Soon } from "./bits.jsx";

const CHAT = [[30, "30 days", "Smallest footprint"], [90, "90 days", "Recommended for most"], [180, "180 days", ""], [365, "1 year", "Longest history"]];
const chatLabel = (d) => (d === 0 ? "Forever" : d === 365 ? "1 year" : `${d} days`);
const KIND = { export: "Export", deletion: "Deletion" };
const STATUS = { pending: ["amber", "Pending"], completed: ["green", "Completed"], rejected: ["gray", "Declined"] };

// "Keep AI chat history for": choose a period, see how many chats go tonight
function RetentionModal({ current, onClose, onDone }) {
  const [days, setDays] = useState(current || 90);
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const pre = useGet(`/admin/settings/retention-preview?days=${days}`);
  const n = pre.data?.chats ?? 0;
  const go = async () => { setBusy(true); setErr(""); try { const r = await api.post("/admin/settings/chat-retention", { days, notify }); onDone(r); } catch (e) { setErr(e.message); setBusy(false); } };
  const head = <div className="adm-mhead plain"><span className="adm-mic" aria-hidden><Icon.clock size={20} /></span><div><h3>Keep AI chat history for</h3><p>Currently {chatLabel(current)}</p></div><button type="button" className="adm-iconbtn" onClick={onClose} aria-label="Close"><Icon.x size={18} /></button></div>;
  return (
    <Modal title="Keep AI chat history for" head={head} onClose={() => !busy && onClose()}>
      <div className="st-radios">
        {CHAT.map(([v, t, s]) => (
          <label key={v} className={days === v ? "on" : ""}><input type="radio" name="chat" checked={days === v} onChange={() => setDays(v)} /><span><b>{t}</b><small>{v === current ? "Current setting" : s}</small></span></label>
        ))}
      </div>
      {n > 0 && <div className="adm-note warn st-warn"><Icon.alertTriangle size={18} /><div><b>{n.toLocaleString("en-IN")} chat{n === 1 ? "" : "s"} will be deleted tonight</b><p>Chats older than {chatLabel(days)} are removed at 2:00 AM IST. Learners can still download their own history until then.</p></div></div>}
      {n === 0 && !pre.loading && <p className="sub" style={{ marginTop: 12 }}>No chats are older than {chatLabel(days)} right now.</p>}
      <label className="st-check"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} disabled={n === 0} />Notify learners in the app before the deletion runs</label>
      <ErrorNote error={err} />
      <div className="row"><button type="button" className="adm-btn" onClick={onClose} disabled={busy}>Cancel</button><button type="button" className="adm-btn primary" onClick={go} disabled={busy || days === current}>{busy ? "Saving…" : "Save & schedule"}</button></div>
    </Modal>
  );
}

function GrievanceModal({ cur, onClose, onDone }) {
  const [name, setName] = useState(cur.grievanceName || "");
  const [email, setEmail] = useState(cur.grievanceEmail || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const go = async () => { setBusy(true); setErr(""); try { await api.patch("/admin/settings/config", { privacy: { grievanceName: name, grievanceEmail: email } }); onDone(); } catch (e) { setErr(e.message); setBusy(false); } };
  return (
    <Modal title="Grievance officer" onClose={() => !busy && onClose()}>
      <p>The person learners can write to about their data. This is the contact the DPDP Act asks you to publish.</p>
      <label className="adm-mlabel" htmlFor="gv-name">Name</label><input id="gv-name" className="adm-in" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Full name" />
      <label className="adm-mlabel" htmlFor="gv-mail">Email</label><input id="gv-mail" className="adm-in" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={120} placeholder="dpo@yourdomain.com" />
      <ErrorNote error={err} />
      <div className="row"><button type="button" className="adm-btn" onClick={onClose} disabled={busy}>Cancel</button><button type="button" className="adm-btn primary" onClick={go} disabled={busy}>{busy ? "Saving…" : "Save"}</button></div>
    </Modal>
  );
}

function Processors({ list, onClose }) {
  return (
    <Modal title="Processors" onClose={onClose}>
      <p>Services that handle learner data on your behalf.</p>
      <ul className="st-plist">{list.map((p) => <li key={p}><Icon.check size={16} />{p}</li>)}</ul>
      <div className="row"><button type="button" className="adm-btn primary" onClick={onClose}>Close</button></div>
    </Modal>
  );
}

function Requests({ rows, onClose }) {
  return (
    <Modal title="Learner data requests" wide onClose={onClose}>
      {rows.length === 0 ? <p>No requests yet.</p> : <div className="st-reqs">{rows.map((r) => <ReqRow key={`${r.kind}${r.id}`} r={r} />)}</div>}
      <div className="row"><button type="button" className="adm-btn primary" onClick={onClose}>Close</button></div>
    </Modal>
  );
}

function ReqRow({ r }) {
  const [tone, label] = STATUS[r.status] || ["gray", r.status];
  return (
    <div className="st-req">
      <div><b>{r.who} · {KIND[r.kind]}</b><small>{r.status === "pending" ? `Asked ${dateOf(r.when)} · due in ${r.dueInDays} days` : `${r.source === "admin" ? "Approved by two admins" : "Done by the learner"} · ${dateOf(r.when)}`}</small></div>
      <span className={`adm-chip ${tone}`}>{label}</span>
      {r.status === "pending" && <Link className="adm-btn sm" to="/admin/learners?tab=deletion">Review</Link>}
    </div>
  );
}

export default function PrivacyTab({ draft, setSection, edit, isSuper }) {
  const { data, loading, error, reload } = useGet("/admin/settings/privacy");
  const [modal, setModal] = useState("");
  const [note, setNote] = useState("");
  const p = draft.privacy;
  const sup = edit && isSuper;
  if (loading && !data) return <Loading />;
  if (error) return <ErrorNote error={error} />;
  const st = data.stats;
  const avg = st.avgDays == null ? "–" : `${st.avgDays} d`;
  return (
    <>
      {!isSuper && <div className="adm-note" style={{ marginBottom: 16 }}>Only the Super Admin can change Data &amp; privacy settings.</div>}
      {note && <div className="adm-note ok" role="status" onClick={() => setNote("")} style={{ marginBottom: 16 }}>{note}</div>}
      <div className="adm-grid c4">
        <Stat tone="amber" label="Open requests" value={st.open} sub={`${st.dueThisWeek} due this week`} />
        <Stat label="Exports this month" value={st.exports} sub="Learners download their own data" />
        <Stat label="Deletions this month" value={st.deletions} sub={`${st.graceDays}-day grace period is not applied yet`} />
        <Stat tone="green" label="Avg. response time" value={avg} sub={`Legal limit is ${st.legalDays} days`} />
      </div>
      <div className="st-cols" style={{ marginTop: 24 }}>
        <div className="st-col">
          <Card title="Data retention" sub="DPDP Act 2023 · applies to every learner" chip={<span className="adm-chip green">Compliant</span>}>
            <Row title="Keep AI chat history for" hint="Older chats are deleted every night at 2:00 AM">
              <button type="button" className="st-pick" onClick={() => setModal("retention")} disabled={!sup}>{chatLabel(p.chatDays)}<Icon.chevronDown size={14} /></button></Row>
            <Row title="Keep quiz attempts & scores for" hint="Needed for leaderboards and progress reports" soon="Not applied yet">
              <select className="adm-sel" value={p.quizYears} onChange={(e) => setSection("privacy", { quizYears: Number(e.target.value) })} disabled={!sup} aria-label="Keep quiz attempts">{[[1, "1 year"], [2, "2 years"], [3, "3 years"], [5, "5 years"]].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Row>
            <Row title="Keep payment records for" hint="Required under GST law · stored anonymised after account deletion"><span className="adm-chip gray">8 years · locked</span></Row>
            <Row title="Delete accounts inactive for 3 years" hint="Learners are emailed 30 days before" soon="Not running yet"><Switch checked={p.deleteInactive} onChange={(on) => setSection("privacy", { deleteInactive: on })} disabled={!sup} label="Delete accounts inactive for 3 years" /></Row>
            <Row title="Grace period before deletion" hint="Learners can cancel a deletion within this window" soon="Not applied yet">
              <select className="adm-sel" value={p.graceDays} onChange={(e) => setSection("privacy", { graceDays: Number(e.target.value) })} disabled={!sup} aria-label="Grace period before deletion">{[[0, "None"], [7, "7 days"], [14, "14 days"], [30, "30 days"]].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Row>
          </Card>
          <Card title="Consent & cookies" sub="What learners agree to">
            <Row title="Ask for marketing consent at sign-up" hint="Unticked by default" soon="Not applied yet"><Switch checked={p.marketingConsent} onChange={(on) => setSection("privacy", { marketingConsent: on })} disabled={!sup} label="Ask for marketing consent" /></Row>
            <Row title={<>Parental consent for learners under 18 <span className="adm-chip purple st-soon">Required</span></>} hint="Verified with a guardian OTP before the first quiz" soon="Not applied yet"><Switch checked={p.parental} onChange={(on) => setSection("privacy", { parental: on })} disabled={!sup} label="Parental consent" /></Row>
            <Row title="Cookie banner" hint="Essential cookies only until the learner accepts" soon="Not applied yet"><Switch checked={p.cookieBanner} onChange={(on) => setSection("privacy", { cookieBanner: on })} disabled={!sup} label="Cookie banner" /></Row>
            <Row title="Privacy policy" hint="The page learners read from the app footer"><Link className="st-link" to="/legal/privacy" target="_blank"><Icon.externalLink size={14} /> Open</Link></Row>
          </Card>
        </div>
        <div className="st-col">
          <Card title="Learner data requests" sub="Account deletions and exports, newest first" chip={<button type="button" className="adm-btn sm" onClick={() => setModal("requests")}>Review all <Icon.arrowRight size={14} /></button>}>
            {data.requests.length === 0 ? <p className="sub">No requests yet.</p> : <div className="st-reqs">{data.requests.slice(0, 4).map((r) => <ReqRow key={`${r.kind}${r.id}`} r={r} />)}</div>}
          </Card>
          <Card title="Data protection" sub="Who is accountable and where data lives">
            <Row title="Grievance officer" hint={data.protection.grievanceName || data.protection.grievanceEmail ? `${data.protection.grievanceName} · ${data.protection.grievanceEmail}` : "Not set yet"}>{sup && <button type="button" className="st-link" onClick={() => setModal("grievance")}>Edit</button>}</Row>
            <Row title="Data storage region" hint={data.protection.region}>{data.protection.inIndia && <span className="adm-chip green">In India</span>}</Row>
            <Row title="Processors" hint={data.protection.processors.join(", ")}><button type="button" className="st-link" onClick={() => setModal("processors")}>View list</button></Row>
          </Card>
        </div>
      </div>
      {modal === "retention" && <RetentionModal current={p.chatDays} onClose={() => setModal("")} onDone={(r) => { setModal(""); setNote(r.notified ? `Saved. ${r.notified} learner${r.notified === 1 ? " was" : "s were"} notified.` : "Saved. The nightly clean-up uses the new period."); setSection("privacy", { chatDays: r.chatDays }); reload(); window.dispatchEvent(new Event("settings-saved")); }} />}
      {modal === "grievance" && <GrievanceModal cur={p} onClose={() => setModal("")} onDone={() => { setModal(""); setNote("Grievance officer saved."); setSection("privacy", {}); reload(); window.dispatchEvent(new Event("settings-saved")); }} />}
      {modal === "processors" && <Processors list={data.protection.processors} onClose={() => setModal("")} />}
      {modal === "requests" && <Requests rows={data.requests} onClose={() => setModal("")} />}
    </>
  );
}
