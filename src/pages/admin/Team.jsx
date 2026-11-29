import { useState } from "react";
import api from "../../api";
import { Icon } from "../../components/icons.jsx";
import { useGet } from "../../hooks";
import { Field } from "../../components/admin/more.jsx";
import { ErrorNote, Loading, Modal, Person, StatusChip, Stat, ago, dateOf } from "../../components/admin/parts.jsx";

export default function Team() {
  const { data, loading, error, reload } = useGet("/admin/team");
  const [modal, setModal] = useState(null);     // { kind: "invite" | "role" | "remove" | "link", admin?, link? }
  const [email, setEmail] = useState("");
  const [roleId, setRoleId] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);

  const open = (m) => { setModal(m); setErr(""); setCopied(false); setEmail(""); setRoleId(m.admin && m.admin.roleId !== "super" ? m.admin.roleId : data?.roles[0]?.id || ""); };
  const run = async (fn) => { setBusy(true); setErr(""); try { await fn(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  const invite = () => run(async () => { const r = await api.post("/admin/team/invite", { email, roleId }); setModal({ kind: "link", link: r.link, email: r.email, role: r.role }); reload(); });
  const changeRole = () => run(async () => { await api.patch(`/admin/team/${modal.admin.id}`, { roleId }); setModal(null); reload(); });
  const remove = () => run(async () => { await api.delete(`/admin/team/${modal.admin.id}`); setModal(null); reload(); });
  const revoke = (i) => run(async () => { await api.delete(`/admin/team/invites/${i.id}`); reload(); });
  const copy = async () => { try { await navigator.clipboard.writeText(modal.link); setCopied(true); } catch { setErr("Could not copy. Select the link and copy it by hand."); } };

  return (
    <div className="adm-page">
      <div className="adm-head">
        <div><h1>Admin team</h1><p>Invite people, give them a role and remove access. Every change is written to the audit log.</p></div>
        <button type="button" className="adm-btn primary" disabled={!data?.roles.length} onClick={() => open({ kind: "invite" })}><Icon.plus size={16} />Invite admin</button>
      </div>
      <ErrorNote error={error || (err && !modal ? err : "")} />
      {loading && !data ? <Loading /> : data && (
        <>
          {!data.roles.length && <div className="adm-note warn" style={{ marginBottom: 16 }}>Create a role first (Roles &amp; permissions), then invite people to it.</div>}
          <div className="adm-grid c3">
            <Stat label="Admins" value={data.admins.length} sub={`${data.admins.filter((a) => a.status === "active").length} active`} />
            <Stat tone="amber" label="Pending invites" value={data.invites.length} sub="Links valid for 7 days" />
            <Stat label="Roles" value={data.roles.length + 1} sub="Including Super Admin" />
          </div>
          <div className="adm-card adm-tablewrap">
            <div className="hd"><div><h3>Members</h3></div></div>
            <table className="adm-table">
              <thead><tr><th>Admin</th><th>Role</th><th>Status</th><th>Last sign-in</th><th /></tr></thead>
              <tbody>{data.admins.map((a) => (
                <tr key={a.id}>
                  <td><Person name={a.name} sub={a.email} picture={a.picture} /></td>
                  <td>{a.roleName}{a.owner && <span className="adm-chip blue" style={{ marginLeft: 8 }}>Owner</span>}</td>
                  <td><StatusChip value={a.status} /></td><td>{ago(a.lastLogin)}</td>
                  <td className="num">{!a.owner && !a.self && <><button type="button" className="adm-btn sm" onClick={() => open({ kind: "role", admin: a })}>Change role</button>{" "}<button type="button" className="adm-btn sm" onClick={() => open({ kind: "remove", admin: a })} aria-label={`Remove ${a.name}`}><Icon.trash size={14} /></button></>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {data.invites.length > 0 && (
            <div className="adm-card adm-tablewrap">
              <div className="hd"><div><h3>Pending invites</h3><div className="sub">The invite link was shown once when it was created. Cancel and invite again to get a new one.</div></div></div>
              <table className="adm-table"><thead><tr><th>Email</th><th>Role</th><th>Invited</th><th>Expires</th><th /></tr></thead>
                <tbody>{data.invites.map((i) => <tr key={i.id}><td>{i.email}</td><td>{i.roleName}</td><td>{ago(i.invitedAt)}</td><td>{dateOf(i.expiresAt)}</td><td className="num"><button type="button" className="adm-btn sm" disabled={busy} onClick={() => revoke(i)}>Cancel invite</button></td></tr>)}</tbody></table>
            </div>
          )}
        </>
      )}

      {modal?.kind === "invite" && (
        <Modal title="Invite an admin" onClose={() => !busy && setModal(null)}>
          <p>They sign in with this Google account using the link you send. No email is sent automatically.</p>
          <Field label="Google account email"><input className="adm-in" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@gmail.com" autoFocus /></Field>
          <Field label="Role"><select className="adm-sel" style={{ width: "100%" }} value={roleId} onChange={(e) => setRoleId(e.target.value)}>{data.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
          <ErrorNote error={err} />
          <div className="row"><button type="button" className="adm-btn" onClick={() => setModal(null)} disabled={busy}>Cancel</button><button type="button" className="adm-btn primary" onClick={invite} disabled={busy || !email.trim() || !roleId}>{busy ? "Creating…" : "Create invite link"}</button></div>
        </Modal>
      )}
      {modal?.kind === "link" && (
        <Modal title="Invite link ready" onClose={() => setModal(null)}>
          <p>Send this link to <b>{modal.email}</b>. It gives the <b>{modal.role}</b> role, works once, and expires in 7 days. It is shown only now.</p>
          <div className="adm-link">{modal.link}</div>
          <ErrorNote error={err} />
          <div className="row"><button type="button" className="adm-btn" onClick={() => setModal(null)}>Done</button><button type="button" className="adm-btn primary" onClick={copy}>{copied ? "Copied" : "Copy link"}</button></div>
        </Modal>
      )}
      {modal?.kind === "role" && (
        <Modal title={`Change role for ${modal.admin.name}`} onClose={() => !busy && setModal(null)}>
          <Field label="Role"><select className="adm-sel" style={{ width: "100%" }} value={roleId} onChange={(e) => setRoleId(e.target.value)}>{data.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
          <ErrorNote error={err} />
          <div className="row"><button type="button" className="adm-btn" onClick={() => setModal(null)} disabled={busy}>Cancel</button><button type="button" className="adm-btn primary" onClick={changeRole} disabled={busy || !roleId}>{busy ? "Saving…" : "Save role"}</button></div>
        </Modal>
      )}
      {modal?.kind === "remove" && (
        <Modal title={`Remove ${modal.admin.name}?`} onClose={() => !busy && setModal(null)}>
          <p>They lose admin access straight away and are signed out of every device. Their learner account stays. You can invite them again later.</p>
          <ErrorNote error={err} />
          <div className="row"><button type="button" className="adm-btn" onClick={() => setModal(null)} disabled={busy}>Cancel</button><button type="button" className="adm-btn danger" onClick={remove} disabled={busy}>{busy ? "Removing…" : "Remove admin"}</button></div>
        </Modal>
      )}
    </div>
  );
}
