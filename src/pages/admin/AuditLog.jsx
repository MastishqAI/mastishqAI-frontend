import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Icon } from "../../components/icons.jsx";
import { useGet } from "../../hooks";
import { Can } from "../../components/admin/AdminCtx.jsx";
import { actionLabel, downloadXls } from "../../components/admin/more.jsx";
import { ErrorNote, Loading, nf } from "../../components/admin/parts.jsx";

const when = (d) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const detail = (d) => (d ? Object.entries(d).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`).join(" · ") : "");

export default function AuditLog() {
  const [sp, setSp] = useSearchParams();
  const f = { q: sp.get("q") || "", action: sp.get("action") || "", from: sp.get("from") || "", to: sp.get("to") || "", page: Number(sp.get("page")) || 1 };
  const [text, setText] = useState(f.q);
  const [err, setErr] = useState("");
  const set = (patch) => { const n = new URLSearchParams(sp); Object.entries({ page: 1, ...patch }).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k))); if (n.get("page") === "1") n.delete("page"); setSp(n, { replace: true }); };
  useEffect(() => { const t = setTimeout(() => text !== f.q && set({ q: text }), 350); return () => clearTimeout(t); }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  const filt = new URLSearchParams(Object.fromEntries(["q", "action", "from", "to"].filter((k) => f[k]).map((k) => [k, f[k]]))).toString();
  const { data, loading, error } = useGet(`/admin/audit?limit=20&page=${f.page}${filt ? `&${filt}` : ""}`);
  const groups = [...new Set((data?.actions || []).map((a) => a.split(".")[0]))];

  return (
    <div className="adm-page">
      <div className="adm-head">
        <div><h1>Audit log</h1><p>Every change made in the admin console: who did what, to whom, and when. Read-only.</p></div>
        <Can module="audit" action="export"><button type="button" className="adm-btn" onClick={() => downloadXls(`/admin/audit/export${filt ? `?${filt}` : ""}`, "audit-log.xls").catch((e) => setErr(e.message))}><Icon.download size={16} />Export Excel</button></Can>
      </div>
      <ErrorNote error={error || err} />
      <div className="adm-card adm-tablewrap">
        <div className="adm-filters">
          <div className="adm-search"><Icon.search size={18} /><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search admin, target or action" aria-label="Search the audit log" /></div>
          <select className="adm-sel" value={f.action} onChange={(e) => set({ action: e.target.value })} aria-label="Area"><option value="">All actions</option>{groups.map((g) => <option key={g} value={`${g}.`}>{g[0].toUpperCase() + g.slice(1)}</option>)}</select>
          <input className="adm-in" style={{ width: 160 }} type="date" value={f.from} onChange={(e) => set({ from: e.target.value })} aria-label="From date" />
          <input className="adm-in" style={{ width: 160 }} type="date" value={f.to} onChange={(e) => set({ to: e.target.value })} aria-label="To date" />
        </div>
        {loading && !data ? <Loading /> : data?.entries.length ? (
          <table className="adm-table">
            <thead><tr><th>When</th><th>Admin</th><th>Action</th><th>Target</th><th>Details</th></tr></thead>
            <tbody>{data.entries.map((e) => (
              <tr key={e.id}><td style={{ whiteSpace: "nowrap" }}>{when(e.at)}</td><td><b>{e.actor}</b></td><td>{actionLabel(e.action)}<small style={{ display: "block", color: "#99A1AF" }}>{e.action}</small></td><td>{e.target || "–"}</td><td style={{ maxWidth: 340, color: "#6B7280", fontSize: 12 }}>{detail(e.detail)}</td></tr>
            ))}</tbody>
          </table>
        ) : <div className="adm-empty">No entries match. Changes made in the admin console appear here.</div>}
        {data && data.total > 0 && (
          <div className="adm-foot"><span>{nf(data.total)} entr{data.total === 1 ? "y" : "ies"}</span>
            <div className="adm-pager"><button type="button" disabled={f.page <= 1} onClick={() => set({ page: f.page - 1 })} aria-label="Previous page"><Icon.chevronLeft size={16} /></button><span>{f.page} / {data.pages}</span><button type="button" disabled={f.page >= data.pages} onClick={() => set({ page: f.page + 1 })} aria-label="Next page"><Icon.chevronRight size={16} /></button></div>
          </div>
        )}
      </div>
    </div>
  );
}
