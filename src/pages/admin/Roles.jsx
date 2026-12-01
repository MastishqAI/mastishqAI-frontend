import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../api";
import { Icon } from "../../components/icons.jsx";
import { useGet } from "../../hooks";
import { downloadXls } from "../../components/admin/more.jsx";
import { Avatar } from "../../components/ui.jsx";
import { ErrorNote, Loading, Modal, Stat, Tabs, ago, nf } from "../../components/admin/parts.jsx";

const LV = { full: "Full", edit: "Edit", view: "View", none: "—" };

// icon and colour for each role card (the design gives each job its own)
const STYLES = [
  [/super/i, "lock", "#F79009", "#FEF0C7"], [/review/i, "user", "#12B76A", "#D1FADF"], [/moderat/i, "flag", "#F04438", "#FEE4E2"], [/support/i, "messageSquare", "#344054", "#EAECF0"],
  [/financ/i, "gem", "#2E90FA", "#D1E9FF"], [/market|growth/i, "gift", "#F79009", "#FEF0C7"], [/analy/i, "barChart", "#444CE7", "#E0E7FF"], [/content|manager/i, "bookOpen", "#2E90FA", "#D1E9FF"],
];
const CYCLE = [["bookOpen", "#2E90FA", "#D1E9FF"], ["user", "#12B76A", "#D1FADF"], ["flag", "#F04438", "#FEE4E2"], ["messageSquare", "#344054", "#EAECF0"], ["gem", "#2E90FA", "#D1E9FF"], ["gift", "#F79009", "#FEF0C7"]];
const styleFor = (name, i) => { const s = STYLES.find(([rx]) => rx.test(name)); return s ? s.slice(1) : CYCLE[i % CYCLE.length]; };
const CHIP = { system: ["purple", "System"], custom: ["gray", "Custom"], template: ["blue", "Read-only"] };

const day = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const edited = (d) => (new Date(d).toDateString() === new Date().toDateString() ? "today" : day(d));
const sub = (c) => (c.locked ? "System role · owner" : c.kind === "template" ? "System template · read-only" : `Custom${c.updatedAt ? ` · edited ${edited(c.updatedAt)}` : ""}`);
const names = (list) => (list.length <= 1 ? list[0] || "" : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`);

// the "…" menu on a role card
function CardMenu({ c, onDelete }) {
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const off = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", off);
    return () => document.removeEventListener("mousedown", off);
  }, [open]);
  return (
    <div className="adm-rowmenu" ref={ref}>
      <button type="button" className="adm-iconbtn" aria-label={`More for ${c.name}`} aria-expanded={open} onClick={() => setOpen(!open)}><Icon.moreHorizontal size={18} /></button>
      {open && (
        <div className="adm-pop" role="menu" style={{ top: "auto", bottom: 36 }}>
          <button type="button" role="menuitem" onClick={() => nav(`/admin/roles/${c.id}`)}>{c.kind === "template" ? "View role" : "Edit role"}</button>
          {c.kind === "custom" && <button type="button" role="menuitem" className="red" onClick={() => { setOpen(false); onDelete(c); }}>Delete role</button>}
        </div>
      )}
    </div>
  );
}

export function DeleteRoleModal({ role, onClose, onDone }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const n = role.members ?? 0;
  const go = async () => { setBusy(true); setErr(""); try { await api.delete(`/admin/roles/${role.id}`); onDone(); } catch (e) { setErr(e.message); setBusy(false); } };
  const head = (
    <div className="adm-mhead">
      <span className="adm-mic" aria-hidden><Icon.alertTriangle size={20} /></span>
      <div><h3 style={{ marginTop: 8 }}>Delete &ldquo;{role.name}&rdquo;?</h3></div>
      <button type="button" className="adm-iconbtn" onClick={() => !busy && onClose()} aria-label="Close"><Icon.x size={18} /></button>
    </div>
  );
  return (
    <Modal title={`Delete ${role.name}?`} head={head} wide onClose={() => !busy && onClose()}>
      <p>{n > 0
        ? `${n} member${n === 1 ? "" : "s"}${role.names?.length ? ` — ${names(role.names)}${n > role.names.length ? ` and ${n - role.names.length} more` : ""} —` : ""} lose${n === 1 ? "s" : ""} access immediately and stay signed out until you give them another role. This can't be undone.`
        : "Nobody has this role right now. This can't be undone."}</p>
      <ErrorNote error={err} />
      <div className="row"><button type="button" className="adm-btn" onClick={onClose} disabled={busy}>Cancel</button><button type="button" className="adm-btn danger" onClick={go} disabled={busy}>{busy ? "Deleting…" : "Delete role"}</button></div>
    </Modal>
  );
}

