import { useState } from "react";
import api from "../../../api";
import { useGet } from "../../../hooks";
import { useAdmin } from "../AdminCtx.jsx";
import { Switch } from "../more.jsx";
import { ErrorNote, Loading, ago } from "../parts.jsx";
import { Card, Row } from "./bits.jsx";
import { IDLE_OPTIONS, Methods } from "./GeneralTab.jsx";

const SESSION_OPTIONS = [[0, "No limit"], [4, "4 hours"], [8, "8 hours"], [12, "12 hours"], [24, "24 hours"], [72, "3 days"]];

// where admins are signed in right now (this table existed before the redesign and is kept)
function Sessions() {
  const { me } = useAdmin();
  const { data, loading, error, reload } = useGet("/admin/settings/security");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorNote error={error} />;
  const end = async (family) => { setBusy(true); setErr(""); try { await api.post("/admin/settings/sessions/revoke", { family }); reload(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  return (
    <div className="adm-card adm-tablewrap" style={{ marginTop: 16 }}>
      <div className="hd"><div><h3>Admin sessions</h3><div className="sub">Where admins are signed in right now</div></div></div>
      <ErrorNote error={err} />
      {data.sessions.length ? <table className="adm-table"><thead><tr><th>Admin</th><th>Device</th><th>IP address</th><th>Signed in</th><th /></tr></thead>
        <tbody>{data.sessions.map((s) => <tr key={s.family}><td><b>{s.admin}</b><small style={{ display: "block", color: "#6B7280" }}>{s.email}</small></td><td>{s.device}</td><td>{s.ip || "–"}</td><td>{ago(s.at)} ago</td><td className="num">{me.isSuper && <button type="button" className="adm-btn sm" disabled={busy} onClick={() => end(s.family)}>End session</button>}</td></tr>)}</tbody></table> : <div className="adm-empty">No active admin sessions.</div>}
    </div>
  );
}

export default function SecurityTab({ data, draft, setSection, edit, isSuper }) {
  const s = draft.security;
  const sup = edit && isSuper;
  const set = (x) => setSection("security", x);
  return (
    <>
      {!isSuper && <div className="adm-note" style={{ marginBottom: 16 }}>Only the Super Admin can change Security settings.</div>}
      <Card title="Authentication" sub="Applies to every admin account" chip={<span className="adm-chip purple">Super Admin only</span>}>
        <Row title="Require two-factor sign-in for all admins" hint={`${data.admins} admin${data.admins === 1 ? "" : "s"} · Two-factor codes are not built yet`} soon><Switch checked={false} disabled label="Require two-factor sign-in" /></Row>
        <div className="st-sub">Allowed admin sign-in methods</div>
        <Methods s={s} set={set} disabled={!sup} />
        <Row title="Password policy" hint="Passwords need at least 6 characters. A stricter policy is not available yet." soon className="st-top"><button type="button" className="adm-btn sm" disabled>Edit policy</button></Row>
        <Row title="Lock account after failed attempts" hint={s.lockAttempts ? `${s.lockAttempts} wrong passwords → ${s.lockMinutes}-minute lockout` : "Admins can try a password any number of times"}>
          <select className="adm-sel" value={s.lockAttempts} onChange={(e) => set({ lockAttempts: Number(e.target.value) })} disabled={!sup} aria-label="Lock account after failed attempts"><option value={0}>Off</option><option value={3}>3 attempts</option><option value={5}>5 attempts</option><option value={10}>10 attempts</option></select></Row>
      </Card>
      <Card title="Session rules" sub="How long admins stay signed in" className="st-gap">
        <div className="adm-row2" style={{ marginTop: 0 }}>
          <div className="adm-field"><label htmlFor="s-idle">Sign out idle admins after</label>
            <select id="s-idle" className="adm-sel full" value={s.idleMinutes} onChange={(e) => set({ idleMinutes: Number(e.target.value) })} disabled={!sup}><option value={0}>Never</option>{IDLE_OPTIONS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></div>
          <div className="adm-field"><label htmlFor="s-max">Maximum session length</label>
            <select id="s-max" className="adm-sel full" value={s.maxSessionHours} onChange={(e) => set({ maxSessionHours: Number(e.target.value) })} disabled={!sup}>{SESSION_OPTIONS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></div>
        </div>
        <Row title="Remember trusted devices" hint="Skip OTP for 30 days on a device that has signed in before" soon><Switch checked={false} disabled label="Remember trusted devices" /></Row>
        <Row title="Alert owner on new-country sign-in" hint="Email + push to the Super Admin when an admin signs in from a new country" soon><Switch checked={false} disabled label="Alert owner on new-country sign-in" /></Row>
      </Card>
      <Sessions />
    </>
  );
}
