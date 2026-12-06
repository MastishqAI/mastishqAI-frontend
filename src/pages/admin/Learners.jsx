import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import api from "../../api";
import { Icon } from "../../components/icons.jsx";
import { useGet } from "../../hooks";
import { Can } from "../../components/admin/AdminCtx.jsx";
import { downloadXls } from "../../components/admin/more.jsx";
import SuspendModal from "../../components/admin/SuspendModal.jsx";
import { ErrorNote, Loading, Modal, Person, PlanChip, StatusChip, Tabs, ago, nf } from "../../components/admin/parts.jsx";

const PER = [10, 25, 50];

// "..." menu at the end of a row
function RowMenu({ l, onSuspend, onReinstate }) {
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
    <div className="adm-rowmenu" ref={ref} onClick={(e) => e.stopPropagation()}>
      <button type="button" className="adm-iconbtn" aria-label={`Actions for ${l.name}`} aria-expanded={open} onClick={() => setOpen(!open)}><Icon.moreHorizontal size={18} /></button>
      {open && (
        <div className="adm-pop" role="menu">
          <button type="button" role="menuitem" onClick={() => nav(`/admin/learners/${l.id}`)}>View profile</button>
          {l.status === "suspended"
            ? <Can module="learners" action="edit"><button type="button" role="menuitem" onClick={() => { setOpen(false); onReinstate(l); }}>Reinstate</button></Can>
            : <Can module="learners" action="edit"><button type="button" role="menuitem" className="red" onClick={() => { setOpen(false); onSuspend([l.id]); }}>Suspend</button></Can>}
        </div>
      )}
    </div>
  );
}

