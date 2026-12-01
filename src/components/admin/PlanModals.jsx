import { useEffect, useState } from "react";
import api from "../../api";
import { Icon } from "../icons.jsx";
import { useGet } from "../../hooks";
import { ErrorNote, Modal, nf } from "./parts.jsx";

const rupee = (n) => `₹${nf(Math.round((Number(n) || 0) * 100) / 100)}`;

// header shared by both dialogs: title, one line of help, close button (Figma M · Plan price / Discount offer)
const Head = ({ title, sub, onClose }) => (
  <div className="adm-mhead plain">
    <div><h3>{title}</h3><p>{sub}</p></div>
    <button type="button" className="adm-iconbtn" onClick={onClose} aria-label="Close"><Icon.x size={18} /></button>
  </div>
);
const Lbl = ({ children, htmlFor }) => <label className="adm-mlabel" htmlFor={htmlFor}>{children}</label>;
const Hint = ({ children }) => <div className="adm-hint">{children}</div>;

/* ---------------- Edit plan price ---------------- */
export function PlanModal({ onClose, onSaved }) {
  const { data, error } = useGet("/admin/settings");
  const [v, setV] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { if (data) setV({ planName: data.general.planName, priceInr: data.platform.priceInr, listPriceInr: data.platform.listPriceInr, gstPercent: data.general.gstPercent, proEnabled: data.general.proEnabled }); }, [data]);
  const set = (p) => setV((x) => ({ ...x, ...p }));
  const save = async (proEnabled) => {
    setBusy(true); setErr("");
    try { await api.patch("/admin/settings/plan", { ...v, proEnabled }); onSaved(proEnabled ? "The plan is live with the new price." : "The plan is switched off. Learners cannot start it until you go live again."); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const gst = Number(v?.gstPercent) || 0, price = Number(v?.priceInr) || 0;
  const head = <Head title="Edit plan price" sub="Set the amount shown on the Plans screen in the app." onClose={onClose} />;
  return (
    <Modal title="Edit plan price" head={head} wide onClose={() => !busy && onClose()}>
      {!v ? <p>{error || "Loading…"}</p> : (
        <>
          <div className="adm-radios" role="radiogroup" aria-label="Billing">
            <label className="on"><input type="radio" name="bill" checked readOnly /><span><b>Monthly</b><small>Billed every month</small></span></label>
            <label className="off" title="Yearly billing is not available yet"><input type="radio" name="bill" disabled /><span><b>Yearly</b><small>Not available yet</small></span></label>
          </div>
          <Lbl htmlFor="pl-name">Plan name</Lbl>
          <input id="pl-name" className="adm-in" value={v.planName} onChange={(e) => set({ planName: e.target.value })} maxLength={30} />
          <Lbl htmlFor="pl-price">Price amount (₹)</Lbl>
          <input id="pl-price" className="adm-in" type="number" min="1" value={v.priceInr} onChange={(e) => set({ priceInr: e.target.value })} />
          <Hint>INR per month, including GST{gst && price ? ` · ${rupee(price / (1 + gst / 100))} before GST` : ""}</Hint>
          <Lbl htmlFor="pl-list">Struck-out price (₹)</Lbl>
          <input id="pl-list" className="adm-in" type="number" min="0" value={v.listPriceInr} onChange={(e) => set({ listPriceInr: e.target.value })} />
          <Hint>Shown crossed out next to the price. 0 hides it.</Hint>
          <Lbl htmlFor="pl-gst">GST %</Lbl>
          <input id="pl-gst" className="adm-in" type="number" min="0" max="28" value={v.gstPercent} onChange={(e) => set({ gstPercent: e.target.value })} />
          <Hint>GST already included in the price</Hint>
          <div className="adm-live"><span className="adm-chip blue">{rupee(price)} / month</span></div>
          <div className="adm-ready"><b>{v.proEnabled ? "Ready to go live" : "This plan is switched off"}</b><span>Going live will display {rupee(price)} / month on the Plans screen.</span></div>
          <ErrorNote error={err} />
          <div className="row">
            <button type="button" className="adm-btn" onClick={onClose} disabled={busy}>Cancel</button>
            {v.proEnabled && <button type="button" className="adm-btn" onClick={() => save(false)} disabled={busy}>Disable plan</button>}
            <button type="button" className="adm-btn primary" onClick={() => save(true)} disabled={busy}>{busy ? "Saving…" : "Go live"}</button>
          </div>
        </>
      )}
    </Modal>
  );
}

/* ---------------- Edit discount offer ---------------- */
export function OfferModal({ coupon, basePrice, onClose, onSaved }) {
  const editing = !!coupon;
  const [code, setCode] = useState(coupon?.code || "");
  const [percent, setPercent] = useState(coupon ? String(coupon.percent) : "");
  const [price, setPrice] = useState(coupon ? String(Math.round(basePrice * (100 - coupon.percent)) / 100) : "");
  const [message, setMessage] = useState(coupon?.message || "");
  const [until, setUntil] = useState(coupon?.validUntil ? new Date(coupon.validUntil).toISOString().slice(0, 10) : "");
  const [maxUses, setMaxUses] = useState(coupon?.maxUses ? String(coupon.maxUses) : "");
  const [show, setShow] = useState(coupon ? coupon.showOnPlans : true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  // the discount and the offer price are two ways to say the same thing: change one and the other follows
  const onPercent = (val) => { setPercent(val); const p = Number(val); setPrice(p >= 1 && p <= 90 ? String(Math.round(basePrice * (100 - p)) / 100) : ""); };
  const onPrice = (val) => { setPrice(val); const n = Number(val); setPercent(n > 0 && n < basePrice ? String(Math.round((1 - n / basePrice) * 100)) : ""); };

  const body = () => ({ code, percent: Number(percent), message, validUntil: until, maxUses: maxUses === "" ? 0 : Number(maxUses), showOnPlans: show });
  const save = async () => {
    setBusy(true); setErr("");
    try {
      if (editing) await api.patch(`/admin/coupons/${coupon.id}`, body()); else await api.post("/admin/coupons", body());
      onSaved(`Offer ${editing ? "saved" : "created"}.`);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const toggle = async () => {
    setBusy(true); setErr("");
    try { await api.patch(`/admin/coupons/${coupon.id}`, { active: !coupon.active }); onSaved(coupon.active ? "Offer switched off." : "Offer is live again."); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!window.confirm(`Delete the code ${coupon.code}? Learners who already used it keep their price.`)) return;
    setBusy(true); setErr("");
    try { await api.delete(`/admin/coupons/${coupon.id}`); onSaved("Offer deleted."); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const head = <Head title={editing ? "Edit discount offer" : "New discount offer"} sub="Set the discount, price and message for the offer section." onClose={onClose} />;
  const pc = Number(percent);

  return (
    <Modal title="Discount offer" head={head} wide onClose={() => !busy && onClose()}>
      <div className="adm-offerhead"><b>Pro · Monthly</b>{editing && (coupon.live ? <span className="adm-chip green dot">Live</span> : <span className="adm-chip gray dot">{coupon.active ? "Ended" : "Off"}</span>)}</div>
      <div className="adm-row2" style={{ marginTop: 0 }}>
        <div><Lbl htmlFor="of-code">Offer code</Lbl><input id="of-code" className="adm-in" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} disabled={editing} maxLength={20} placeholder="DIWALI40" /></div>
        <div><Lbl htmlFor="of-pct">Discount (%)</Lbl><input id="of-pct" className="adm-in" type="number" min="1" max="90" value={percent} onChange={(e) => onPercent(e.target.value)} placeholder="40" /></div>
      </div>
      <Lbl htmlFor="of-price">Offer price (₹ / month)</Lbl>
      <input id="of-price" className="adm-in" type="number" min="1" value={price} onChange={(e) => onPrice(e.target.value)} placeholder="Enter monthly offer price" />
      <Hint>INR, incl. GST · the final price after the discount, charged every month while subscribed. Normal price {rupee(basePrice)}.</Hint>
      <div className="adm-row2" style={{ marginTop: 0 }}>
        <div><Lbl htmlFor="of-until">Valid until (optional)</Lbl><input id="of-until" className="adm-in" type="date" value={until} onChange={(e) => setUntil(e.target.value)} /></div>
        <div><Lbl htmlFor="of-max">Maximum uses (optional)</Lbl><input id="of-max" className="adm-in" type="number" min="0" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} placeholder="No limit" /></div>
      </div>
      <Lbl htmlFor="of-msg">Message</Lbl>
      <textarea id="of-msg" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={300} placeholder="40% off the monthly price" />
      <div className="adm-count">{message.length} / 300</div>
      <Hint>Shown in the offer section in the app.</Hint>
      <label className="adm-check"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show this offer on the Plans screen (otherwise learners need to know the code)</label>

      <div className="adm-mlabel">Offer section preview</div>
      <div className="adm-preview">
        <span className="adm-mic small" aria-hidden><Icon.gift size={16} /></span>
        <div>
          <b>{code || "CODE"}{pc ? ` · ${pc}% off monthly` : ""}</b>
          <span>{message || "Your message appears here"}</span>
          <small>{price ? `Offer price ${rupee(price)} / month` : "Offer price not entered"}</small>
        </div>
      </div>
      {editing && <div className="adm-hint" style={{ marginTop: 8 }}>Used {coupon.used}{coupon.maxUses ? ` of ${coupon.maxUses}` : ""} times.</div>}

      <ErrorNote error={err} />
      <div className="row">
        {editing && <button type="button" className="adm-btn" style={{ marginRight: "auto" }} onClick={remove} disabled={busy}><Icon.trash size={16} />Delete</button>}
        <button type="button" className="adm-btn" onClick={onClose} disabled={busy}>Cancel</button>
        {editing && <button type="button" className="adm-btn" onClick={toggle} disabled={busy}>{coupon.active ? "Disable offer" : "Enable offer"}</button>}
        <button type="button" className="adm-btn primary" onClick={save} disabled={busy || !code || !percent}>{busy ? "Saving…" : "Save offer"}</button>
      </div>
    </Modal>
  );
}
