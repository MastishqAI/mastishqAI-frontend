import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../../api";
import Markdown from "../../Markdown.jsx";
import { Icon } from "../../icons.jsx";
import { useGet } from "../../../hooks";
import { Switch, downloadXls } from "../more.jsx";
import { ErrorNote, Loading, Modal, Stat, inrf, nf } from "../parts.jsx";

const initials = (n = "") => n.replace(/[^A-Za-z ]/g, "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "L";

/* ------------------------------ Conversations (A.11.1) ------------------------------ */
function ViewConversation({ id, onClose }) {
  const { data, error } = useGet(`/admin/ai/conversations/${id}`);
  const head = <div className="adm-mhead plain"><div><h3>{data?.title || "Conversation"}</h3><p>{data ? `${data.learner} · ${data.messages.length} message${data.messages.length === 1 ? "" : "s"}` : ""}</p></div><button type="button" className="adm-iconbtn" onClick={onClose} aria-label="Close"><Icon.x size={18} /></button></div>;
  return (
    <Modal title="Conversation" head={head} wide onClose={onClose}>
      <ErrorNote error={error} />
      {!data && !error ? <p>Loading…</p> : <div className="ai-thread">{data?.messages.map((m, i) => <div key={i} className={m.role}><small>{m.role === "learner" ? "Learner asked" : "Mastishq AI replied"}</small>{m.role === "learner" ? <p>{m.text}</p> : <div className="ai-md"><Markdown text={m.text} /></div>}</div>)}</div>}
      <div className="row"><button type="button" className="adm-btn" onClick={onClose}>Close</button></div>
    </Modal>
  );
}

export function Conversations() {
  const [q, setQ] = useState("");
  const [dq, setDq] = useState("");
  const [f, setF] = useState({ feature: "", date: "today", rating: "" });
  const [page, setPage] = useState(1);
  const [view, setView] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { const t = setTimeout(() => { setDq(q); setPage(1); }, 350); return () => clearTimeout(t); }, [q]);
  const qs = new URLSearchParams({ ...(dq && { q: dq }), ...(f.feature && { feature: f.feature }), date: f.date, ...(f.rating && { rating: f.rating }) }).toString();
  const { data, loading, error } = useGet(`/admin/ai/conversations?${qs}&page=${page}&limit=8`);
  const set = (patch) => { setF((x) => ({ ...x, ...patch })); setPage(1); };
  const k = data?.kpis;
  const trend = k && k.avgMessages != null && k.prevAvgMessages != null ? (k.avgMessages >= k.prevAvgMessages ? `Up from ${k.prevAvgMessages} last week` : `Down from ${k.prevAvgMessages} last week`) : "Last 7 days";
  return (
    <>
      {k && (
        <div className="adm-grid c4">
          <Stat tone="blue" label="Conversations today" value={nf(k.conversationsToday)} />
          <Stat tone="green" label="Helpful rating" value={k.helpfulPct == null ? "–" : `${k.helpfulPct}%`} sub={`From ${nf(k.rated)} ratings`} />
          <Stat tone="amber" label="Flagged for review" value={nf(k.flagged)} sub="Waiting for a human" />
          <Stat label="Avg messages per chat" value={k.avgMessages ?? "–"} sub={trend} />
        </div>
      )}
      <div className="ai-filters">
        <div className="adm-search"><Icon.search size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by learner, question or topic…" aria-label="Search conversations" /></div>
        <label><span>Feature</span><select className="adm-sel" value={f.feature} onChange={(e) => set({ feature: e.target.value })}><option value="">All features</option><option value="ask">Ask AI</option><option value="doubt">Doubt chat</option></select></label>
        <label><span>Date</span><select className="adm-sel" value={f.date} onChange={(e) => set({ date: e.target.value })}><option value="today">Today</option><option value="week">Last 7 days</option><option value="month">Last 30 days</option><option value="all">All time</option></select></label>
        <label><span>Rating</span><select className="adm-sel" value={f.rating} onChange={(e) => set({ rating: e.target.value })}><option value="">Any rating</option><option value="helpful">Helpful</option><option value="not_helpful">Not helpful</option></select></label>
      </div>
      <ErrorNote error={error || err} />
      <div className="adm-card adm-tablewrap">
        <div className="hd"><div><h3>All conversations</h3><div className="sub">Every doubt chat and AI request · newest first</div></div>
          <button type="button" className="adm-btn sm" onClick={() => downloadXls(`/admin/ai/conversations-export?${qs}`, "ai-conversations.xls").catch((e) => setErr(e.message))}><Icon.download size={14} />Export xls</button></div>
        {loading && !data ? <Loading /> : data?.items.length === 0 ? <div className="adm-empty">No conversations match these filters.</div> : data?.items.map((i) => (
          <div key={i.id} className="ai-row">
            <span className="ai-av">{i.learner.slice(0, 2).toUpperCase()}</span>
            <div><b>{i.learner}</b><small> · {i.topic || i.featureLabel}</small><p>&ldquo;{i.text}&rdquo;</p></div>
            <div className="r">{i.rating && <span className={`adm-chip ${i.rating === "helpful" ? "green" : "red"}`}>{i.rating === "helpful" ? "Helpful" : "Not helpful"}</span>}<small>{i.ago} ago</small></div>
            <button type="button" className="adm-btn sm" onClick={() => setView(i.id)}>View</button>
          </div>
        ))}
        {data && data.total > 0 && (
          <div className="adm-foot"><span>Showing {(page - 1) * data.limit + 1}–{Math.min(page * data.limit, data.total)} of {nf(data.total)} conversations</span>
            <div className="adm-pill"><button type="button" className="adm-btn sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><button type="button" className="adm-btn sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button></div></div>
        )}
      </div>
      {view && <ViewConversation id={view} onClose={() => setView(null)} />}
    </>
  );
}