export default function Learners() {
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const [text, setText] = useState(sp.get("q") || "");
  const [limit, setLimit] = useState(10);
  const [picked, setPicked] = useState([]);
  const [modal, setModal] = useState(null);      // { kind: "suspend" | "delete", ids }
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const f = { tab: sp.get("tab") || "all", q: sp.get("q") || "", plan: sp.get("plan") || "", exam: sp.get("exam") || "", level: sp.get("level") || "", joined: sp.get("joined") || "", page: Number(sp.get("page")) || 1 };

  const set = (patch) => {
    const next = new URLSearchParams(sp);
    Object.entries({ page: 1, ...patch }).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (next.get("page") === "1") next.delete("page");
    setSp(next, { replace: true });
    setPicked([]);
  };
  // wait for a pause in typing before searching
  useEffect(() => { const t = setTimeout(() => text !== f.q && set({ q: text }), 350); return () => clearTimeout(t); }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setText(f.q), [f.q]);

  const filters = new URLSearchParams({ tab: f.tab, ...(f.q && { q: f.q }), ...(f.plan && { plan: f.plan }), ...(f.exam && { exam: f.exam }), ...(f.level && { level: f.level }), ...(f.joined && { joined: f.joined }) }).toString();
  const { data, loading, error, reload } = useGet(`/admin/learners?${filters}&limit=${limit}&page=${f.page}`);
  const c = data?.counts;
  const rows = data?.learners || [];

  const pages = data?.pages || 1;
  const nums = [...new Set([1, 2, 3, f.page - 1, f.page, f.page + 1, pages].filter((n) => n >= 1 && n <= pages))].sort((a, b) => a - b);
  const allOn = rows.length > 0 && rows.every((r) => picked.includes(r.id));
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const onDeletionTab = f.tab === "deletion";
  const pickedRows = rows.filter((r) => picked.includes(r.id));
  const mine = pickedRows.filter((r) => r.deletion?.byMe).length; // requests I made myself: someone else has to approve them
  // approve or cancel the selected deletion requests (the person who asked can cancel but not approve)
  const decide = async (what) => {
    setBusy(true); let ok = 0, bad = "";
    const targets = what === "approve" ? pickedRows.filter((r) => !r.deletion?.byMe) : pickedRows;
    for (const r of targets) { try { await api.post(`/admin/learners/${r.id}/${what === "approve" ? "delete-approve" : "delete-cancel"}`, {}); ok++; } catch (e) { bad = e.message; } }
    setBusy(false); setPicked([]); setModal(null);
    setNote(what === "approve" ? `Deleted ${ok} ${ok === 1 ? "account" : "accounts"} for good.${bad ? ` Some failed: ${bad}` : ""}` : `Cancelled ${ok} deletion ${ok === 1 ? "request" : "requests"}.${bad ? ` Some failed: ${bad}` : ""}`);
    reload();
  };
  const open = (kind, ids) => { setErr(""); setReason(""); setModal({ kind, ids }); };
  const reinstate = async (l) => { try { await api.post(`/admin/learners/${l.id}/reinstate`, {}); setNote(`${l.name} can sign in again.`); reload(); } catch (e) { setNote(e.message); } };
  const submit = async (form) => {
    setBusy(true); setErr("");
    try {
      if (modal.kind === "suspend") {
        const r = await api.post("/admin/learners-bulk/suspend", { ids: modal.ids, ...form });
        setNote(`Suspended ${r.suspended} ${r.suspended === 1 ? "learner" : "learners"}${r.skipped?.length ? `. Skipped ${r.skipped.length} (already suspended or protected).` : "."}`);
      } else {
        let ok = 0, bad = "";
        for (const id of modal.ids) { try { await api.post(`/admin/learners/${id}/delete-request`, { reason }); ok++; } catch (e) { bad = e.message; } }
        setNote(`Asked to delete ${ok} ${ok === 1 ? "account" : "accounts"}. A second admin has to approve before anything is removed.${bad ? ` Some were skipped: ${bad}` : ""}`);
      }
      setModal(null); setPicked([]); reload();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="adm-page">
      <div className="adm-head">
        <div><h1>Learners</h1><p>{data ? `${nf(c.all)} learners` : "Learners"} · manage accounts, plans, access and progress</p></div>
        <Can module="learners" action="export"><button type="button" className="adm-btn" onClick={() => downloadXls(`/admin/learners-export?${filters}${picked.length ? `&ids=${picked.join(",")}` : ""}`, "learners.xls").catch((e) => setNote(e.message))}><Icon.download size={16} />{picked.length ? `Export selected (${picked.length})` : "Export xls"}</button></Can>
      </div>
      <Tabs value={f.tab} onChange={(tab) => set({ tab: tab === "all" ? "" : tab })} tabs={[{ key: "all", label: "All", count: c?.all }, { key: "active", label: "Active", count: c?.active }, { key: "suspended", label: "Suspended", count: c?.suspended }, { key: "deletion", label: "Deletion requests", count: c?.deletion }]} />
      <ErrorNote error={error} />
      {note && <div className="adm-note" role="status" onClick={() => setNote("")}>{note}</div>}
      <div className="adm-card adm-tablewrap">
        <div className="adm-filters">
          <div className="adm-search"><Icon.search size={18} /><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by name, email, phone or learner ID" aria-label="Search learners" /></div>
          <select className="adm-sel" value={f.exam} onChange={(e) => set({ exam: e.target.value })} aria-label="Exam"><option value="">Exam: All</option>{(data?.exams || []).map((x) => <option key={x}>{x}</option>)}</select>
          <select className="adm-sel" value={f.plan} onChange={(e) => set({ plan: e.target.value })} aria-label="Plan"><option value="">Plan: All</option><option value="free">Plan: Free</option><option value="pro">Plan: Pro</option></select>
          <select className="adm-sel" value={f.level} onChange={(e) => set({ level: e.target.value })} aria-label="Level"><option value="">Level: All</option>{(data?.levels || []).map((l) => <option key={l.level} value={l.level}>L{l.level} · {l.name}</option>)}</select>
          <select className="adm-sel" value={f.joined} onChange={(e) => set({ joined: e.target.value })} aria-label="Joined"><option value="">Joined: Any time</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select>
        </div>
        {picked.length > 0 && (
          <div className="adm-bulk">
            <label><input type="checkbox" checked={allOn} onChange={() => setPicked(allOn ? [] : rows.map((r) => r.id))} aria-label="Select all on this page" />{picked.length} {picked.length === 1 ? "learner" : "learners"} selected</label>
            <span>
              {onDeletionTab ? (
                <>
                  <Can module="learners" action="delete"><button type="button" className="adm-btn" onClick={() => decide("cancel")} disabled={busy}>Cancel request</button></Can>
                  <Can module="learners" action="approve"><button type="button" className="adm-btn danger" onClick={() => setModal({ kind: "approve", ids: picked })} disabled={busy || mine === pickedRows.length} title={mine === pickedRows.length ? "You asked for these, so another admin has to approve them" : undefined}><Icon.trash size={16} />Approve deletion</button></Can>
                </>
              ) : (
                <>
                  <Can module="learners" action="delete"><button type="button" className="adm-btn danger soft" onClick={() => open("delete", picked)} disabled={pickedRows.some((r) => r.deletion)} title={pickedRows.some((r) => r.deletion) ? "A deletion request is already waiting. Use the Deletion requests tab" : undefined}><Icon.trash size={16} />Delete account</button></Can>
                  <Can module="learners" action="edit"><button type="button" className="adm-btn danger" onClick={() => open("suspend", picked)}><Icon.lock size={16} />Suspend</button></Can>
                </>
              )}
            </span>
          </div>
        )}
        {loading && !data ? <Loading /> : (
          <table className="adm-table">
            <thead><tr><th style={{ width: 36 }}><input type="checkbox" checked={allOn} onChange={() => setPicked(allOn ? [] : rows.map((r) => r.id))} aria-label="Select all on this page" /></th><th>Learner</th><th>Exam</th><th>Plan</th><th>Level</th><th className="num">Streak</th><th className="num">Accuracy</th><th>Last active</th><th>Status</th><th style={{ width: 44 }} /></tr></thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id} className={`click${picked.includes(l.id) ? " sel" : ""}`} onClick={() => nav(`/admin/learners/${l.id}`)}>
                  <td onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={picked.includes(l.id)} onChange={() => toggle(l.id)} aria-label={`Select ${l.name}`} /></td>
                  <td><Person name={l.name} sub={l.email} picture={l.picture} /></td>
                  <td>{l.exam || "–"}</td><td><PlanChip pro={l.pro} /></td><td style={{ whiteSpace: "nowrap" }}>L{l.level} · {l.levelName}</td>
                  <td className="num">{l.streak}</td><td className="num">{l.accuracy == null ? "—" : `${l.accuracy}%`}</td>
                  <td>{l.lastActive ? ago(l.lastActive) : "Never"}</td><td><StatusChip value={l.status} />{l.deletion?.byMe && <small style={{ display: "block", color: "#667085", marginTop: 2 }}>You asked · waiting for another admin</small>}{l.deletion && !l.deletion.byMe && <small style={{ display: "block", color: "#B42318", marginTop: 2 }}>Waiting for your approval</small>}</td>
                  <td><RowMenu l={l} onSuspend={(ids) => open("suspend", ids)} onReinstate={reinstate} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {data && rows.length === 0 && <div className="adm-empty">{f.tab === "deletion" ? "No accounts are waiting for deletion approval." : "No learners match these filters."}</div>}
        {data && (
          <div className="adm-foot">
            <span>{data.total ? `Showing ${(f.page - 1) * limit + 1}–${Math.min(f.page * limit, data.total)} of ${nf(data.total)} learners` : "No learners"}</span>
            <div className="adm-pager">
              <select className="adm-sel" style={{ height: 32 }} value={limit} onChange={(e) => { setLimit(Number(e.target.value)); set({}); }} aria-label="Per page">{PER.map((n) => <option key={n} value={n}>{n} per page</option>)}</select>
              <button type="button" disabled={f.page <= 1} onClick={() => set({ page: f.page - 1 })} aria-label="Previous page"><Icon.chevronLeft size={16} /></button>
              {nums.map((n, i) => <span key={n} style={{ display: "contents" }}>{i > 0 && n - nums[i - 1] > 1 && <span>…</span>}<button type="button" className={n === f.page ? "on" : ""} onClick={() => set({ page: n })}>{n}</button></span>)}
              <button type="button" disabled={f.page >= pages} onClick={() => set({ page: f.page + 1 })} aria-label="Next page"><Icon.chevronRight size={16} /></button>
            </div>
          </div>
        )}
      </div>

      {modal?.kind === "suspend" && <SuspendModal who={modal.ids.length === 1 ? (rows.find((r) => r.id === modal.ids[0])?.name || 1) : modal.ids.length} onClose={() => setModal(null)} onSubmit={submit} busy={busy} err={err} />}
      {modal?.kind === "approve" && (
        <Modal title="Delete these accounts for good?" onClose={() => !busy && setModal(null)}>
          <p>{pickedRows.filter((r) => !r.deletion?.byMe).length} {pickedRows.filter((r) => !r.deletion?.byMe).length === 1 ? "account" : "accounts"} will be removed with all progress, Mistake Bank and AI chats. Payment records are kept. This cannot be undone.{mine > 0 ? ` ${mine} you asked for yourself will be skipped.` : ""}</p>
          <div className="row">
            <button type="button" className="adm-btn" onClick={() => setModal(null)} disabled={busy}>Cancel</button>
            <button type="button" className="adm-btn danger" onClick={() => decide("approve")} disabled={busy}>{busy ? "Deleting…" : "Delete for good"}</button>
          </div>
        </Modal>
      )}
      {modal?.kind === "delete" && (
        <Modal title={modal.kind === "suspend" ? `Suspend ${modal.ids.length === 1 ? "this learner" : `${modal.ids.length} learners`}?` : `Delete ${modal.ids.length === 1 ? "this account" : `${modal.ids.length} accounts`}?`} onClose={() => !busy && setModal(null)}>
          <p>{modal.kind === "suspend"
            ? "They will be signed out everywhere and cannot sign in until you reinstate them. The reason is saved in the audit log."
            : "This only asks for deletion. Another admin has to approve it before progress, Mistake Bank and AI chats are removed for good."}</p>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (required)" maxLength={300} aria-label="Reason" />
          <ErrorNote error={err} />
          <div className="row">
            <button type="button" className="adm-btn" onClick={() => setModal(null)} disabled={busy}>Cancel</button>
            <button type="button" className="adm-btn danger" onClick={() => submit()} disabled={busy || !reason.trim()}>{busy ? "Saving…" : modal.kind === "suspend" ? "Suspend" : "Ask to delete"}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
