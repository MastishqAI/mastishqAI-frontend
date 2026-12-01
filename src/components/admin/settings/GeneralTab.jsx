import { Switch } from "../more.jsx";
import { Card, Pill, Row } from "./bits.jsx";
import DangerZone from "./DangerZone.jsx";

export const CHAT_OPTIONS = [[0, "Keep forever"], [30, "30 days"], [90, "90 days"], [180, "180 days"], [365, "1 year"]];
export const IDLE_OPTIONS = [[15, "15 minutes"], [30, "30 minutes"], [60, "1 hour"], [120, "2 hours"]];

// the sign-in method pills; Phone OTP does not exist in the app yet
export function Methods({ s, set, disabled }) {
  const m = s.methods;
  return (
    <div className="st-pills">
      <Pill on={m.google} disabled={disabled} onClick={() => set({ methods: { ...m, google: !m.google } })}>Google Workspace SSO</Pill>
      <Pill on={m.password} disabled={disabled} onClick={() => set({ methods: { ...m, password: !m.password } })}>Email + password</Pill>
      <Pill disabled>Phone OTP</Pill>
    </div>
  );
}

const ABBR = { razorpay: "Rz", sendgrid: "SG", firebase: "FCM", ga4: "GA4" };

export default function GeneralTab({ data, draft, setSection, edit, isSuper, integrations, goTab }) {
  const g = draft.general, s = draft.security, p = draft.privacy;
  const sup = edit && isSuper;
  const four = ["razorpay", "sendgrid", "firebase", "ga4"].map((k) => integrations?.find((i) => i.key === k)).filter(Boolean);
  return (
    <>
      <div className="st-cols">
        <div className="st-col">
          <Card title="General">
            <div className="adm-row2" style={{ marginTop: 0 }}>
              <div className="adm-field"><label htmlFor="g-name">Platform name</label><input id="g-name" className="adm-in" value={g.platformName} disabled readOnly /></div>
              <div className="adm-field"><label htmlFor="g-mail">Support email</label><input id="g-mail" className="adm-in" type="email" value={g.supportEmail} onChange={(e) => setSection("general", { supportEmail: e.target.value })} disabled={!edit} maxLength={120} placeholder="help@yourdomain.com" /></div>
            </div>
            <div className="adm-row2">
              <div className="adm-field"><label htmlFor="g-lang">Default language</label>
                <select id="g-lang" className="adm-sel full" value={g.defaultLanguage} onChange={(e) => setSection("general", { defaultLanguage: e.target.value })} disabled={!edit}><option value="en">English</option><option value="hi">Hindi</option></select></div>
              <div className="adm-field"><label htmlFor="g-tz">Timezone</label>
                <select id="g-tz" className="adm-sel full" value={g.timezone} disabled><option value="Asia/Kolkata">Asia/Kolkata (IST)</option></select></div>
            </div>
            <Row title="Maintenance mode" hint="Learners see a “We’ll be right back” screen; admins can still sign in"><Switch checked={g.maintenance} onChange={(on) => setSection("general", { maintenance: on })} disabled={!edit} label="Maintenance mode" /></Row>
            {g.maintenance && <div className="adm-field" style={{ margin: "0 0 8px" }}><label htmlFor="g-mm">Message learners see</label><input id="g-mm" className="adm-in" value={g.maintenanceMessage} onChange={(e) => setSection("general", { maintenanceMessage: e.target.value })} disabled={!edit} maxLength={200} placeholder="We'll be right back. Mastishq is being updated." /></div>}
            <Row title="New sign-ups" hint="Pause registrations without affecting existing learners"><Switch checked={!g.signupsPaused} onChange={(on) => setSection("general", { signupsPaused: !on })} disabled={!edit} label="New sign-ups" /></Row>
          </Card>

          <Card title="Security" sub="Applies to every admin account" chip={<span className="adm-chip purple">Super Admin only</span>}>
            <Row title="Require two-factor sign-in for all admins" hint="Admins sign in with Google or a password. Two-factor codes are not built yet." soon><Switch checked={false} disabled label="Require two-factor sign-in" /></Row>
            <Row title="Sign out idle admins" hint={s.idleMinutes ? `After ${IDLE_OPTIONS.find((o) => o[0] === s.idleMinutes)?.[1] || `${s.idleMinutes} minutes`} without activity` : "Admins stay signed in while the page is open"}>
              <Switch checked={s.idleMinutes > 0} onChange={(on) => setSection("security", { idleMinutes: on ? 30 : 0 })} disabled={!sup} label="Sign out idle admins" /></Row>
            <div className="st-sub">Allowed admin sign-in methods</div>
            <Methods s={s} set={(x) => setSection("security", x)} disabled={!sup} />
          </Card>
        </div>

        <div className="st-col">
          <Card title="Integrations" sub="Services the platform depends on">
            <div className="st-ints">
              {four.map((i) => (
                <div key={i.key} className="st-int">
                  <span className={`st-logo ${i.key}`}>{ABBR[i.key]}</span>
                  <div><b>{i.name}</b><small>{i.blurb}</small></div>
                  <span className={`adm-chip dot ${i.status === "connected" ? "green" : i.status === "attention" ? "orange" : "gray"}`}>{i.status === "connected" ? "Connected" : i.status === "attention" ? "Needs attention" : "Not connected"}</span>
                  <button type="button" className={i.status === "connected" ? "st-link" : "adm-btn sm"} onClick={() => goTab("integrations")}>{i.status === "connected" ? "Manage" : "Connect"}</button>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Data & privacy" sub="DPDP Act 2023">
            <Row title="Keep AI chat history for" hint="Older chats are deleted automatically">
              <select className="adm-sel" value={p.chatDays} onChange={(e) => setSection("privacy", { chatDays: Number(e.target.value) })} disabled={!sup} aria-label="Keep AI chat history for">{CHAT_OPTIONS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Row>
            <Row title="Delete accounts inactive for 3 years" hint="Learners are emailed 30 days before" soon="Not running yet"><Switch checked={p.deleteInactive} onChange={(on) => setSection("privacy", { deleteInactive: on })} disabled={!sup} label="Delete accounts inactive for 3 years" /></Row>
            <Row title="Learner data requests" hint={`${data.requests?.open ?? 0} export / deletion requests waiting`}><button type="button" className="adm-btn sm" onClick={() => goTab("privacy")}>Review</button></Row>
          </Card>
        </div>
      </div>
      <DangerZone />
    </>
  );
}
