import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import api from "../../api";
import { Icon } from "../../components/icons.jsx";
import { useGet } from "../../hooks";
import { Switch } from "../../components/admin/more.jsx";
import { BarChart, ErrorNote, Loading, Modal, Stat, Tabs, inrf, nf } from "../../components/admin/parts.jsx";
import { Conversations, Flagged, Guardrails, ModelBudget } from "../../components/admin/ai/AiTabs.jsx";

const REASONS = ["Wrong answers are spreading", "Cost is higher than planned", "The AI provider has a problem", "Planned maintenance", "Other"];
const FOR = [[0, "Until I resume it"], [1, "1 hour"], [4, "4 hours"], [24, "24 hours"]];
const WEEKDAY = new Date().toLocaleDateString("en-GB", { weekday: "long" });

// "Pause doubt chat for all learners?"
function PauseModal({ onClose, onDone }) {
  const [reason, setReason] = useState(REASONS[0]);
  const [hours, setHours] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const go = async () => { setBusy(true); setErr(""); try { await api.patch("/admin/ai/controls", { aiPaused: true, reason, hours }); onDone(); } catch (e) { setErr(e.message); setBusy(false); } };
  const head = (
    <div className="adm-mhead">
      <span className="adm-mic" aria-hidden><Icon.eyeOff size={20} /></span>
      <div><h3 style={{ marginTop: 8 }}>Pause doubt chat for all learners?</h3></div>
      <button type="button" className="adm-iconbtn" onClick={() => !busy && onClose()} aria-label="Close"><Icon.x size={18} /></button>
    </div>
  );
  return (
    <Modal title="Pause doubt chat" head={head} wide onClose={() => !busy && onClose()}>
      <p>Learners will see &ldquo;AI is resting&rdquo; in chat until you resume it. Open conversations stay saved, and quizzes keep running.</p>
      <label className="adm-mlabel" htmlFor="ps-reason">Reason</label>
      <select id="ps-reason" className="adm-sel full" value={reason} onChange={(e) => setReason(e.target.value)}>{REASONS.map((r) => <option key={r}>{r}</option>)}</select>
      <label className="adm-mlabel" htmlFor="ps-for">Pause for</label>
      <select id="ps-for" className="adm-sel full" value={hours} onChange={(e) => setHours(Number(e.target.value))}>{FOR.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
      <ErrorNote error={err} />
      <div className="row"><button type="button" className="adm-btn" onClick={onClose} disabled={busy}>Cancel</button><button type="button" className="adm-btn danger" onClick={go} disabled={busy}>{busy ? "Pausing…" : "Pause doubt chat"}</button></div>
    </Modal>
  );
}

function Overview({ data, day, setDay, reload }) {
  const nav = useNavigate();
  const k = data.kpis, c = data.controls;
  const [err, setErr] = useState("");
  const toggle = async (key, on) => { setErr(""); try { await api.patch("/admin/ai/controls", { guardrails: { [key]: on } }); reload(); } catch (e) { setErr(e.message); } };
  const topFeature = Math.max(1, ...data.byFeature.map((f) => f.n));
  const GR = [["syllabus", "Stay within the exam syllabus"], ["sources", "Always show sources with answers"], ["medium", "Reply in the learner's language (Hindi/English)"], ["offTopic", "Refuse off-topic questions"]];
  const b = data.budget;
  return (
    <>
      <div className="adm-grid c4">
        <Stat tone="blue" label="Conversations today" value={nf(k.conversationsToday)} sub={k.vsLastWeekPct == null ? "No data for last week yet" : `${k.vsLastWeekPct >= 0 ? "+" : ""}${k.vsLastWeekPct}% vs last ${WEEKDAY}`} />
        <Stat tone="green" label="Helpful rating" value={k.helpfulPct == null ? "–" : `${k.helpfulPct}%`} sub={`From ${nf(k.rated)} ratings`} />
        <Stat tone="amber" label="Response time · p95" value={k.p95Sec == null ? "–" : `${k.p95Sec} s`} sub="Target under 2 s" />
        <Stat label="Token spend today" value={inrf(k.spendTodayInr)} sub={k.budgetInr ? `${k.budgetPct}% of ${inrf(k.budgetInr)} daily budget` : "No daily budget set"} />
      </div>
      <ErrorNote error={err} />
      <div className="adm-grid s3">
        <div className="adm-card">
          <div className="hd"><div><h3>Conversations by hour</h3><div className="sub">{day === "week" ? "Last 7 days" : day === "yesterday" ? "Yesterday" : "Today"}{data.peakHour != null ? ` · peak at ${String(data.peakHour).padStart(2, "0")}:00` : ""}</div></div>
            <select className="adm-sel" value={day} onChange={(e) => setDay(e.target.value)} aria-label="Period"><option value="today">Today</option><option value="yesterday">Yesterday</option><option value="week">Last 7 days</option></select></div>
          <BarChart data={data.byHour} labels={[[0, "00:00"], [3, "03:00"], [6, "06:00"], [9, "09:00"], [12, "12:00"], [15, "15:00"], [18, "18:00"], [21, "21:00"], [23, "23:00"]]} highlight={data.peakHour ?? -1} emptyText="No conversations yet" />
        </div>
        <div className="adm-card">
          <div className="hd"><div><h3>Usage by feature</h3><div className="sub">Share of today&apos;s AI requests</div></div></div>
          {data.byFeature.length === 0 ? <div className="adm-empty">No AI calls yet today.</div> : data.byFeature.map((f) => {
            const I = Icon[f.icon] || Icon.zap;
            return <div key={f.key} className="ai-feat"><div><span><I size={16} />{f.label}</span><b>{nf(f.n)}</b></div><i><u style={{ width: `${(f.n / topFeature) * 100}%` }} /></i></div>;
          })}
        </div>
      </div>
      <div className="adm-grid s3">
        <div className="adm-card adm-tablewrap">
          <div className="hd"><div><h3>Flagged answers</h3><div className="sub">Thumbs-down or reported answers waiting for a human</div></div>
            <Link className="adm-btn sm" to="/admin/ai?tab=flagged"><Icon.externalLink size={14} />Open in Moderation</Link></div>
          {data.flagged.length === 0 ? <div className="adm-empty">Nothing flagged. 🎉</div> : data.flagged.map((f) => (
            <div key={f.id} className="ai-row">
              <span className="ai-av">{f.learner.slice(0, 2).toUpperCase()}</span>
              <div><b>{f.learner}</b><p>&ldquo;{f.text}&rdquo;</p></div>
              <div className="r"><span className={`adm-chip ${f.kind === "report_answer" ? "red" : "amber"}`}>{f.reason}</span><small>{f.ago} ago</small></div>
              <button type="button" className="adm-btn sm" onClick={() => nav(`/admin/ai/flagged/${f.id}`)}>Review</button>
            </div>
          ))}
        </div>
        <div className="adm-card">
          <div className="hd"><div><h3>Guardrails</h3><div className="sub">Applies to every learner conversation</div></div></div>
          {GR.map(([key, label]) => <div className="adm-switchrow" key={key}><span>{label}</span><Switch checked={c.guardrails[key]} onChange={(on) => toggle(key, on)} disabled={!c.canEdit} label={label} /></div>)}
          <div className="adm-row2" style={{ marginTop: 8 }}>
            <div><div className="adm-mlabel" style={{ marginTop: 0 }}>Free plan</div><div className="ai-ro">{data.limits.freeChat} chats per day</div></div>
            <div><div className="adm-mlabel" style={{ marginTop: 0 }}>Pro plan</div><div className="ai-ro">{data.limits.proChat} chats per day</div></div>
          </div>
          <div className="ai-bud"><span>Monthly budget</span><b>{b.monthlyInr ? `${inrf(b.monthSpendInr)} / ${inrf(b.monthlyInr)}` : `${inrf(b.monthSpendInr)} this month`}</b></div>
          {b.monthlyInr > 0 && <div className="adm-bar"><i><u style={{ width: `${Math.min(100, Math.round((b.monthSpendInr / b.monthlyInr) * 100))}%` }} /></i></div>}
        </div>
      </div>
    </>
  );
}

export default function AdminAI() {
  const [sp, setSp] = useSearchParams();
  const tab = ["overview", "conversations", "flagged", "guardrails", "model"].includes(sp.get("tab")) ? sp.get("tab") : "overview";
  const [day, setDay] = useState("today");
  const { data, loading, error, reload } = useGet(`/admin/ai?day=${day}`);
  const [pause, setPause] = useState(false);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => { document.title = "Mastishq AI · Admin"; }, []);
  const c = data?.controls;

  const resume = async () => { setErr(""); setNote(""); try { await api.patch("/admin/ai/controls", { aiPaused: false }); setNote("Doubt chat is back on."); reload(); } catch (e) { setErr(e.message); } };
  const setTab = (t) => { const n = new URLSearchParams(sp); if (t === "overview") n.delete("tab"); else n.set("tab", t); setSp(n, { replace: true }); };

  return (
    <div className="adm-page">
      <div className="adm-head">
        <div>
          <h1>Mastishq AI {c?.aiPaused ? <span className="adm-chip amber dot" style={{ verticalAlign: "middle", marginLeft: 8 }}>Paused</span> : <span className="adm-chip green dot" style={{ verticalAlign: "middle", marginLeft: 8 }}>Live</span>}</h1>
          <p>Doubt chat, question generation, weak-spot sets and lost-marks diagnosis — usage, quality and guardrails{c?.aiPaused ? ` · paused${c.pausedReason ? `: ${c.pausedReason}` : ""}${c.pausedUntil ? ` until ${new Date(c.pausedUntil).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : ""}` : ""}</p>
        </div>
        <div className="adm-pill">
          <Link className="adm-btn" to="/admin/ai/prompts"><Icon.fileText size={16} />Prompt library</Link>
          {c?.canEdit && (c.aiPaused
            ? <button type="button" className="adm-btn primary" onClick={resume}><Icon.eye size={16} />Resume doubt chat</button>
            : <button type="button" className="adm-btn danger" onClick={() => setPause(true)}><Icon.eyeOff size={16} />Pause doubt chat</button>)}
        </div>
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: "overview", label: "Overview" }, { key: "conversations", label: "Conversations", count: data?.counts.conversations }, { key: "flagged", label: "Flagged", count: data?.counts.flagged }, { key: "guardrails", label: "Guardrails" }, { key: "model", label: "Model & budget" }]} />
      <ErrorNote error={error || err} />
      {note && <div className="adm-note" role="status" onClick={() => setNote("")}>{note}</div>}
      {loading && !data ? <Loading /> : data && (
        <div style={{ marginTop: 16 }}>
          {tab === "overview" && <Overview data={data} day={day} setDay={setDay} reload={reload} />}
          {tab === "conversations" && <Conversations />}
          {tab === "flagged" && <Flagged onChanged={reload} />}
          {tab === "guardrails" && <Guardrails controls={data.controls} onSaved={reload} />}
          {tab === "model" && <ModelBudget onSaved={reload} />}
        </div>
      )}
      {pause && <PauseModal onClose={() => setPause(false)} onDone={() => { setPause(false); setNote("Doubt chat is paused for all learners."); reload(); }} />}
    </div>
  );
}
