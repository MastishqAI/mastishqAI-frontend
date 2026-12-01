import { useState } from "react";
import api from "../api";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { useGet } from "../hooks";
import { buyPro, cancelAutopay } from "../upgrade.js";

const Check = ({ tone = "green" }) => (
  <span className={`pl-check ${tone}`} aria-hidden="true"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></span>
);

const n = (v) => Number(v).toLocaleString("en-IN");
const day = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");

// the daily numbers an admin sets in Settings, written for learners
function limitLines(l) {
  if (!l) return [];
  const out = [];
  if (l.questions > 0) out.push(`${n(l.questions)} quiz questions a day`);
  if (l.chat > 0) out.push(`${n(l.chat)} Ask AI chats a day`);
  if (l.search > 0) out.push(`${n(l.search)} answers with web sources a day`);
  if (l.upload > 0) out.push(`${n(l.upload)} study ${l.upload === 1 ? "file" : "files"} read a day`);
  return out;
}

// Free vs Pro. Pro is a monthly auto-pay subscription; the daily limits come from the admin Settings.
export default function Plans() {
  const { user, refresh } = useAuth();
  const nav = useNavigate();
  const cfg = useGet("/payments/config");
  const status = useGet("/payments/status");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [confirm, setConfirm] = useState(false);
  const c = cfg.data;
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState(null);       // { code, percent, amount } once a discount code checks out
  const [codeMsg, setCodeMsg] = useState("");
  const listPrice = c?.listAmount ?? 1000;
  const price = applied?.amount ?? c?.amount ?? 99;
  const baseAmount = c?.amount ?? 99;
  const st = status.data;
  const isPro = st ? st.plan === "pro" : user?.plan === "pro";
  const autopay = !!st?.autopay;
  const until = day(st?.planExpiresAt || user?.planExpiresAt);

  const start = async () => {
    setBusy(true); setMsg("");
    try { const r = await buyPro(user, price, applied?.code); if (r) { await refresh(); nav("/profile"); } } catch (e) { setMsg(e.message); } finally { setBusy(false); }
  };
  const apply = async () => {
    setCodeMsg(""); setApplied(null);
    if (!code.trim()) return;
    try { const r = await api.get("/payments/coupon", { params: { code: code.trim() } }); setApplied({ code: r.code, percent: r.percent, amount: r.amount }); }
    catch (e) { setCodeMsg(e.message); }
  };
  const stop = async () => {
    setBusy(true); setMsg("");
    try { await cancelAutopay(); setConfirm(false); status.reload(); } catch (e) { setMsg(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="container pl">
      <Link to="/profile" className="pl-back">← Back to Profile</Link>
      <header className="pl-head">
        <span className="pl-chip">Plans</span>
        <h1>Start free. Upgrade only if it helps.</h1>
        <p>Everything you need to find and fix lost marks is free. Pro gives you more AI questions and chats every day.</p>
      </header>

      <div className="pl-cards">
        <section className="pl-card">
          <div className="pl-top"><h2>Free</h2>{!isPro && <span className="pl-your">Your plan</span>}</div>
          <p className="pl-price"><b>₹0</b><span>forever</span></p>
          <p className="pl-note">No card needed. No trial that runs out.</p>
          <hr />
          <ul>
            {[...limitLines(c?.limits.free), "Mistake Bank and weak-spot practice", "My best, Levels, Points and Badges"].map((t) => <li key={t}><Check />{t}</li>)}
          </ul>
          <Link className="pl-btn outline" to="/">Continue with Free</Link>
        </section>

        <section className="pl-card pro">
          <div className="pl-top"><h2>{c?.planName || "Pro"}</h2>{isPro && <span className="pl-your blue">Your plan</span>}</div>
          <p className="pl-price"><b>₹{n(price)}</b>{listPrice > price && <s className="pl-was" aria-label={`was ₹${listPrice}`}>₹{n(listPrice)}</s>}<span>/ month</span></p>
          <p className="pl-note">{isPro && autopay ? `Auto-pay is on. Next charge around ${until}.` : isPro ? `Auto-pay is off. Pro stays until ${until}.` : "Charged automatically every month. Cancel any time."}</p>
          <hr />
          <ul>
            {[...limitLines(c?.limits.pro), "Everything in Free"].map((t) => <li key={t}><Check tone="blue" />{t}</li>)}
          </ul>
          {msg && <p className="pl-err" role="alert">{msg}</p>}
          {!(isPro && autopay) && c?.offer && !applied && (
            <button type="button" className="pl-offer" onClick={() => { setCode(c.offer.code); setApplied({ code: c.offer.code, percent: c.offer.percent, amount: c.offer.amount }); setCodeMsg(""); }}>
              <b>🎁 {c.offer.code} · {c.offer.percent}% off</b>
              <span>{c.offer.message || "Tap to use this offer"}</span>
            </button>
          )}
          {!(isPro && autopay) && (
            <div className="pl-code">
              <div>
                <input value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setApplied(null); setCodeMsg(""); }} onKeyDown={(e) => e.key === "Enter" && apply()} placeholder="Discount code" aria-label="Discount code" maxLength={20} />
                <button type="button" onClick={apply} disabled={!code.trim()}>Apply</button>
              </div>
              {applied && <p className="ok">{applied.percent}% off applied: ₹{n(applied.amount)} every month instead of ₹{n(baseAmount)}.</p>}
              {codeMsg && <p className="bad" role="alert">{codeMsg}</p>}
            </div>
          )}
          {isPro && autopay ? (
            confirm ? (
              <div className="pl-confirm">
                <p>Stop the monthly charge? You keep Pro until {until}.</p>
                <div><button type="button" className="pl-btn outline" onClick={() => setConfirm(false)} disabled={busy}>Keep auto-pay</button><button type="button" className="pl-btn solid" onClick={stop} disabled={busy}>{busy ? "Cancelling…" : "Yes, cancel"}</button></div>
              </div>
            ) : <button type="button" className="pl-btn outline" onClick={() => setConfirm(true)}>Cancel auto-pay</button>
          ) : (
            <button type="button" className="pl-btn solid" disabled={busy || (c && !c.enabled)} onClick={start}>
              {busy ? "Opening payment…" : isPro ? `Turn auto-pay back on · ₹${n(price)}/month` : `Start Pro · ₹${n(price)}/month`}
            </button>
          )}
        </section>
      </div>

      <div className="pl-trust"><span><Check />₹{n(price)} every month by auto-pay, cancel any time</span><span><Check />Secure Payment via Razorpay</span></div>
    </div>
  );
}
