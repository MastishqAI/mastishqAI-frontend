import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../../components/icons.jsx";
import { useGet } from "../../hooks";
import { ErrorNote, Loading, Person, PlanChip, StatusChip, Tabs, ago, nf } from "../../components/admin/parts.jsx";

const PER = [10, 25, 50];

export default function Learners() {
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const [text, setText] = useState(sp.get("q") || "");
  const [limit, setLimit] = useState(10);
  const f = { tab: sp.get("tab") || "all", q: sp.get("q") || "", plan: sp.get("plan") || "", exam: sp.get("exam") || "", joined: sp.get("joined") || "", page: Number(sp.get("page")) || 1 };

  const set = (patch) => {
    const next = new URLSearchParams(sp);
    Object.entries({ page: 1, ...patch }).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (next.get("page") === "1") next.delete("page");
    setSp(next, { replace: true });
  };
  // wait for a pause in typing before searching
  useEffect(() => { const t = setTimeout(() => text !== f.q && set({ q: text }), 350); return () => clearTimeout(t); }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setText(f.q), [f.q]);

  const qs = new URLSearchParams({ tab: f.tab, limit, page: f.page, ...(f.q && { q: f.q }), ...(f.plan && { plan: f.plan }), ...(f.exam && { exam: f.exam }), ...(f.joined && { joined: f.joined }) }).toString();
  const { data, loading, error } = useGet(`/admin/learners?${qs}`);
  const c = data?.counts;

  const pages = data?.pages || 1;
  const nums = [...new Set([1, 2, 3, f.page - 1, f.page, f.page + 1, pages].filter((n) => n >= 1 && n <= pages))].sort((a, b) => a - b);

  return (
    <div className="adm-page">
      <div className="adm-head"><div><h1>Learners</h1><p>{data ? `${nf(c.all)} learners` : "Learners"} · manage accounts, plans, access and progress</p></div></div>
      <Tabs value={f.tab} onChange={(tab) => set({ tab: tab === "all" ? "" : tab })} tabs={[{ key: "all", label: "All", count: c?.all }, { key: "active", label: "Active", count: c?.active }, { key: "suspended", label: "Suspended", count: c?.suspended }]} />
      <ErrorNote error={error} />
      <div className="adm-card adm-tablewrap">
        <div className="adm-filters">
          <div className="adm-search"><Icon.search size={18} /><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by name, email, phone or learner ID" aria-label="Search learners" /></div>
          <select className="adm-sel" value={f.exam} onChange={(e) => set({ exam: e.target.value })} aria-label="Exam"><option value="">Exam: All</option>{(data?.exams || []).map((x) => <option key={x}>{x}</option>)}</select>
          <select className="adm-sel" value={f.plan} onChange={(e) => set({ plan: e.target.value })} aria-label="Plan"><option value="">Plan: All</option><option value="free">Plan: Free</option><option value="pro">Plan: Pro</option></select>
          <select className="adm-sel" value={f.joined} onChange={(e) => set({ joined: e.target.value })} aria-label="Joined"><option value="">Joined: Any time</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select>
        </div>
        {loading && !data ? <Loading /> : (
          <table className="adm-table">
            <thead><tr><th>Learner</th><th>Exam</th><th>Plan</th><th>Level</th><th className="num">Streak</th><th className="num">Accuracy</th><th>Last active</th><th>Status</th></tr></thead>
            <tbody>
              {data?.learners.map((l) => (
                <tr key={l.id} className="click" onClick={() => nav(`/admin/learners/${l.id}`)}>
                  <td><Person name={l.name} sub={l.email} picture={l.picture} /></td>
                  <td>{l.exam || "–"}</td><td><PlanChip pro={l.pro} /></td><td>L{l.level}</td>
                  <td className="num">{l.streak}</td><td className="num">{l.accuracy == null ? "—" : `${l.accuracy}%`}</td>
                  <td>{ago(l.lastActive)}</td><td><StatusChip value={l.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {data && data.learners.length === 0 && <div className="adm-empty">No learners match these filters.</div>}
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
    </div>
  );
}