export default function Roles() {
  const nav = useNavigate();
  const { data, loading, error, reload } = useGet("/admin/roles");
  const [hide, setHide] = useState(() => { try { return localStorage.getItem("rolesBanner") === "off"; } catch { return false; } });
  const [del, setDel] = useState(null);
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [tab, setTab] = useState("all");
  const [busy, setBusy] = useState("");
  const restore = async (c) => {
    setBusy(String(c.id)); setErr(""); setNote("");
    try { const r = await api.post(`/admin/roles/${c.id}/restore`, {}); setNote(`"${c.name}" is back.${r.members ? ` Its ${r.members} member${r.members === 1 ? "" : "s"} get access again when they next sign in.` : ""}`); reload(); }
    catch (e) { setErr(e.message); } finally { setBusy(""); }
  };
  const custom = data ? data.cards.filter((c) => c.kind !== "system" && c.kind !== "template").length : 0;
  const system = data ? data.cards.length - custom : 0;
  const dismiss = () => { setHide(true); try { localStorage.setItem("rolesBanner", "off"); } catch { /* private mode */ } };

  return (
    <div className="adm-page">
      <div className="adm-head">
        <div><h1>Roles &amp; permissions</h1><p>Decide who can see and change what across the Mastishq admin console. Only the Super Admin can create, edit, approve or delete roles.</p></div>
        <div className="adm-pill">
          <button type="button" className="adm-btn" onClick={() => document.getElementById("access-matrix")?.scrollIntoView({ behavior: "smooth" })}><Icon.grid size={16} />Compare roles</button>
          <Link className="adm-btn primary" to="/admin/roles/new"><Icon.plus size={16} />Create role</Link>
        </div>
      </div>
      <ErrorNote error={error || err} />
      {note && <div className="adm-note" role="status" onClick={() => setNote("")}>{note}</div>}
      {loading && !data ? <Loading /> : data && (
        <>
          <div className="rl-tabs"><Tabs value={tab} onChange={setTab} tabs={[{ key: "all", label: "All roles" }, { key: "deleted", label: "Deleted roles", count: data.deleted.length || undefined }]} /></div>
          {!hide && (
            <div className="rl-banner" role="note">
              <Icon.info size={18} />
              <div><b>You are the Super Admin</b><p>This role holds every permission. It can&apos;t be edited, deleted or assigned to anyone else — transfer ownership from Settings → Security.</p></div>
              <button type="button" className="adm-iconbtn" aria-label="Dismiss" onClick={dismiss}><Icon.x size={16} /></button>
            </div>
          )}
          <div className="adm-grid c4" style={{ marginTop: 16 }}>
            <Stat label="Roles" value={data.cards.length} sub={`${system} system · ${custom} custom`} />
            <Stat label="Admin members" value={nf(data.admins)} sub={`${data.pendingInvites} invite${data.pendingInvites === 1 ? "" : "s"} pending`} />
            <Stat tone="amber" label="Pending approval" value={nf(data.pendingApproval.count)} sub={data.pendingApproval.count ? `${data.pendingApproval.names[0]}${data.pendingApproval.count > 1 ? ` +${data.pendingApproval.count - 1}` : ""}` : "Nothing waiting"} />
            <Stat label="Changed this month" value={nf(data.changedThisMonth)} sub={data.lastChange ? `Last: ${data.lastChange.name}, ${ago(data.lastChange.at)}` : "No role changes yet"} />
          </div>

          {tab === "deleted" ? (
            data.deleted.length === 0 ? <div className="adm-card"><div className="adm-empty">No deleted roles. A role you delete appears here and can be restored.</div></div> : (
              <div className="rl-cards">
                {data.deleted.map((c, i) => {
                  const [icon, fg, bg] = styleFor(c.name, i);
                  const I = Icon[icon];
                  return (
                    <div key={c.id} className="adm-card rl-card gone">
                      <div className="top">
                        <span className="rl-ic" style={{ background: bg, color: fg }}><I size={20} /></span>
                        <div><h3>{c.name}</h3><small>Deleted {day(c.deletedAt)}</small></div>
                        <span className="adm-chip gray">Deleted</span>
                      </div>
                      <p>{c.description || "No description yet."}</p>
                      <div className="adm-prog"><div><span>Permissions</span><b>{c.permissions} of {c.total}</b></div><i><u style={{ width: `${(c.permissions / c.total) * 100}%` }} /></i></div>
                      <div className="foot">
                        <span className="rl-people"><span className="stack">{c.people.map((p) => <Avatar key={p.id} user={p} />)}</span><small>{c.members} member{c.members === 1 ? "" : "s"} without access</small></span>
                        <button type="button" className="adm-btn sm" onClick={() => restore(c)} disabled={busy === String(c.id)}><Icon.refresh size={14} />{busy === String(c.id) ? "Restoring…" : "Restore"}</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
          <div className="rl-cards">
            {data.cards.map((c, i) => {
              const [icon, fg, bg] = styleFor(c.name, i);
              const I = Icon[icon];
              const [tone, chip] = c.pending ? ["amber", "Pending approval"] : CHIP[c.kind] || CHIP.custom;
              return (
                <div key={c.id} className="adm-card rl-card">
                  <div className="top">
                    <span className="rl-ic" style={{ background: bg, color: fg }}><I size={20} /></span>
                    <div><h3>{c.name}</h3><small>{sub(c)}</small></div>
                    <span className={`adm-chip ${tone}`}>{chip}</span>
                  </div>
                  <p>{c.description || "No description yet."}</p>
                  <div className="adm-prog"><div><span>Permissions</span><b>{c.permissions} of {c.total}</b></div><i><u style={{ width: `${(c.permissions / c.total) * 100}%`, background: c.locked ? "#F79009" : undefined }} /></i></div>
                  <div className="foot">
                    <span className="rl-people">
                      <span className="stack">{c.people.map((p) => <Avatar key={p.id} user={p} />)}</span>
                      <small>{c.members} member{c.members === 1 ? "" : "s"}</small>
                    </span>
                    {c.locked
                      ? <span className="rl-locked"><Icon.lock size={14} /> Locked</span>
                      : <button type="button" className="rl-edit" onClick={() => nav(`/admin/roles/${c.id}`)}><Icon.pencil size={15} />{c.kind === "template" ? "View" : "Edit"}</button>}
                    {c.locked ? <span style={{ width: 32 }} /> : <CardMenu c={c} onDelete={setDel} />}
                  </div>
                </div>
              );
            })}
          </div>
          )}

          <div className="adm-card adm-tablewrap" id="access-matrix" style={{ marginTop: 16 }}>
            <div className="hd">
              <div><h3>Access overview</h3><div className="sub">Highest access level each role has per module</div></div>
              <button type="button" className="adm-btn" onClick={() => downloadXls("/admin/roles-export", "access-matrix.xls").catch((e) => setErr(e.message))}><Icon.download size={16} />Export matrix</button>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table className="adm-table adm-matrix">
                <thead><tr><th>Module</th>{data.matrix.roles.map((r) => <th key={r}>{r}</th>)}</tr></thead>
                <tbody>{data.matrix.rows.map((row) => <tr key={row.key}><td>{row.label}</td>{row.levels.map((l, i) => <td key={i}><span className={`adm-lvl ${l}`}>{LV[l]}</span></td>)}</tr>)}</tbody>
              </table>
            </div>
          </div>
        </>
      )}
      {del && <DeleteRoleModal role={del} onClose={() => setDel(null)} onDone={() => { setDel(null); setNote("Role deleted. You can bring it back from Deleted roles."); setTab("all"); reload(); }} />}
    </div>
  );
}
