import { useState } from "react";
import api from "../../../api";
import { Icon } from "../../icons.jsx";
import { useGet } from "../../../hooks";
import { useAdmin } from "../AdminCtx.jsx";
import { downloadXls } from "../more.jsx";
import { ErrorNote, Modal, dateOf } from "../parts.jsx";

// the three-step header shared by both flows: "1 Choose … — 2 Review … — 3 Verify …"
function Steps({ labels, step }) {
  return (
    <div className="dz-steps">
      {labels.map((t, i) => (
        <div key={t} className={i + 1 === step ? "on" : i + 1 < step ? "done" : ""}><span>{i + 1 < step ? <Icon.check size={12} /> : i + 1}</span><b>{t}</b></div>
      ))}
    </div>
  );
}

/* ---------- Transfer Super Admin ownership ---------- */
function Transfer({ onClose, onDone }) {
  const [step, setStep] = useState(1);
  const [q, setQ] = useState("");
  const [pick, setPick] = useState(null);
  const [info, setInfo] = useState(null);
  const [roleId, setRoleId] = useState("");
  const [confirm, setConfirm] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const cand = useGet("/admin/settings/transfer/candidates");
  const list = (cand.data?.admins || []).filter((a) => `${a.name} ${a.email}`.toLowerCase().includes(q.trim().toLowerCase()));
  const run = async (fn) => { setBusy(true); setErr(""); try { await fn(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  const review = () => run(async () => { const r = await api.post("/admin/settings/transfer/check", { email: pick.email }); setInfo(r); setRoleId(r.roles[0]?.id || ""); setStep(2); });
  const go = () => run(async () => { await api.post("/admin/settings/transfer", { email: pick.email, roleId, confirm, password }); setStep(4); onDone(); });
  const head = <div className="adm-mhead plain"><span className="adm-mic red" aria-hidden><Icon.users size={20} /></span><div><h3>Transfer Super Admin ownership</h3><p>There can only be one owner. Pick who takes over.</p></div><button type="button" className="adm-iconbtn" onClick={() => !busy && onClose()} aria-label="Close"><Icon.x size={18} /></button></div>;
  return (
    <Modal title="Transfer ownership" head={head} wide onClose={() => !busy && onClose()}>
      {step < 4 && <Steps labels={["Choose new owner", "Review impact", "Verify it’s you"]} step={step} />}
      {step === 1 && (
        <>
          <label className="st-search dz-search"><Icon.search size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search admins by name or email" aria-label="Search admins" /></label>
          <div className="dz-list">
            {cand.loading && !cand.data ? <p className="sub">Loading…</p> : list.length === 0 ? <p className="sub">{cand.data?.admins.length ? "No admin matches." : "There is no other admin yet. Invite one from the Admin team page first."}</p> : list.map((a) => (
              <label key={a.id} className={pick?.id === a.id ? "on" : ""}><input type="radio" name="owner" checked={pick?.id === a.id} onChange={() => setPick(a)} /><span><b>{a.name}</b><small>{a.role} · {a.email} · admin since {dateOf(a.since)}</small></span></label>
            ))}
          </div>
          <div className="adm-note st-warn" style={{ cursor: "default" }}><Icon.info size={18} /><div><b>The transfer takes effect immediately</b><p>The new owner gets unrestricted access. Only they could hand ownership back.</p></div></div>
        </>
      )}
      {step === 2 && info && (
        <>
          <p><b>{info.target.name}</b> ({info.target.email}) is currently <b>{info.target.currentRole}</b>.</p>
          <ul className="dz-impact">{info.impact.map((t) => <li key={t}>{t}</li>)}</ul>
          <label className="adm-mlabel" htmlFor="dz-role">The role you keep afterwards</label>
          <select id="dz-role" className="adm-sel full" value={roleId} onChange={(e) => setRoleId(e.target.value)}>{info.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
          {!info.roles.length && <div className="adm-note warn" style={{ marginTop: 12 }}>Create a role first. You need one to keep.</div>}
        </>
      )}
      {step === 3 && (
        <>
          <p>This cannot be undone by you. Type <b>TRANSFER</b>{cand.data?.needsPassword ? " and enter your password" : ""} to confirm.</p>
          <label className="adm-mlabel" htmlFor="dz-c">Type TRANSFER</label><input id="dz-c" className="adm-in" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="TRANSFER" autoFocus />
          {cand.data?.needsPassword && <><label className="adm-mlabel" htmlFor="dz-p">Your password</label><input id="dz-p" className="adm-in" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></>}
        </>
      )}
      {step === 4 && <div className="adm-note ok" style={{ cursor: "default" }}>Ownership moved to <b>{pick?.name}</b>. You now have the role you chose. Reload the page to see your new menu.</div>}
      <ErrorNote error={err} />
      <div className="dz-foot">
        <small>{step < 4 ? `Step ${step} of 3` : ""}</small>
        <div className="row" style={{ margin: 0 }}>
          {step < 4 && <button type="button" className="adm-btn" onClick={step === 1 ? onClose : () => setStep(step - 1)} disabled={busy}>{step === 1 ? "Cancel" : "Back"}</button>}
          {step === 1 && <button type="button" className="adm-btn primary" onClick={review} disabled={busy || !pick}>{busy ? "Checking…" : "Continue"}<Icon.arrowRight size={14} /></button>}
          {step === 2 && <button type="button" className="adm-btn primary" onClick={() => setStep(3)} disabled={!roleId}>Continue<Icon.arrowRight size={14} /></button>}
          {step === 3 && <button type="button" className="adm-btn danger" onClick={go} disabled={busy || confirm.trim() !== "TRANSFER" || (cand.data?.needsPassword && !password)}>{busy ? "Transferring…" : "Transfer ownership"}</button>}
          {step === 4 && <button type="button" className="adm-btn primary" onClick={() => window.location.reload()}>Reload</button>}
        </div>
      </div>
    </Modal>
  );
}

/* ---------- Export all platform data ---------- */
const SETS = [["learners", "Learners & profiles", "Name, plan, exam, status, points, streak", "/admin/settings/export/learners?confirm=EXPORT", "learners.xls"], ["payments", "Payments & billing", "Payments, amounts and statuses", "/admin/settings/export/payments?confirm=EXPORT", "payments.xls"], ["audit", "Admin audit log", "Every admin action, up to 5,000 rows", "/admin/audit/export", "audit-log.xls"]];
function ExportModal({ onClose, can }) {
  const sets = SETS.filter(([k]) => k !== "audit" || can("audit", "export"));
  const [step, setStep] = useState(1);
  const [sel, setSel] = useState(["learners", "payments"]);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const toggle = (k) => setSel((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));
  const go = async () => {
    setBusy(true); setErr("");
    try { for (const [k, , , path, file] of sets.filter(([k]) => sel.includes(k))) await downloadXls(path, file); setStep(3); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const head = <div className="adm-mhead plain"><span className="adm-mic red" aria-hidden><Icon.download size={20} /></span><div><h3>Export all platform data</h3><p>Excel files of what you choose. Contact details are masked unless your role may see them.</p></div><button type="button" className="adm-iconbtn" onClick={() => !busy && onClose()} aria-label="Close"><Icon.x size={18} /></button></div>;
  return (
    <Modal title="Export data" head={head} wide onClose={() => !busy && onClose()}>
      <Steps labels={["Choose data", "Verify it’s you", "Download"]} step={step} />
      {step === 1 && (
        <>
          <div className="adm-mlabel" style={{ marginTop: 0 }}>What to include</div>
          <div className="dz-checks">{sets.map(([k, t, d]) => <label key={k} className={sel.includes(k) ? "on" : ""}><input type="checkbox" checked={sel.includes(k)} onChange={() => toggle(k)} /><span><b>{t}</b><small>{d}</small></span></label>)}</div>
          <div className="adm-mlabel">Format</div>
          <div className="st-pills"><span className="st-pill on"><Icon.check size={13} />Excel (.xls)</span></div>
        </>
      )}
      {step === 2 && <><p>Exports contain personal data. Every download is written to the audit log. Type <b>EXPORT</b> to confirm.</p><label className="adm-mlabel" htmlFor="ex-c">Type EXPORT</label><input id="ex-c" className="adm-in" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="EXPORT" autoFocus /></>}
      {step === 3 && <div className="adm-note ok" style={{ cursor: "default" }}>Your download{sel.length === 1 ? " has" : "s have"} started ({sel.length} file{sel.length === 1 ? "" : "s"}). Keep the files safe and delete them when you no longer need them.</div>}
      <ErrorNote error={err} />
      <div className="dz-foot">
        <small>{step < 3 ? `Step ${step} of 3` : ""}</small>
        <div className="row" style={{ margin: 0 }}>
          {step < 3 && <button type="button" className="adm-btn" onClick={step === 1 ? onClose : () => setStep(1)} disabled={busy}>{step === 1 ? "Cancel" : "Back"}</button>}
          {step === 1 && <button type="button" className="adm-btn primary" onClick={() => setStep(2)} disabled={!sel.length}>Continue<Icon.arrowRight size={14} /></button>}
          {step === 2 && <button type="button" className="adm-btn primary" onClick={go} disabled={busy || confirm.trim() !== "EXPORT"}>{busy ? "Preparing…" : "Export"}</button>}
          {step === 3 && <button type="button" className="adm-btn primary" onClick={onClose}>Done</button>}
        </div>
      </div>
    </Modal>
  );
}

export default function DangerZone() {
  const { me, can } = useAdmin();
  const sec = useGet("/admin/settings/security");
  const [open, setOpen] = useState("");
  const owner = !!(me.isSuper && sec.data?.isOwner);
  return (
    <section className="st-danger">
      <h3>Danger zone</h3>
      <p className="sub">These actions need your confirmation and are written to the audit log</p>
      <div className="st-drow"><div><b>Transfer Super Admin ownership</b><small>Hand the owner role to another admin. You&apos;ll keep the role you choose.</small></div>
        {owner ? <button type="button" className="adm-btn danger" onClick={() => setOpen("transfer")}>Transfer ownership</button> : <span className="adm-chip gray">Owner only</span>}</div>
      <div className="st-drow"><div><b>Export all platform data</b><small>Excel export of learners, payments and the audit log. Contact details are masked unless your role may see them.</small></div>
        {can("settings", "export") ? <button type="button" className="adm-btn danger" onClick={() => setOpen("export")}>Request export</button> : <span className="adm-chip gray">Not allowed for your role</span>}</div>
      {open === "transfer" && <Transfer onClose={() => setOpen("")} onDone={sec.reload} />}
      {open === "export" && <ExportModal onClose={() => setOpen("")} can={can} />}
    </section>
  );
}
