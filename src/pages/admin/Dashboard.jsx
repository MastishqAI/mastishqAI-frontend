import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth.jsx";
import { Can } from "../../components/admin/AdminCtx.jsx";
import { Icon } from "../../components/icons.jsx";
import { actionLabel, downloadXls } from "../../components/admin/more.jsx";
import { useGet } from "../../hooks";
import { Bars, Donut, ErrorNote, LineChart, Loading, Person, PlanChip, Stat, StatusChip, ago, changeText, dateOf, inrShort, inrf, nf, nice, shortDate } from "../../components/admin/parts.jsx";

const actionText = (a) => `${actionLabel(a.action).toLowerCase()}${a.target ? `: ${a.target}` : ""}${a.detail?.reason ? ` (${a.detail.reason})` : ""}`;
const initials = (n = "") => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

export default function Dashboard() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [days, setDays] = useState(30);
  const { data, loading, error } = useGet(`/admin/overview?days=${days}`);
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const first = nice(user?.name || "").split(" ")[0];
  const [exportErr, setExportErr] = useState("");
  const k = data?.kpis;

  const weekLabels = data ? Array.from({ length: 12 }, (_, i) => shortDate(new Date(new Date(data.growth.from).getTime() + i * data.growth.weekMs))) : [];
  return (
    <div className="adm-page">
      <div className="adm-head">
        <div>
          <h1>{greet}, {first}</h1>
          <p>Here&apos;s what&apos;s happening across Mastishq · {new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", year: "numeric" })}</p>
        </div>
        <div className="adm-actions">
          <span className="adm-datesel"><Icon.calendar size={16} />
            <select className="adm-sel" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Period">
              <option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option>
            </select>
          </span>
          <Can module="dashboard"><button type="button" className="adm-btn primary" onClick={() => downloadXls(`/admin/overview-export?days=${days}`, "dashboard-report.xls").catch((e) => setExportErr(e.message))}><Icon.download size={16} />Export report</button></Can>
        </div>
      </div>
      <ErrorNote error={error || exportErr} />
      {loading && !data ? <Loading /> : data && (
        <>
          <div className="adm-grid c4">
            <Stat tone="blue" label="Total learners" value={nf(k.learners.total)} sub={`${nf(k.learners.joined)} joined · ${changeText(k.learners.change, `vs previous ${days} days`)}`} />
            <Stat label="Daily active learners" value={nf(k.activeToday.n)} sub={`${k.activeToday.pctOfAll}% of all learners`} />
            <Stat tone="green" label="Pro subscribers" value={nf(k.pro.n)} sub={`${k.pro.pctOfAll}% of learners`} />
            <Stat label="Monthly recurring revenue" value={inrShort(k.mrr)} sub={`${inrShort(k.revenue.amount)} in the last ${days} days · ${changeText(k.revenue.change, "vs previous")}`} subClass={k.revenue.change >= 0 ? "up" : "down"} />
          </div>
          <div className="adm-grid c2">
            <Stat label="Questions attempted today" value={nf(k.questionsToday)} sub={`${nf(k.aiCallsToday)} AI calls · AI spend today ${inrf(data.ai.spendTodayInr)}`} />
            <Stat tone="red" label="Open reports" value={nf(k.openReports.n)} sub={`${nf(k.openReports.tickets)} open support ticket${k.openReports.tickets === 1 ? "" : "s"}`} />
          </div>

          <div className="adm-grid s3">
            <div className="adm-card">
              <div className="hd">
                <div><h3>Learner growth</h3><div className="sub">New sign-ups vs learners active each week · last 12 weeks</div></div>
                <div className="adm-legend"><span><i style={{ background: "#3EAEF0" }} />New sign-ups</span><span><i style={{ background: "#060C5E" }} />Active learners</span></div>
              </div>
              <LineChart labels={weekLabels} series={[{ name: "Active", data: data.growth.active, color: "#060C5E" }, { name: "Signups", data: data.growth.signups, color: "#3EAEF0", fill: true }]} />
              <div className="adm-mini">
                <div><b>{nf(data.growth.totalSignups)}</b><small>Sign-ups (12 wks)</small></div>
                <div><b>{nf(k.activeToday.n)}</b><small>Active today</small></div>
              </div>
            </div>
            <div className="adm-card">
              <div className="hd"><div><h3>Plan mix</h3><div className="sub">Active accounts by plan</div></div></div>
              <div className="adm-donut"><Donut pct={k.pro.pctOfAll} /><div><b>{nf(data.planMix.pro)} Pro</b><small>{k.pro.pctOfAll}% of {nf(k.learners.total)} learners</small></div></div>
              <div style={{ marginTop: 20 }}>
                <Bars rows={[{ label: "Free", n: data.planMix.free }, { label: `Pro · monthly (${inrf(data.planMix.priceInr)})`, n: data.planMix.pro }]} />
              </div>
              <div className="adm-two">
                <div><small>Churn · last 30 days</small><b>{k.churn.pct}%</b><small>{nf(k.churn.n)} stopped paying</small></div>
                <div><small>Learners on Pro</small><b>{k.pro.pctOfAll}%</b><small>{nf(k.pro.n)} of {nf(k.learners.total)}</small></div>
              </div>
            </div>
          </div>

          <div className="adm-grid s2b">
            <div className="adm-card">
              <div className="hd"><div><h3>Learners by target exam</h3><div className="sub">Primary goal chosen at sign-up</div></div></div>
              {data.exams.length ? <Bars rows={data.exams.map((e) => ({ label: e.name, n: e.n }))} /> : <div className="adm-empty">No exam data yet.</div>}
            </div>
            <div className="adm-card">
              <div className="hd"><div><h3>Mastishq AI</h3><div className="sub">Doubt chat and question generation · today</div></div><span className="adm-chip green dot">Live</span></div>
              <div className="adm-kv"><span>Conversations</span><b>{nf(data.ai.conversationsToday)}</b></div>
              <div className="adm-kv"><span>Avg. response time</span><b>{data.ai.avgResponseSec == null ? "No calls yet" : `${data.ai.avgResponseSec} s`}</b></div>
              <div className="adm-kv"><span>Helpful rating</span><b>{data.ai.helpfulPct == null ? "No ratings yet" : `${data.ai.helpfulPct}% (${nf(data.ai.rated)} ratings)`}</b></div>
              <div className="adm-kv"><span>Questions generated</span><b>{nf(data.ai.questionsToday)}</b></div>
              <div className="adm-kv"><span>Flagged answers</span><b>{data.ai.flaggedToday ? <span className="adm-chip red">{data.ai.flaggedToday}</span> : "0"}</b></div>
              <div className="adm-kv"><span>Token spend today</span><b>{inrf(data.ai.spendTodayInr)}{data.ai.budgetInr ? ` / ${inrf(data.ai.budgetInr)}` : ""}</b></div>
              {data.ai.budgetInr > 0 && <div className="adm-bar amber" style={{ marginTop: 6 }}><i><u style={{ width: `${Math.min(100, Math.round((data.ai.spendTodayInr / data.ai.budgetInr) * 100))}%` }} /></i></div>}
            </div>
          </div>

          <div className="adm-card">
            <div className="hd"><div><h3>Recent admin activity</h3><div className="sub">From the audit log</div></div><Can module="audit"><Link className="adm-btn sm" to="/admin/audit">Open audit log</Link></Can></div>
            {data.activity.length === 0 ? <div className="adm-empty">No admin actions yet. Suspending or reinstating a learner will show up here.</div> : (
              <div className="adm-list">
                {data.activity.map((a) => (
                  <div key={a.id}><span className="dot">{initials(a.actor)}</span><div><p><b>{nice(a.actor)}</b> {actionText(a)}</p><small>{ago(a.at)}</small></div></div>
                ))}
              </div>
            )}
          </div>

          <div className="adm-card adm-tablewrap">
            <div className="hd"><div><h3>Newest learners</h3><div className="sub">Latest sign-ups</div></div><Link className="adm-btn sm" to="/admin/learners">View all learners</Link></div>
            <table className="adm-table">
              <thead><tr><th>Learner</th><th>Target exam</th><th>Plan</th><th>Diagnostic</th><th>Joined</th><th>Status</th></tr></thead>
              <tbody>
                {data.newest.map((l) => (
                  <tr key={l.id} className="click" onClick={() => nav(`/admin/learners/${l.id}`)}>
                    <td><Person name={l.name} sub={l.email} picture={l.picture} /></td>
                    <td>{l.exam || "–"}</td><td><PlanChip pro={l.pro} /></td><td>{l.diagnostic}</td><td>{dateOf(l.joined)}</td><td><StatusChip value={l.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
