import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../api";
import { Icon } from "../../components/icons.jsx";
import { useGet } from "../../hooks";
import { Switch } from "../../components/admin/more.jsx";
import { ErrorNote, Loading, Modal } from "../../components/admin/parts.jsx";
import { DeleteRoleModal } from "./Roles.jsx";

const ACTIONS = ["view", "create", "edit", "delete", "approve", "export"];
const A_LABEL = { view: "View", create: "Create", edit: "Edit", delete: "Delete", approve: "Approve", export: "Export" };
const HOURS = [[0, "No extra limit"], [1, "1 hour"], [4, "4 hours"], [8, "8 hours"], [12, "12 hours"], [24, "24 hours"], [72, "3 days"], [168, "7 days"]];
const DAYS = [[0, "Never"], [7, "After 7 days"], [30, "After 30 days"], [90, "After 90 days"], [180, "After 180 days"], [365, "After 1 year"]];

// same quick sets as the server (lib/permissions.js)
function quick(modules, name) {
  const out = {};
  for (const m of modules) {
    if (m.locked) continue;
    if (name === "read-only") out[m.key] = m.actions.includes("view") ? ["view"] : [];
    else if (name === "editor") out[m.key] = m.actions.filter((a) => ["view", "create", "edit"].includes(a));
    else out[m.key] = m.actions.filter((a) => a !== "delete" || m.key !== "settings");
  }
  return Object.fromEntries(Object.entries(out).filter(([, a]) => a.length));
}
const same = (a, b) => JSON.stringify(Object.entries(a).filter(([, v]) => v.length).sort()) === JSON.stringify(Object.entries(b).filter(([, v]) => v.length).sort());

// the highest thing a role can do in a module, as a chip for the summary
const RANK = ["approve", "delete", "edit", "create", "export", "view"];
const chipFor = (m, acts) => {
  const top = RANK.find((a) => acts.includes(a));
  if (top === "approve") return ["green", m.key === "reports" ? "Resolve" : "Approve"];
  if (top === "delete") return ["amber", "Delete"];
  if (top === "edit" || top === "create") return ["blue", A_LABEL[top]];
  return ["gray", A_LABEL[top] || "View"];
};

// a group checkbox that can show "some selected"
function GroupBox({ state, onChange, disabled, label }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.indeterminate = state === "some"; }, [state]);
  return <input ref={ref} type="checkbox" className="rl-gbox" aria-label={label} checked={state === "all"} disabled={disabled} onChange={onChange} />;
}

