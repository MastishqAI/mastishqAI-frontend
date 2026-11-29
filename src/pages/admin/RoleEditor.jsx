import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../api";
import { Icon } from "../../components/icons.jsx";
import { useGet } from "../../hooks";
import { Field } from "../../components/admin/more.jsx";
import { ErrorNote, Loading, Modal } from "../../components/admin/parts.jsx";

const ACTIONS = ["view", "create", "edit", "delete", "approve", "export"];
const A_LABEL = { view: "View", create: "Create", edit: "Edit", delete: "Delete", approve: "Approve", export: "Export" };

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

export default function RoleEditor() {
  const { id } = useParams();
  const nav = useNavigate();
  const editing = !!id;
  const one = useGet(editing ? `/admin/roles/${id}` : "/admin/roles");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [perms, setPerms] = useState({});
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const modules = one.data?.modules || [];
  const role = one.data?.role;
  const system = !!role?.system;
  useEffect(() => { if (role) { setName(role.name); setDescription(role.description); setPerms(role.permissions); } }, [role]);

  const groups = useMemo(() => { const g = []; for (const m of modules) { const last = g[g.length - 1]; if (last?.name === m.group) last.items.push(m); else g.push({ name: m.group, items: [m] }); } return g; }, [modules]);
  const total = Object.values(perms).reduce((n, a) => n + a.length, 0);
  const active = modules.filter((m) => (perms[m.key] || []).length);
  const which = ["read-only", "editor", "full"].find((n) => same(quick(modules, n), perms)) || (total ? "custom" : "");

  const toggle = (m, a) => setPerms((p) => {
    const cur = p[m.key] || [];
    let next = cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a];
    if (a !== "view" && next.includes(a) && m.actions.includes("view") && !next.includes("view")) next = ["view", ...next];   // any action needs view
    if (a === "view" && !next.includes("view")) next = [];                                                                  // no view, no access
    return { ...p, [m.key]: next };
  });

  const save = async () => {
    setBusy(true); setErr("");
    try {
      if (editing) await api.patch(`/admin/roles/${id}`, { name, description, permissions: perms });
      else await api.post("/admin/roles", { name, description, permissions: perms });
      nav("/admin/roles");
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const remove = async () => { setBusy(true); setErr(""); try { await api.delete(`/admin/roles/${id}`); nav("/admin/roles"); } catch (e) { setErr(e.message); setConfirm(false); } finally { setBusy(false); } };

  if (one.loading && !one.data) return <div className="adm-page"><Loading /></div>;
  if (one.error) return <div className="adm-page"><Link className="adm-back" to="/admin/roles"><Icon.arrowLeft size={16} />Back to roles</Link><ErrorNote error={one.error} /></div>;

  return (
    <div className="adm-page">
      <Link className="adm-back" to="/admin/roles"><Icon.arrowLeft size={16} />Back to roles</Link>
      <div className="adm-head">
        <div><h1>{editing ? (system ? "View role" : "Edit role") : "Create a new role"}</h1><p>Pick what this role can see and do. Members get access the moment you save, and every change is written to the audit log.</p></div>
      </div>
      {system && <div className="adm-note" style={{ marginBottom: 16 }}>This is a built-in template, so it cannot be edited or deleted. Create a custom role to change what it allows.</div>}
      <ErrorNote error={err} />
      <div className="adm-grid s3">
        <div className="adm-card">
          <h3>1 · Role details</h3><div className="sub">Name it after the job, not the person</div>
          <Field label="Role name"><input className="adm-in" value={name} onChange={(e) => setName(e.target.value)} disabled={system} maxLength={60} placeholder="For example: Content Reviewer · Hindi" /></Field>
          <Field label="Description" hint={`${description.length} / 300 · shown on the role card`}><textarea className="adm-in" value={description} onChange={(e) => setDescription(e.target.value)} disabled={system} maxLength={300} placeholder="What does this role do?" /></Field>
        </div>
        <div className="adm-card">
          <h3>Role summary</h3><div className="sub">Updates as you choose permissions</div>
          <div style={{ margin: "12px 0", fontSize: 14 }}><b style={{ fontSize: 24, color: "var(--blue-700)" }}>{total}</b> permissions across {active.length} module{active.length === 1 ? "" : "s"}</div>
          <div className="adm-summary">{active.map((m) => <div key={m.key}><span>{m.label}</span><span className="adm-chip blue">{(perms[m.key] || []).map((a) => A_LABEL[a]).join(", ")}</span></div>)}{!active.length && <small style={{ color: "#6B7280" }}>Nothing selected yet.</small>}</div>
        </div>
      </div>

      <div className="adm-card adm-tablewrap">
        <div className="hd" style={{ alignItems: "center" }}>
          <div><h3>2 · Permissions</h3><div className="sub">{total} selected · greyed-out actions do not apply to that module</div></div>
          {!system && <div className="adm-quick"><span style={{ fontSize: 12, color: "#6B7280" }}>Quick set:</span>
            {[["read-only", "Read-only"], ["editor", "Editor"], ["full", "Full access"]].map(([k, l]) => <button key={k} type="button" className={which === k ? "on" : ""} onClick={() => setPerms(quick(modules, k))}>{l}</button>)}
            {which === "custom" && <button type="button" className="on">Custom</button>}
            <button type="button" onClick={() => setPerms({})} style={{ border: 0, color: "var(--blue-700)" }}>Clear all</button></div>}
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="adm-table adm-perm">
            <thead><tr><th>Module</th>{ACTIONS.map((a) => <th key={a} className="c">{A_LABEL[a]}</th>)}</tr></thead>
            <tbody>{groups.map((g) => (
              <FragmentRows key={g.name} g={g} perms={perms} toggle={toggle} system={system} />
            ))}</tbody>
          </table>
        </div>
        <div className="adm-foot"><span>Delete actions on learners and content always need care: every change is recorded in the audit log.</span></div>
      </div>

      <div className="adm-stickybar">
        <span style={{ fontSize: 14, color: "#6B7280" }}>{total} permissions · {active.length} modules</span>
        <div style={{ display: "flex", gap: 10 }}>
          <Link className="adm-btn" to="/admin/roles">Cancel</Link>
          {editing && !system && <button type="button" className="adm-btn danger" onClick={() => setConfirm(true)} disabled={busy}>Delete</button>}
          {!system && <button type="button" className="adm-btn primary" onClick={save} disabled={busy || !name.trim() || !total}><Icon.check size={16} />{busy ? "Saving…" : editing ? "Save role" : "Create role"}</button>}
        </div>
      </div>

      {confirm && (
        <Modal title="Delete this role?" onClose={() => !busy && setConfirm(false)}>
          <p>The role <b>{name}</b> is removed. This is refused while admins still use it. Move them to another role first.</p>
          <div className="row"><button type="button" className="adm-btn" onClick={() => setConfirm(false)} disabled={busy}>Cancel</button><button type="button" className="adm-btn danger" onClick={remove} disabled={busy}>{busy ? "Deleting…" : "Delete role"}</button></div>
        </Modal>
      )}
    </div>
  );
}

function FragmentRows({ g, perms, toggle, system }) {
  const sel = g.items.reduce((n, m) => n + (perms[m.key] || []).length, 0);
  const all = g.items.reduce((n, m) => n + m.actions.length, 0);
  return (
    <>
      <tr className="grp"><td colSpan={7}>{g.name}<span>{sel} of {all} selected</span>{g.name === "Administration" && <span className="adm-chip red" style={{ marginLeft: 8 }}>Sensitive</span>}</td></tr>
      {g.items.map((m) => (
        <tr key={m.key} className={m.locked ? "lock" : ""}>
          <td><b>{m.label}</b><small>{m.desc}</small></td>
          {ACTIONS.map((a) => (
            <td key={a} className="c">
              <input type="checkbox" aria-label={`${m.label}: ${A_LABEL[a]}`} checked={(perms[m.key] || []).includes(a)} disabled={system || m.locked || !m.actions.includes(a)} onChange={() => toggle(m, a)} />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
