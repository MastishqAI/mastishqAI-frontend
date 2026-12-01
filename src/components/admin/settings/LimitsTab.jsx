import { useEffect, useState } from "react";
import api from "../../../api";
import { useGet } from "../../../hooks";
import { useAdmin } from "../AdminCtx.jsx";
import { Field } from "../more.jsx";
import { ErrorNote, Loading } from "../parts.jsx";

/* ---------------- Platform: plan price, AI limits ---------------- */
export default function LimitsTab() {
  const { can } = useAdmin();
  const edit = can("settings", "edit");
  const { data, loading, error, reload } = useGet("/admin/settings");
  const [v, setV] = useState(null);
  const [est, setEst] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  useEffect(() => { if (data) { setV({ ...data.platform, freeLimits: { ...data.platform.freeLimits }, proLimits: { ...data.platform.proLimits } }); setEst(data.estimate); } }, [data]);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorNote error={error} />;
  if (!v) return null;
  const set = (patch) => { setOk(""); setV((x) => ({ ...x, ...patch })); };
  const setLimit = (who, k, val) => { setOk(""); setV((x) => ({ ...x, [who]: { ...x[who], [k]: val } })); };
  const save = async () => {
    setBusy(true); setErr(""); setOk("");
    try { const r = await api.patch("/admin/settings/platform", v); setEst(r.estimate); setOk("Saved. The new price and limits are live now."); reload(); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const num = (k) => <input className="adm-in" type="number" min="0" value={v[k]} onChange={(e) => set({ [k]: e.target.value })} disabled={!edit} />;
  const LIM = [["questions", "Quiz questions per day", "An easy quiz is 10 questions, medium 20, hard 40."], ["chat", "Ask AI chats per day", "Tutor and doubt-chat messages."], ["search", "Web-source answers per day", "Costs the most. 0 = not included."], ["upload", "Files read per day", "Study files and scans."]];
  const col = (who, title, sub) => (
    <div className="adm-card">
      <h3>{title}</h3><div className="sub">{sub}</div>
      {LIM.map(([k, label, hint]) => (
        <Field key={k} label={label} hint={hint}>
          <input className="adm-in" type="number" min="0" value={v[who][k]} onChange={(e) => setLimit(who, k, e.target.value)} disabled={!edit} />
        </Field>
      ))}
    </div>
  );

  return (
    <>
      {!edit && <div className="adm-note" style={{ marginBottom: 16 }}>Your role can view these settings but not change them.</div>}
      <div className="adm-grid s2b">
        <div className="adm-card">
          <h3>Pro plan price</h3><div className="sub">Charged automatically every month by auto-pay (Razorpay). Shown on the Plans screen.</div>
          <div className="adm-row2">
            <Field label="Price per month (₹)" hint="Includes GST. A new price applies to new subscriptions; people already subscribed keep the price they joined at.">{num("priceInr")}</Field>
            <Field label="Struck-out price (₹)" hint="Shown crossed out next to the price. 0 hides it.">{num("listPriceInr")}</Field>
          </div>
        </div>
        <div className="adm-card">
          <h3>AI cost controls</h3><div className="sub">Used for the cost cards in the admin console</div>
          <div className="adm-row2">
            <Field label="Rupees per US$" hint="Converts OpenAI cost (USD) to ₹.">{num("usdInr")}</Field>
            <Field label="Daily AI budget (₹)" hint="Shows a budget bar on the AI page. 0 hides it.">{num("aiBudgetInr")}</Field>
          </div>
        </div>
      </div>

      <div className="adm-grid s2b">{col("freeLimits", "Free users: daily limits", "What every learner gets for free, per day (India time). 0 means not included.")}{col("proLimits", "Pro users: daily limits", "What a paying learner gets per day. Each number must be at least the free one.")}</div>

      {est && (
        <div className="adm-card">
          <h3>Does the price cover the limits?</h3><div className="sub">A rough estimate from the saved numbers. Save first to refresh it.</div>
          <div className="adm-row4">
            <div className="adm-stat blue" style={{ marginTop: 12 }}><div className="lb">Income per Pro month</div><div className="v">₹{est.netPerMonthInr}</div><div className="s">After GST and Razorpay fees</div></div>
            <div className="adm-stat" style={{ marginTop: 12 }}><div className="lb">AI cost, typical Pro user</div><div className="v">₹{est.proTypicalInr}</div><div className="s">About {Math.round(est.typicalShare * 100)}% of the daily limits used</div></div>
            <div className={`adm-stat ${est.proMarginWorstInr < 0 ? "red" : "green"}`} style={{ marginTop: 12 }}><div className="lb">AI cost, every limit used</div><div className="v">₹{est.proWorstInr}</div><div className="s">{est.proMarginWorstInr < 0 ? `Loses ₹${Math.abs(est.proMarginWorstInr)} a month` : `Leaves ₹${est.proMarginWorstInr} a month`}</div></div>
            <div className="adm-stat" style={{ marginTop: 12 }}><div className="lb">AI cost, one free user</div><div className="v">₹{est.freeWorstInr}</div><div className="s">Every limit used · about ₹{est.freeTypicalInr} typical</div></div>
          </div>
          <p className="sub" style={{ marginTop: 12 }}>A typical Pro user {est.proMarginTypicalInr >= 0 ? `leaves about ₹${est.proMarginTypicalInr}` : `loses about ₹${Math.abs(est.proMarginTypicalInr)}`} a month after AI cost. Web-source answers and file reads cost the most per use. These are estimates from OpenAI list prices, not your real bill (see the Mastishq AI page).</p>
        </div>
      )}

      <ErrorNote error={err} />
      {ok && <div className="adm-note" style={{ marginTop: 12 }}>{ok}</div>}
      {edit && <div className="adm-actions-end"><button type="button" className="adm-btn primary" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save changes"}</button></div>}
    </>
  );
}
