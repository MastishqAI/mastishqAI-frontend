import { useEffect, useState } from "react";
import api from "../../api";
import { useGet } from "../../hooks";
import { useAdmin } from "../../components/admin/AdminCtx.jsx";
import { Field, downloadCsv } from "../../components/admin/more.jsx";
import { ErrorNote, Loading, Modal, Tabs, ago, nf } from "../../components/admin/parts.jsx";

/* ---------------- Platform: plan price, AI limits ---------------- */
function Platform() {
  const { can } = useAdmin();
  const edit = can("settings", "edit");
  const { data, loading, error, reload } = useGet("/admin/settings");
  const [v, setV] = useState(null);
  const [est, setEst] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  useEffect(() => { if (data) { setV({ ...data.platform, freeLimits: { ...data.platform.freeLimits }, proLimits: { ...data.platform.proLimits } }); setEst(data.estimate); } }, [data]);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorNote error={error} />;
  if (!v) return null;
  const set = (patch) => { setOk(""); setV((x) => ({ ...x, ...patch })); };
  const setLimit = (who, k, val) => { setOk(""); setV((x) => ({ ...x, [who]: { ...x[who], [k]: val } })); };
  const save = async () => {
    setBusy(true); setErr(""); setOk("");
    try { const r = await api.patch("/admin/settings/platform", v); setEst(r.estimate); setOk("Saved. The new price and limits are live now."); reload(); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const num = (k) => <input className="adm-in" type="number" min="0" value={v[k]} onChange={(e) => set({ [k]: e.target.value })} disabled={!edit} />;
  const LIM = [["questions", "Quiz questions per day", "An easy quiz is 10 questions, medium 20, hard 40."], ["chat", "Ask AI chats per day", "Tutor and doubt-chat messages."], ["search", "Web-source answers per day", "Costs the most. 0 = not included."], ["upload", "Files read per day", "Study files and scans."]];
  const col = (who, title, sub) => (
    <div className="adm-card">
      <h3>{title}</h3><div className="sub">{sub}</div>
      {LIM.map(([k, label, hint]) => (
        <Field key={k} label={label} hint={hint}>
          <input className="adm-in" type="number" min="0" value={v[who][k]} onChange={(e) => setLimit(who, k, e.target.value)} disabled={!edit} />
        </Field>
      ))}
    </div>
  );

  return (
    <>
      {!edit && <div className="adm-note" style={{ marginBottom: 16 }}>Your role can view these settings but not change them.</div>}
      <div className="adm-grid s2b">
        <div className="adm-card">
          <h3>Pro plan price</h3><div className="sub">Charged automatically every month by auto-pay (Razorpay). Shown on the Plans screen.</div>
          <div className="adm-row2">
            <Field label="Price per month (₹)" hint="Includes GST. A new price applies to new subscriptions; people already subscribed keep the price they joined at.">{num("priceInr")}</Field>
            <Field label="Struck-out price (₹)" hint="Shown crossed out next to the price. 0 hides it.">{num("listPriceInr")}</Field>
          </div>
        </div>
        <div className="adm-card">
          <h3>AI cost controls</h3><div className="sub">Used for the cost cards in the admin console</div>
          <div className="adm-row2">
            <Field label="Rupees per US$" hint="Converts OpenAI cost (USD) to ₹.">{num("usdInr")}</Field>
            <Field label="Daily AI budget (₹)" hint="Shows a budget bar on the AI page. 0 hides it.">{num("aiBudgetInr")}</Field>
          </div>
        </div>
      </div>

      <div className="adm-grid s2b">{col("freeLimits", "Free users: daily limits", "What every learner gets for free, per day (India time). 0 means not included.")}{col("proLimits", "Pro users: daily limits", "What a paying learner gets per day. Each number must be at least the free one.")}</div>

      {est && (
        <div className="adm-card">
          <h3>Does the price cover the limits?</h3><div className="sub">A rough estimate from the saved numbers. Save first to refresh it.</div>
          <div className="adm-row4">
            <div className="adm-stat blue" style={{ marginTop: 12 }}><div className="lb">Income per Pro month</div><div className="v">₹{est.netPerMonthInr}</div><div className="s">After GST and Razorpay fees</div></div>
            <div className="adm-stat" style={{ marginTop: 12 }}><div className="lb">AI cost, typical Pro user</div><div className="v">₹{est.proTypicalInr}</div><div className="s">About {Math.round(est.typicalShare * 100)}% of the daily limits used</div></div>
            <div className={`adm-stat ${est.proMarginWorstInr < 0 ? "red" : "green"}`} style={{ marginTop: 12 }}><div className="lb">AI cost, every limit used</div><div className="v">₹{est.proWorstInr}</div><div className="s">{est.proMarginWorstInr < 0 ? `Loses ₹${Math.abs(est.proMarginWorstInr)} a month` : `Leaves ₹${est.proMarginWorstInr} a month`}</div></div>
            <div className="adm-stat" style={{ marginTop: 12 }}><div className="lb">AI cost, one free user</div><div className="v">₹{est.freeWorstInr}</div><div className="s">Every limit used · about ₹{est.freeTypicalInr} typical</div></div>
          </div>
          <p className="sub" style={{ marginTop: 12 }}>A typical Pro user {est.proMarginTypicalInr >= 0 ? `leaves about ₹${est.proMarginTypicalInr}` : `loses about ₹${Math.abs(est.proMarginTypicalInr)}`} a month after AI cost. Web-source answers and file reads cost the most per use. These are estimates from OpenAI list prices, not your real bill (see the Mastishq AI page).</p>
        </div>
      )}

      <ErrorNote error={err} />
      {ok && <div className="adm-note" style={{ marginTop: 12 }}>{ok}</div>}
      {edit && <div className="adm-actions-end"><button type="button" className="adm-btn primary" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save changes"}</button></div>}
    </>
  );
}

/* ---------------- Security: sessions, ownership ---------------- */
function Transfer({ onClose, onDone }) {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [info, setInfo] = useState(null);
  const [roleId, setRoleId] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const run = async (fn) => { setBusy(true); setErr(""); try { await fn(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  const check = () => run(async () => { const r = await api.post("/admin/settings/transfer/check", { email }); setInfo(r); setRoleId(r.roles[0]?.id || ""); setStep(2); });
  const go = () => run(async () => { await api.post("/admin/settings/transfer", { email, roleId, confirm }); setStep(4); onDone(); });
  return (
    <Modal title="Transfer ownership" onClose={() => !busy && onClose()}>
      <div className="adm-steps">{[1, 2, 3, 4].map((n) => <i key={n} className={n <= step ? "on" : ""} />)}</div>
      {step === 1 && <><p>Choose the admin who becomes the new owner and Super Admin. They must already be an admin (invite them from the Admin team page first).</p><Field label="Their Google account email"><input className="adm-in" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@gmail.com" autoFocus /></Field></>}
      {step === 2 && info && <><p><b>{info.target.name}</b> ({info.target.email}) is currently <b>{info.target.currentRole}</b>.</p><ul style={{ margin: "12px 0", paddingLeft: 18, fontSize: 14, lineHeight: "22px" }}>{info.impact.map((t) => <li key={t}>{t}</li>)}</ul>
        <Field label="The role you keep afterwards"><select className="adm-sel" style={{ width: "100%" }} value={roleId} onChange={(e) => setRoleId(e.target.value)}>{info.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
        {!info.roles.length && <div className="adm-note warn" style={{ marginTop: 12 }}>Create a role first. You need one to keep.</div>}</>}
      {step === 3 && <><p>This cannot be undone by you. Only the new owner could transfer it back. Type <b>TRANSFER</b> to confirm.</p><Field><input className="adm-in" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="TRANSFER" autoFocus /></Field></>}
      {step === 4 && <div className="adm-note">Ownership moved to <b>{info?.target.name}</b>. You now have the role you chose. Reload the page to see your new menu.</div>}
      <ErrorNote error={err} />
      <div className="row">
        {step < 4 && <button type="button" className="adm-btn" onClick={onClose} disabled={busy}>Cancel</button>}
        {step === 1 && <button type="button" className="adm-btn primary" onClick={check} disabled={busy || !email.trim()}>{busy ? "Checking…" : "Continue"}</button>}
        {step === 2 && <button type="button" className="adm-btn primary" onClick={() => setStep(3)} disabled={!roleId}>Continue</button>}
        {step === 3 && <button type="button" className="adm-btn danger" onClick={go} disabled={busy || confirm.trim() !== "TRANSFER"}>{busy ? "Transferring…" : "Transfer ownership"}</button>}
        {step === 4 && <button type="button" className="adm-btn primary" onClick={() => window.location.reload()}>Reload</button>}
      </div>
    </Modal>
  );
}

function Security() {
  const { me } = useAdmin();
  const { data, loading, error, reload } = useGet("/admin/settings/security");
  const [modal, setModal] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorNote error={error} />;
  const end = async (family) => { setBusy(true); setErr(""); try { await api.post("/admin/settings/sessions/revoke", { family }); reload(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  return (
    <>
      <div className="adm-grid s2b">
        <div className="adm-card"><h3>Sign-in</h3><p className="sub" style={{ marginTop: 6 }}>{data.twoStep}</p></div>
        <div className="adm-card"><h3>Ownership</h3><div className="sub">The owner is the one Super Admin who can transfer ownership.</div>
          <div className="adm-kv" style={{ marginTop: 8 }}><span>Owner</span><b>{data.owner ? `${data.owner.name} (${data.owner.email})` : "Not set"}</b></div>
          {data.isOwner && me.isSuper && <div className="adm-actions-end" style={{ marginTop: 8 }}><button type="button" className="adm-btn" onClick={() => setModal(true)}>Transfer ownership</button></div>}
        </div>
      </div>
      <div className="adm-card adm-tablewrap">
        <div className="hd"><div><h3>Admin sessions</h3><div className="sub">Where admins are signed in right now</div></div></div>
        <ErrorNote error={err} />
        {data.sessions.length ? <table className="adm-table"><thead><tr><th>Admin</th><th>Device</th><th>IP address</th><th>Signed in</th><th /></tr></thead>
          <tbody>{data.sessions.map((s) => <tr key={s.family}><td><b>{s.admin}</b><small style={{ display: "block", color: "#6B7280" }}>{s.email}</small></td><td>{s.device}</td><td>{s.ip || "–"}</td><td>{ago(s.at)}</td><td className="num">{me.isSuper && <button type="button" className="adm-btn sm" disabled={busy} onClick={() => end(s.family)}>End session</button>}</td></tr>)}</tbody></table> : <div className="adm-empty">No active admin sessions.</div>}
      </div>
      {modal && <Transfer onClose={() => setModal(false)} onDone={reload} />}
    </>
  );
}

/* ---------------- Integrations ---------------- */
function Integrations() {
  const { data, loading, error } = useGet("/admin/settings/integrations");
  if (loading && !data) return <Loading />;
  if (error) return <ErrorNote error={error} />;
  return (
    <>
      <div className="adm-note" style={{ marginBottom: 16 }}>{data.note}</div>
      <div className="adm-cards">{data.integrations.map((i) => (
        <div key={i.key} className="adm-card adm-int">
          <div><h3>{i.name}</h3><p>{i.purpose}</p><p style={{ marginTop: 8 }}>{i.detail}</p></div>
          <span className={`adm-chip dot ${i.connected ? "green" : "gray"}`}>{i.connected ? "Connected" : "Not connected"}</span>
        </div>
      ))}</div>
    </>
  );
}

/* ---------------- Data & privacy ---------------- */
function ExportModal({ onClose }) {
  const [step, setStep] = useState(1);
  const [what, setWhat] = useState("learners");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const go = async () => { setBusy(true); setErr(""); try { await downloadCsv(`/admin/settings/export/${what}?confirm=EXPORT`, `${what}.csv`); setStep(3); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  return (
    <Modal title="Export data" onClose={() => !busy && onClose()}>
      <div className="adm-steps">{[1, 2, 3].map((n) => <i key={n} className={n <= step ? "on" : ""} />)}</div>
      {step === 1 && <><p>Choose what to download as a CSV file. Contact details are masked unless your role may see them.</p>
        <div className="adm-opts" style={{ marginTop: 12 }}>{[["learners", "Learners", "Name, plan, exam, status, points, streak"], ["payments", "Payments", "Date, learner, order, amount, status"]].map(([k, t, d]) => <label key={k} className={`adm-opt ${what === k ? "ok" : ""}`} style={{ cursor: "pointer" }}><span style={{ flex: 1 }}><b>{t}</b><small style={{ display: "block", color: "#6B7280" }}>{d}</small></span><input type="radio" name="what" checked={what === k} onChange={() => setWhat(k)} /></label>)}</div></>}
      {step === 2 && <><p>Exports contain personal data. The download is recorded in the audit log. Type <b>EXPORT</b> to confirm.</p><Field><input className="adm-in" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="EXPORT" autoFocus /></Field></>}
      {step === 3 && <div className="adm-note">Your download has started. Keep the file safe and delete it when you no longer need it.</div>}
      <ErrorNote error={err} />
      <div className="row">
        {step < 3 && <button type="button" className="adm-btn" onClick={onClose} disabled={busy}>Cancel</button>}
        {step === 1 && <button type="button" className="adm-btn primary" onClick={() => setStep(2)}>Continue</button>}
        {step === 2 && <button type="button" className="adm-btn primary" onClick={go} disabled={busy || confirm.trim() !== "EXPORT"}>{busy ? "Preparing…" : "Export"}</button>}
        {step === 3 && <button type="button" className="adm-btn primary" onClick={onClose}>Done</button>}
      </div>
    </Modal>
  );
}

function Privacy() {
  const { can } = useAdmin();
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="adm-card">
        <div className="adm-int"><div><h3>Export data</h3><p>Download learners or payments as CSV for reports or backups.</p></div>{can("settings", "export") ? <button type="button" className="adm-btn" onClick={() => setOpen(true)}>Export data</button> : <span className="adm-chip gray">Not allowed for your role</span>}</div>
      </div>
      <div className="adm-card">
        <h3>How long data is kept</h3><div className="sub">These rules run automatically in the app</div>
        <div className="adm-kv" style={{ marginTop: 8 }}><span>Uploaded study files and their text</span><b>Removed after 90 days</b></div>
        <div className="adm-kv"><span>Daily AI usage counters</span><b>Removed after 3 days</b></div>
        <div className="adm-kv"><span>Sign-in sessions</span><b>Expire after 30 days or on sign-out</b></div>
        <div className="adm-kv"><span>Learner account deletion</span><b>Learners delete their own account from Profile; their data is removed at once</b></div>
        <div className="adm-kv"><span>Admin actions</span><b>Kept in the audit log</b></div>
        <p className="sub" style={{ marginTop: 12 }}>AI chat retention and data-request handling are not configurable yet.</p>
      </div>
      {open && <ExportModal onClose={() => setOpen(false)} />}
    </>
  );
}

export default function Settings() {
  const [tab, setTab] = useState("platform");
  return (
    <div className="adm-page">
      <div className="adm-head"><div><h1>Settings</h1><p>Plan price, AI limits, security, integrations and data. Every change is written to the audit log.</p></div></div>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: "platform", label: "Plan & limits" }, { key: "security", label: "Security" }, { key: "integrations", label: "Integrations" }, { key: "privacy", label: "Data & privacy" }]} />
      {tab === "platform" && <Platform />}
      {tab === "security" && <Security />}
      {tab === "integrations" && <Integrations />}
      {tab === "privacy" && <Privacy />}
    </div>
  );
}
