import { useGet } from "../../hooks";
import { Bars, BarChart, ErrorNote, Loading, Stat, ago, inrf, nf } from "../../components/admin/parts.jsx";

export default function AdminAI() {
  const { data, loading, error } = useGet("/admin/ai");
  const k = data?.kpis;
  const peak = data ? data.byHour.indexOf(Math.max(...data.byHour)) : -1;

  return (
    <div className="adm-page">
      <div className="adm-head">
        <div><h1>Mastishq AI <span className="adm-chip green dot" style={{ verticalAlign: "middle", marginLeft: 8 }}>Live</span></h1><p>Doubt chat, question generation and answer checks · usage, quality and cost</p></div>
      </div>
      <ErrorNote error={error} />
      {loading && !data ? <Loading /> : data && (
        <>
          <div className="adm-grid c4">
            <Stat tone="blue" label="Conversations today" value={nf(k.conversationsToday)} sub="Chats updated today" />
            <Stat tone="green" label="Helpful rating" value={k.helpfulPct == null ? "–" : `${k.helpfulPct}%`} sub={`From ${nf(k.rated)} ratings · last 30 days`} />
            <Stat tone="amber" label="AI calls today" value={nf(k.callsToday)} sub={`${nf(k.searchesToday)} web searches`} />
            <Stat label="AI spend today" value={inrf(k.spendTodayInr)} sub={k.budgetInr ? `${k.budgetPct}% of ${inrf(k.budgetInr)} daily budget` : `Estimated at ₹${data.rate} per US$`} />
          </div>

          <div className="adm-grid s3">
            <div className="adm-card">
              <div className="hd"><div><h3>AI calls by hour</h3><div className="sub">Today, India time{peak >= 0 && Math.max(...data.byHour) > 0 ? ` · peak at ${String(peak).padStart(2, "0")}:00` : ""}</div></div></div>
              <BarChart data={data.byHour} labels={[[0, "00:00"], [3, "03:00"], [6, "06:00"], [9, "09:00"], [12, "12:00"], [15, "15:00"], [18, "18:00"], [21, "21:00"]]} highlight={Math.max(...data.byHour) > 0 ? peak : -1} />
            </div>
            <div className="adm-card">
              <div className="hd"><div><h3>Usage by feature</h3><div className="sub">Today&apos;s AI requests</div></div></div>
              {data.byFeature.length ? <Bars rows={data.byFeature.map((f) => ({ label: f.label, n: f.n, right: `${nf(f.n)} · ${inrf(f.costInr)}` }))} /> : <div className="adm-empty">No AI calls yet today.</div>}
            </div>
          </div>

          <div className="adm-grid s3">
            <div className="adm-card adm-tablewrap">
              <div className="hd"><div><h3>Flagged answers</h3><div className="sub">{nf(data.flaggedCount)} waiting · thumbs-down and reports from learners</div></div></div>
              {data.flagged.length === 0 ? <div className="adm-empty">Nothing flagged. 🎉</div> : (
                <table className="adm-table">
                  <thead><tr><th>Learner</th><th>What was flagged</th><th>Type</th><th>When</th></tr></thead>
                  <tbody>{data.flagged.map((f) => (
                    <tr key={f.id}><td><b>{f.learner}</b></td><td style={{ maxWidth: 360 }}>{f.text || <i>No text</i>}{f.note ? <small style={{ display: "block", color: "#6B7280" }}>Note: {f.note}</small> : null}</td><td><span className="adm-chip red">{f.kind}</span></td><td>{ago(f.at)}</td></tr>
                  ))}</tbody>
                </table>
              )}
            </div>
            <div className="adm-card">
              <div className="hd"><div><h3>Cost by model</h3><div className="sub">Last 30 days · estimated</div></div></div>
              {data.byModel.length ? (
                <div className="adm-list">{data.byModel.map((m) => (
                  <div key={m.model} style={{ alignItems: "center" }}><div style={{ flex: 1 }}><p><b>{m.model}</b></p><small>{nf(m.calls)} calls</small></div><b>{inrf(m.costInr)}</b></div>
                ))}</div>
              ) : <div className="adm-empty">No usage logged yet.</div>}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
