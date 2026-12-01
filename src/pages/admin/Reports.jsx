import { useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../../components/icons.jsx";
import { useGet } from "../../hooks";
import { ErrorNote, Loading, Tabs, ago, nf } from "../../components/admin/parts.jsx";

export default function Reports() {
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const status = sp.get("status") === "resolved" ? "resolved" : "new";
  const page = Number(sp.get("page")) || 1;
  const { data, loading, error } = useGet(`/admin/reports?status=${status}&page=${page}&limit=10`);
  const go = (patch) => { const n = new URLSearchParams(sp); Object.entries(patch).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k))); setSp(n, { replace: true }); };

  return (
    <div className="adm-page">
      <div className="adm-head"><div><h1>Reported Question</h1><p>Questions and AI answers that learners reported or marked as not helpful</p></div></div>
      <Tabs value={status} onChange={(t) => go({ status: t === "resolved" ? "resolved" : "", page: "" })} tabs={[{ key: "new", label: "Open", count: data?.counts.open }, { key: "resolved", label: "Resolved", count: data?.counts.resolved }]} />
      <ErrorNote error={error} />
      <div className="adm-card adm-tablewrap">
        {loading && !data ? <Loading /> : data?.reports.length ? (
          <table className="adm-table">
            <thead><tr><th>Learner</th><th>What was reported</th><th>Type</th><th>When</th><th /></tr></thead>
            <tbody>{data.reports.map((r) => (
              <tr key={r.id} className="click" onClick={() => nav(`/admin/reports/${r.id}`)}>
                <td><b>{r.learner}</b></td>
                <td style={{ maxWidth: 440 }}>{r.text || <i>No text</i>}{r.note ? <small style={{ display: "block", color: "#6B7280" }}>Note: {r.note}</small> : null}</td>
                <td><span className={`adm-chip ${r.kindKey === "not_helpful" ? "gray" : "red"}`}>{r.kind}</span></td><td>{ago(r.at)}</td><td><Icon.chevronRight size={18} /></td>
              </tr>
            ))}</tbody>
          </table>
        ) : <div className="adm-empty">{status === "new" ? "Nothing is waiting. Reports from learners will appear here." : "No resolved reports yet."}</div>}
        {data && data.total > 0 && (
          <div className="adm-foot"><span>{nf(data.total)} report{data.total === 1 ? "" : "s"}</span>
            <div className="adm-pager"><button type="button" disabled={page <= 1} onClick={() => go({ page: String(page - 1) })} aria-label="Previous page"><Icon.chevronLeft size={16} /></button><span>{page} / {data.pages}</span><button type="button" disabled={page >= data.pages} onClick={() => go({ page: String(page + 1) })} aria-label="Next page"><Icon.chevronRight size={16} /></button></div>
          </div>
        )}
      </div>
    </div>
  );
}