/* ------------------------------ Flagged (A.11.2) ------------------------------ */
export function Flagged({ onChanged }) {
  const nav = useNavigate();
  const [reason, setReason] = useState("all");
  const { data, loading, error } = useGet(`/admin/ai/flagged?reason=${reason}`);
  const k = data?.kpis;
  const chips = [["all", `All · ${data?.counts.all ?? 0}`], ["report", "Reported answer"], ["thumbs", "Thumbs down"]];
  return (
    <>
      {k && (
        <div className="adm-grid c4">
          <Stat tone="blue" label="Awaiting review" value={nf(k.awaiting)} sub={k.oldestWaiting ? `Oldest waiting ${k.oldestWaiting}` : "Nothing waiting"} />
          <Stat tone="green" label="Fixed this week" value={nf(k.fixedThisWeek)} sub="With a corrected answer" />
          <Stat tone="amber" label="Reported by learners" value={nf(k.reported7d)} sub="In the last 7 days" />
          <Stat label="Avg review time" value={k.avgReviewMin == null ? "–" : `${k.avgReviewMin} min`} sub="Flag to decision, last 30 days" />
        </div>
      )}
      <div className="ai-chips" role="tablist">{chips.map(([key, label]) => <button type="button" key={key} className={reason === key ? "on" : ""} onClick={() => setReason(key)}>{reason === key && <Icon.check size={14} />}{label}</button>)}</div>
      <ErrorNote error={error} />
      <div className="adm-card adm-tablewrap">
        <div className="hd"><div><h3>Flagged answers</h3><div className="sub">Thumbs-down or reported answers waiting for a human</div></div><Link className="adm-btn sm" to="/admin/reports"><Icon.externalLink size={14} />Open in Moderation</Link></div>
        {loading && !data ? <Loading /> : data?.items.length === 0 ? <div className="adm-empty">Nothing is waiting for review. 🎉</div> : data?.items.map((i) => (
          <div key={i.id} className="ai-row">
            <span className="ai-av">{initials(i.learner)}</span>
            <div><b>{i.learner}</b><p>&ldquo;{i.text}&rdquo;</p></div>
            <div className="r"><span className={`adm-chip ${i.kind === "report_answer" ? "red" : "amber"}`}>{i.reason}</span><small>{i.ago} ago</small></div>
            <button type="button" className="adm-btn sm" onClick={() => nav(`/admin/ai/flagged/${i.id}`)}>Review</button>
          </div>
        ))}
      </div>
    </>
  );
}

