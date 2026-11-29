import { Link, useNavigate } from "react-router-dom";
import { Icon } from "../../components/icons.jsx";
import { useGet } from "../../hooks";
import { ErrorNote, Loading, Stat, ago, nf } from "../../components/admin/parts.jsx";

const LV = { full: "Full", edit: "Edit", view: "View", none: "—" };

export default function Roles() {
  const nav = useNavigate();
  const { data, loading, error } = useGet("/admin/roles");
  const custom = data ? data.cards.filter((c) => !c.system).length : 0;
  const system = data ? data.cards.filter((c) => c.system).length : 0;

  return (
    <div className="adm-page">
      <div className="adm-head">
        <div><h1>Roles &amp; permissions</h1><p>Decide who can see and change what across the admin console. Only the Super Admin can create, edit or delete roles.</p></div>
        <Link className="adm-btn primary" to="/admin/roles/new"><Icon.plus size={16} />Create role</Link>
      </div>
      <ErrorNote error={error} />
      {loading && !data ? <Loading /> : data && (
        <>
          <div className="adm-note"><b>You are the Super Admin.</b> This role holds every permission. It cannot be edited, deleted or given to anyone else. Transfer ownership from Settings → Security.</div>
          <div className="adm-grid c4" style={{ marginTop: 16 }}>
            <Stat label="Roles" value={data.cards.length} sub={`${system} system · ${custom} custom`} />
            <Stat label="Admin members" value={nf(data.admins)} sub={`${data.pendingInvites} invite${data.pendingInvites === 1 ? "" : "s"} pending`} />
            <Stat tone="amber" label="Pending invites" value={nf(data.pendingInvites)} sub="Waiting for sign-in" />
            <Stat label="Changed this month" value={nf(data.changedThisMonth)} sub="Role changes in the audit log" />
          </div>
          <div className="adm-roles">
            {data.cards.map((c) => (
              <div key={c.id} className="adm-card adm-role">
                <div className="top"><div><h3>{c.name}</h3><small style={{ color: "#6B7280" }}>{c.locked ? "System role · owner" : c.system ? "System template · read-only" : `Custom${c.updatedAt ? ` · edited ${ago(c.updatedAt)}` : ""}`}</small></div><span className={`adm-chip ${c.locked ? "blue" : c.system ? "amber" : "gray"}`}>{c.locked ? "System" : c.system ? "Template" : "Custom"}</span></div>
                <p>{c.description || "No description."}</p>
                <div className="adm-prog"><div><span>Permissions</span><b>{c.permissions} of {c.total}</b></div><i><u style={{ width: `${(c.permissions / c.total) * 100}%`, background: c.locked ? "var(--amber-500)" : undefined }} /></i></div>
                <div className="foot">
                  <span style={{ color: "#6B7280", fontWeight: 500 }}>{c.members} member{c.members === 1 ? "" : "s"}</span>
                  {c.locked ? <span style={{ color: "#6B7280" }}><Icon.lock size={14} /> Locked</span> : <button type="button" className="adm-btn sm" onClick={() => nav(`/admin/roles/${c.id}`)}>{c.system ? "View" : "Edit"}</button>}
                </div>
              </div>
            ))}
          </div>
          <div className="adm-card adm-tablewrap" style={{ marginTop: 16 }}>
            <div className="hd"><div><h3>Access overview</h3><div className="sub">Highest access level each role has per module</div></div></div>
            <div style={{ overflowX: "auto" }}>
              <table className="adm-table adm-matrix">
                <thead><tr><th>Module</th>{data.matrix.roles.map((r) => <th key={r}>{r}</th>)}</tr></thead>
                <tbody>{data.matrix.rows.map((row) => <tr key={row.key}><td>{row.label}</td>{row.levels.map((l, i) => <td key={i}><span className={`adm-lvl ${l}`}>{LV[l]}</span></td>)}</tr>)}</tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