export default function RoleEditor() {
  const { id } = useParams();
  const nav = useNavigate();
  const editing = !!id;
  const one = useGet(editing ? `/admin/roles/${id}` : "/admin/roles");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [perms, setPerms] = useState({});
  const [assignTo, setAssignTo] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [sent, setSent] = useState(null);              // the invite link made when the role was created
  const [copied, setCopied] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [sessionHours, setSessionHours] = useState(0);
  const [accessDays, setAccessDays] = useState(0);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const modules = one.data?.modules || [];
  const role = one.data?.role;
  const assignable = one.data?.assignable || [];
  const system = !!role?.system;
  useEffect(() => { if (role) { setName(role.name); setDescription(role.description); setPerms(role.permissions); setSessionHours(role.sessionHours || 0); setAccessDays(role.accessDays || 0); } }, [role]);

  const groups = useMemo(() => { const g = []; for (const m of modules) { const last = g[g.length - 1]; if (last?.name === m.group) last.items.push(m); else g.push({ name: m.group, items: [m] }); } return g; }, [modules]);
  const total = Object.values(perms).reduce((n, a) => n + a.length, 0);
  const active = modules.filter((m) => (perms[m.key] || []).length);
  const which = ["read-only", "editor", "full"].find((n) => same(quick(modules, n), perms)) || (total ? "custom" : "");
  const masked = !(perms.learner_pii || []).includes("view");
  const members = role?.members ?? 0;

  const toggle = (m, a) => setPerms((p) => {
    const cur = p[m.key] || [];
    let next = cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a];
    if (a !== "view" && next.includes(a) && m.actions.includes("view") && !next.includes("view")) next = ["view", ...next];   // any action needs view
    if (a === "view" && !next.includes("view")) next = [];                                                                  // no view, no access
    return { ...p, [m.key]: next };
  });
  // tick or clear a whole group at once
  const toggleGroup = (g) => setPerms((p) => {
    const items = g.items.filter((m) => !m.locked);
    const full = items.every((m) => (p[m.key] || []).length === m.actions.length);
    const next = { ...p };
    for (const m of items) next[m.key] = full ? [] : [...m.actions];
    return next;
  });
  const setMask = (on) => setPerms((p) => ({ ...p, learner_pii: on ? [] : ["view"] }));

  const save = async () => {
    setBusy(true); setErr("");
    const body = { name, description, permissions: perms, sessionHours, accessDays, ...(assignTo && { assignTo }), ...(!editing && inviteEmail.trim() && { invite: { name: inviteName, email: inviteEmail } }) };
    try {
      const r = editing ? await api.patch(`/admin/roles/${id}`, body) : await api.post("/admin/roles", body);
      if (r.warning) { setErr(`Role saved, but: ${r.warning}`); setBusy(false); return; }
      if (r.invite) { setSent(r.invite); setBusy(false); return; }
      nav("/admin/roles");
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  if (one.loading && !one.data) return <div className="adm-page"><Loading /></div>;
  if (one.error) return <div className="adm-page"><Link className="adm-back" to="/admin/roles"><Icon.arrowLeft size={16} />Back to roles</Link><ErrorNote error={one.error} /></div>;

  const canSave = !system && !busy && name.trim().length >= 3 && total > 0;
  const actions = (
    <div className="rl-actions">
      <Link className="adm-btn" to="/admin/roles">Cancel</Link>
      {!system && <button type="button" className="adm-btn danger soft" onClick={() => (editing ? setConfirm(true) : setDiscard(true))} disabled={busy}>Delete</button>}
      {!system && <button type="button" className="adm-btn primary" onClick={save} disabled={!canSave}><Icon.check size={16} />{busy ? "Saving…" : editing ? "Save role" : "Create role"}</button>}
    </div>
  );

  return (
    <div className="adm-page">
      <Link className="adm-back" to="/admin/roles"><Icon.arrowLeft size={16} />Back to roles</Link>
      <div className="adm-head">
        <div><h1>{editing ? (system ? "View role" : "Edit role") : "Create a new role"}</h1><p>Pick what this role can see and do. Members get access the moment you {editing ? "save" : "create"} it — every change is written to the audit log.</p></div>
        {actions}
      </div>
      {system && <div className="adm-note" style={{ marginBottom: 16 }}>This is a built-in template, so it cannot be edited or deleted. Create a custom role to change what it allows.</div>}
      <ErrorNote error={err} />

      <div className="adm-grid s3">
        <div className="adm-card">
          <h3>1 · Role details</h3><div className="sub">Name it after the job, not the person</div>
          <label className="adm-mlabel" htmlFor="rl-name" style={{ marginTop: 16 }}>Role name</label>
          <input id="rl-name" className="adm-in" value={name} onChange={(e) => setName(e.target.value)} disabled={system} maxLength={60} placeholder="For example: Content Reviewer · Hindi" />
          <div className="adm-hint">Shown on the role card and in the audit log</div>
          {!system && (
            <>
              <div className="adm-mlabel">Assign this role to</div>
              {!editing && (
                <div className="adm-row2" style={{ marginTop: 0 }}>
                  <div>
                    <label className="adm-hint" htmlFor="rl-uname" style={{ marginTop: 0, display: "block", marginBottom: 4 }}>User name</label>
                    <input id="rl-uname" className="adm-in" value={inviteName} onChange={(e) => setInviteName(e.target.value)} maxLength={80} placeholder="For example: Ravi Srinivas" />
                    <div className="adm-hint">Person who will hold this role</div>
                  </div>
                  <div>
                    <label className="adm-hint" htmlFor="rl-email" style={{ marginTop: 0, display: "block", marginBottom: 4 }}>Email address</label>
                    <input id="rl-email" className="adm-in" type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} maxLength={120} placeholder="name@yourdomain.com" />
                    <div className="adm-hint">We make an invite link for this email (valid 7 days)</div>
                  </div>
                </div>
              )}
              <label className="adm-hint" htmlFor="rl-member" style={{ marginTop: 12, display: "block", marginBottom: 4 }}>Or give it to an admin who is already on the team</label>
              <select id="rl-member" className="adm-sel full" value={assignTo} onChange={(e) => setAssignTo(e.target.value)}>
                <option value="">{assignable.length ? "Choose an admin (optional)" : "No other admins yet"}</option>
                {assignable.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.email}</option>)}
              </select>
            </>
          )}
          <label className="adm-mlabel" htmlFor="rl-desc">Description</label>
          <textarea id="rl-desc" className="adm-in" style={{ height: 96 }} value={description} onChange={(e) => setDescription(e.target.value)} disabled={system} maxLength={300} placeholder="What does this role do?" />
          <div className="adm-count">{description.length} / 300</div>
          <div className="adm-hint">Shown on the role card and to members</div>
        </div>

        <div className="adm-card">
          <h3>Role summary</h3><div className="sub">Updates as you choose permissions</div>
          <div className="rl-big"><b>{total}</b> <span>permissions across {active.length} module{active.length === 1 ? "" : "s"}</span></div>
          <div className="adm-summary">
            {active.slice(0, 8).map((m) => { const [tone, text] = chipFor(m, perms[m.key]); return <div key={m.key}><span>{m.label}</span><span className={`adm-chip ${tone}`}>{text}</span></div>; })}
            {active.length > 8 && <small style={{ color: "var(--gray-500)" }}>+ {active.length - 8} more modules</small>}
            {masked && <div><span>Learner PII</span><span className="adm-chip red">No access</span></div>}
            {!active.length && <small style={{ color: "var(--gray-500)" }}>Nothing selected yet.</small>}
          </div>
        </div>
      </div>

      <div className="adm-card adm-tablewrap">
        <div className="hd" style={{ alignItems: "center" }}>
          <div><h3>2 · Permissions</h3><div className="sub">{total} selected · greyed-out actions don&apos;t apply to that module</div></div>
          {!system && (
            <div className="adm-quick"><span>Quick set:</span>
              {[["read-only", "Read-only"], ["editor", "Editor"], ["full", "Full access"]].map(([k, l]) => <button key={k} type="button" className={which === k ? "on" : ""} onClick={() => setPerms(quick(modules, k))}>{which === k && <Icon.check size={13} />}{l}</button>)}
              <button type="button" className={which === "custom" ? "on" : ""} disabled={which !== "custom"}>{which === "custom" && <Icon.check size={13} />}Custom</button>
              <button type="button" className="link" onClick={() => setPerms({})}>Clear all</button>
            </div>
          )}
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="adm-table adm-perm">
            <thead><tr><th>Module</th>{ACTIONS.map((a) => <th key={a} className="c">{A_LABEL[a]}</th>)}</tr></thead>
            <tbody>{groups.map((g) => {
              const sel = g.items.reduce((n, m) => n + (perms[m.key] || []).length, 0);
              const all = g.items.reduce((n, m) => n + m.actions.length, 0);
              const items = g.items.filter((m) => !m.locked);
              const chosen = items.reduce((n, m) => n + (perms[m.key] || []).length, 0), possible = items.reduce((n, m) => n + m.actions.length, 0);
              const state = !chosen ? "none" : chosen === possible ? "all" : "some";
              return (
                <GroupRows key={g.name} g={g} sel={sel} all={all} state={state} onGroup={() => toggleGroup(g)} perms={perms} toggle={toggle} system={system} />
              );
            })}</tbody>
          </table>
        </div>
        <div className="rl-foot"><Icon.info size={15} /><span>Export permissions download learner data as a spreadsheet. Deleting a learner&apos;s account always needs a second admin to approve it.</span></div>
      </div>

      <div className="adm-card">
        <h3>3 · Security &amp; data access</h3><div className="sub">Guardrails applied to everyone in this role</div>
        <div className="adm-switchrow" style={{ marginTop: 8 }}>
          <div><b>Require two-factor sign-in</b><div className="adm-hint" style={{ marginTop: 2 }}>Admins sign in with Google, so Google&apos;s own 2-step verification protects every account.</div></div>
          <span className="adm-chip green dot">Handled by Google</span>
        </div>
        <div className="adm-switchrow">
          <div><b>Mask learner email &amp; phone</b><div className="adm-hint" style={{ marginTop: 2 }}>Shows a••••@gmail.com and +91 98•••• 4410. Turn off to give the contact-details permission.</div></div>
          <Switch checked={masked} onChange={setMask} disabled={system} label="Mask learner email and phone" />
        </div>
        <div className="adm-row2" style={{ marginTop: 8 }}>
          <div>
            <label className="adm-mlabel" htmlFor="rl-sess">Session timeout</label>
            <select id="rl-sess" className="adm-sel full" value={sessionHours} onChange={(e) => setSessionHours(Number(e.target.value))} disabled={system}>{HOURS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            <div className="adm-hint">Members sign in again after this long.</div>
          </div>
          <div>
            <label className="adm-mlabel" htmlFor="rl-exp">Access expires</label>
            <select id="rl-exp" className="adm-sel full" value={accessDays} onChange={(e) => setAccessDays(Number(e.target.value))} disabled={system}>{DAYS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            <div className="adm-hint">Counted from the day a member is given this role.</div>
          </div>
        </div>
      </div>

      <div className="adm-stickybar">
        <span style={{ fontSize: 14, color: "var(--gray-600)" }}>{total} permissions · {active.length} modules · {members + (assignTo ? 1 : 0)} member{members + (assignTo ? 1 : 0) === 1 ? "" : "s"}</span>
        {actions}
      </div>

      {sent && (
        <Modal title="Invite link ready" onClose={() => nav("/admin/roles")}>
          <p>Role created. Send this one-time link to <b>{sent.name || sent.email}</b> ({sent.email}). They open it, sign in with that Google account, and get <b>{sent.role}</b>. It works for 7 days. No email is sent from here, so pass the link on yourself.</p>
          <input readOnly value={sent.link} aria-label="Invite link" onFocus={(e) => e.target.select()} style={{ width: "100%" }} />
          <div className="row"><button type="button" className="adm-btn" onClick={() => { navigator.clipboard?.writeText(sent.link); setCopied(true); }}>{copied ? "Copied" : "Copy link"}</button><button type="button" className="adm-btn primary" onClick={() => nav("/admin/roles")}>Done</button></div>
        </Modal>
      )}
      {discard && (
        <Modal title="Discard this role?" onClose={() => setDiscard(false)}>
          <p>Nothing has been saved yet. Discarding throws away what you filled in.</p>
          <div className="row"><button type="button" className="adm-btn" onClick={() => setDiscard(false)}>Keep editing</button><button type="button" className="adm-btn danger" onClick={() => nav("/admin/roles")}>Discard</button></div>
        </Modal>
      )}
      {confirm && <DeleteRoleModal role={{ id, name, members, names: (role?.people || []).map((p) => p.short) }} onClose={() => setConfirm(false)} onDone={() => nav("/admin/roles")} />}
    </div>
  );
}

function GroupRows({ g, sel, all, state, onGroup, perms, toggle, system }) {
  return (
    <>
      <tr className="grp"><td colSpan={7}>
        <span className="rl-g"><GroupBox state={state} onChange={onGroup} disabled={system || g.items.every((m) => m.locked)} label={`Select all in ${g.name}`} /><b>{g.name}</b><span>{sel} of {all} selected</span>{g.name === "Administration" && <span className="adm-chip red" style={{ marginLeft: "auto" }}>Sensitive</span>}</span>
      </td></tr>
      {g.items.map((m) => (
        <tr key={m.key} className={m.locked ? "lock" : ""}>
          <td><b>{m.label}</b><small>{m.desc}</small></td>
          {ACTIONS.map((a) => {
            const applies = m.actions.includes(a);
            return (
              <td key={a} className="c">
                <input type="checkbox" className={applies && !m.locked ? "" : "na"} aria-label={`${m.label}: ${A_LABEL[a]}`} checked={(perms[m.key] || []).includes(a)} disabled={system || m.locked || !applies} onChange={() => toggle(m, a)} />
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}