/* ------------------------------ Guardrails (A.11.3) ------------------------------ */
const BEHAVIOUR = [
  ["syllabus", "Stay within the exam syllabus", "Answers only cover exam-preparation topics."],
  ["sources", "Always show sources with answers", "Every answer names the chapter or past-year question it is based on."],
  ["medium", "Reply in the learner's language", "Hindi questions get Hindi replies, everyone else gets English."],
  ["offTopic", "Refuse off-topic questions", "Politely declines chit-chat and anything unrelated to exam prep."],
];
export function Guardrails({ controls, onSaved }) {
  const [g, setG] = useState(controls.guardrails);
  const [topics, setTopics] = useState(controls.blockedTopics);
  const [adding, setAdding] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  useEffect(() => { setG(controls.guardrails); setTopics(controls.blockedTopics); }, [controls]);
  const edit = controls.canEdit;
  const changes = BEHAVIOUR.filter(([k]) => g[k] !== controls.guardrails[k]).length + (JSON.stringify(topics) !== JSON.stringify(controls.blockedTopics) ? 1 : 0);
  const add = () => { const t = adding.replace(/\s+/g, " ").trim(); if (t.length >= 2 && !topics.some((x) => x.toLowerCase() === t.toLowerCase())) setTopics([...topics, t]); setAdding(""); };
  const save = async () => { setBusy(true); setErr(""); setOk(""); try { await api.patch("/admin/ai/controls", { guardrails: g, blockedTopics: topics }); setOk("Saved. The guardrails apply to every learner conversation now."); onSaved(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  return (
    <>
      <div className="adm-grid s3">
        <div className="adm-card">
          <div className="hd"><div><h3>Answer behaviour</h3><div className="sub">What Mastishq AI may and may not do in a learner conversation</div></div></div>
          {BEHAVIOUR.map(([k, t, d]) => (
            <div className="adm-switchrow" key={k}><div><b>{t}</b><div className="adm-hint" style={{ marginTop: 2 }}>{d}</div></div><Switch checked={g[k]} onChange={(on) => setG({ ...g, [k]: on })} disabled={!edit} label={t} /></div>
          ))}
        </div>
        <div>
          <div className="adm-card">
            <div className="hd"><div><h3>Blocked topics</h3><div className="sub">AI declines these and says it can only help with exam preparation</div></div></div>
            <div className="ai-topics">{topics.map((t) => <span key={t}>{t}{edit && <button type="button" aria-label={`Remove ${t}`} onClick={() => setTopics(topics.filter((x) => x !== t))}><Icon.x size={12} /></button>}</span>)}{!topics.length && <small>No blocked topics yet.</small>}</div>
            {edit && (
              <div className="ai-add"><input className="adm-in" value={adding} onChange={(e) => setAdding(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Add a topic, for example Politics" maxLength={40} aria-label="New blocked topic" /><button type="button" className="adm-btn" onClick={add} disabled={adding.trim().length < 2}>Add topic</button></div>
            )}
          </div>
          <div className="adm-card" style={{ marginTop: 16 }}>
            <div className="hd"><div><h3>Escalation</h3><div className="sub">When an answer needs a human</div></div></div>
            <div className="adm-mlabel" style={{ marginTop: 0 }}>Send flagged answers to</div>
            <select className="adm-sel full" disabled value="queue" aria-label="Send flagged answers to"><option value="queue">Flagged tab (moderation queue)</option></select>
            <div className="adm-hint" style={{ marginTop: 8 }}>Learner thumbs-downs and reports land in the Flagged tab. Automatic flagging by confidence and email alerts need an answer-confidence score and email, which are not connected yet.</div>
          </div>
        </div>
      </div>
      <ErrorNote error={err} />
      {ok && <div className="adm-note" role="status" style={{ marginTop: 16 }}>{ok}</div>}
      {edit && (
        <div className="adm-card ai-savebar"><span>{changes ? `${changes} unsaved change${changes === 1 ? "" : "s"} · guardrails apply to every learner conversation straight away` : "No unsaved changes"}</span>
          <div className="adm-pill"><button type="button" className="adm-btn sm" disabled={!changes || busy} onClick={() => { setG(controls.guardrails); setTopics(controls.blockedTopics); }}>Discard</button><button type="button" className="adm-btn primary" disabled={!changes || busy} onClick={save}>{busy ? "Saving…" : "Save guardrails"}</button></div></div>
      )}
    </>
  );
}

/* ------------------------------ Model & budget (A.11.4) ------------------------------ */
export function ModelBudget({ onSaved }) {
  const { data, loading, error, reload } = useGet("/admin/ai/model");
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const base = useRef(null);
  useEffect(() => {
    if (!data) return;
    const v = { primary: data.model.primary, fallback: data.model.fallback, style: data.model.style, length: data.model.length, fallbackWhenSlow: data.model.fallbackWhenSlow, dailyBudgetInr: String(data.budget.dailyInr || 0), monthlyInr: String(data.budget.monthlyInr || 0), autoPause: data.budget.autoPause, freeChat: String(data.limits.freeChat), proChat: String(data.limits.proChat) };
    base.current = v; setF(v);
  }, [data]);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorNote error={error} />;
  if (!f) return null;
  const edit = data.canEdit, set = (p) => { setOk(""); setF((x) => ({ ...x, ...p })); };
  const dirty = JSON.stringify(f) !== JSON.stringify(base.current);
  const save = async () => {
    setBusy(true); setErr(""); setOk("");
    try {
      await api.patch("/admin/ai/model", { model: { primary: f.primary, fallback: f.fallback, style: f.style, length: f.length, fallbackWhenSlow: f.fallbackWhenSlow }, budget: { monthlyInr: Number(f.monthlyInr), autoPause: f.autoPause }, dailyBudgetInr: Number(f.dailyBudgetInr), freeChat: Number(f.freeChat), proChat: Number(f.proChat) });
      setOk("Saved. The changes are live now."); reload(); onSaved?.();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const b = data.budget, pct = (a, m) => (m > 0 ? Math.min(100, Math.round((a / m) * 100)) : 0);
  const sel = (label, key, opts, blank) => (
    <div><label className="adm-mlabel" style={{ marginTop: 0 }}>{label}</label>
      <select className="adm-sel full" value={f[key]} disabled={!edit} onChange={(e) => set({ [key]: e.target.value })}>{blank && <option value="">{blank}</option>}{opts.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></div>
  );
  const top = Math.max(1, ...data.spend.byFeature.map((x) => x.costInr));
  return (
    <>
      <div className="adm-grid s3">
        <div className="adm-card">
          <div className="hd"><div><h3>Models</h3><div className="sub">Which model answers learners, and how it behaves</div></div></div>
          <div className="adm-row2" style={{ marginTop: 0 }}>{sel("Primary model", "primary", data.models, `Server default (${data.serverModel})`)}{sel("Fallback model", "fallback", data.models, "None")}</div>
          <div className="adm-row2">{sel("Answer style", "style", data.styles)}{sel("Max answer length", "length", data.lengths)}</div>
          <div className="adm-switchrow"><div><b>Switch to the fallback model when answers are slow</b><div className="adm-hint" style={{ marginTop: 2 }}>Used automatically if the primary model takes longer than 4 seconds, or fails.</div></div><Switch checked={f.fallbackWhenSlow} onChange={(on) => set({ fallbackWhenSlow: on })} disabled={!edit || !f.fallback} label="Switch to the fallback model when slow" /></div>
        </div>
        <div className="adm-card">
          <div className="hd"><div><h3>Spend by feature</h3><div className="sub">Share of today&apos;s {inrf(data.spend.todayInr)} token spend</div></div></div>
          {data.spend.byFeature.length === 0 ? <div className="adm-empty">No AI spend yet today.</div> : data.spend.byFeature.map((x) => { const I = Icon[x.icon] || Icon.zap; return <div key={x.key} className="ai-feat"><div><span><I size={16} />{x.label}</span><b>{inrf(x.costInr)}</b></div><i><u style={{ width: `${(x.costInr / top) * 100}%` }} /></i></div>; })}
        </div>
      </div>
      <div className="adm-grid s3">
        <div className="adm-card">
          <div className="hd"><div><h3>Budget &amp; limits</h3><div className="sub">Spend caps and daily chats per plan</div></div></div>
          <div className="ai-bud"><span>Daily budget</span><b>{inrf(data.spend.todayInr)} / {b.dailyInr ? inrf(b.dailyInr) : "no budget"}</b></div><div className="adm-bar"><i><u style={{ width: `${pct(data.spend.todayInr, b.dailyInr)}%` }} /></i></div>
          <div className="ai-bud"><span>Monthly budget</span><b>{inrf(b.monthSpendInr)} / {b.monthlyInr ? inrf(b.monthlyInr) : "no budget"}</b></div><div className="adm-bar"><i><u style={{ width: `${pct(b.monthSpendInr, b.monthlyInr)}%` }} /></i></div>
          <div className="adm-row2"><div><label className="adm-mlabel" style={{ marginTop: 0 }}>Daily budget (₹)</label><input className="adm-in" type="number" min="0" value={f.dailyBudgetInr} disabled={!edit} onChange={(e) => set({ dailyBudgetInr: e.target.value })} /></div><div><label className="adm-mlabel" style={{ marginTop: 0 }}>Monthly budget (₹)</label><input className="adm-in" type="number" min="0" value={f.monthlyInr} disabled={!edit} onChange={(e) => set({ monthlyInr: e.target.value })} /></div></div>
          <div className="adm-row2"><div><label className="adm-mlabel" style={{ marginTop: 0 }}>Free plan · chats per day</label><input className="adm-in" type="number" min="0" value={f.freeChat} disabled={!edit} onChange={(e) => set({ freeChat: e.target.value })} /></div><div><label className="adm-mlabel" style={{ marginTop: 0 }}>Pro plan · chats per day</label><input className="adm-in" type="number" min="0" value={f.proChat} disabled={!edit} onChange={(e) => set({ proChat: e.target.value })} /></div></div>
        </div>
        <div className="adm-card">
          <div className="hd"><div><h3>Spend alerts</h3><div className="sub">Who hears about it, and when</div></div></div>
          <div className="adm-switchrow"><div><b>Pause AI automatically at 100%</b><div className="adm-hint" style={{ marginTop: 2 }}>When today&apos;s spend reaches the daily budget, learners see a short &ldquo;AI is resting&rdquo; message until tomorrow.</div></div><Switch checked={f.autoPause} onChange={(on) => set({ autoPause: on })} disabled={!edit} label="Pause AI automatically at 100%" /></div>
          <div className="adm-hint" style={{ marginTop: 12 }}>Email alerts at 80% and weekly summaries need an email service, which is not connected yet.</div>
        </div>
      </div>
      <ErrorNote error={err} />
      {ok && <div className="adm-note" role="status" style={{ marginTop: 16 }}>{ok}</div>}
      {edit && (
        <div className="adm-card ai-savebar"><span>{dirty ? "You have unsaved changes" : "No unsaved changes"}</span>
          <div className="adm-pill"><button type="button" className="adm-btn sm" disabled={!dirty || busy} onClick={() => setF(base.current)}>Discard</button><button type="button" className="adm-btn primary" disabled={!dirty || busy} onClick={save}>{busy ? "Saving…" : "Save changes"}</button></div></div>
      )}
    </>
  );
}
