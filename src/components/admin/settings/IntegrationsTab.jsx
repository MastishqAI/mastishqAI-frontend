import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../../../api";
import { Icon } from "../../icons.jsx";
import { useGet } from "../../../hooks";
import { ErrorNote, Loading, Modal, dateOf } from "../parts.jsx";

const ABBR = { razorpay: "Rz", sendgrid: "SG", firebase: "FCM", whatsapp: "WA", msg91: "M91", ga4: "GA4", zoom: "Zm", gdrive: "GD", slack: "SI" };
const ENVV = { razorpay: "RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET", sendgrid: "SENDGRID_API_KEY", firebase: "FIREBASE_PROJECT_ID", whatsapp: "WHATSAPP_TOKEN", msg91: "MSG91_AUTH_KEY", ga4: "GA4_MEASUREMENT_ID", zoom: "ZOOM_ACCOUNT_ID", gdrive: "GDRIVE_CLIENT_ID", slack: "SLACK_WEBHOOK_URL" };
const TONE = { connected: ["green", "Connected"], attention: ["orange", "Needs attention"], not_connected: ["gray", "Not connected"] };

function Logo({ k, big }) { return <span className={`st-logo ${k} ${big ? "big" : ""}`}>{ABBR[k]}</span>; }

// Razorpay "Manage": numbers come from our own payment records; the keys live in the server's environment
function ManageRazorpay({ item, onClose }) {
  const { data, error } = useGet("/admin/settings/integrations/razorpay");
  const head = <div className="adm-mhead plain"><Logo k="razorpay" big /><div><h3>Razorpay <span className="adm-chip green">Connected</span></h3><p>{item.about}</p></div><button type="button" className="adm-iconbtn" onClick={onClose} aria-label="Close"><Icon.x size={18} /></button></div>;
  return (
    <Modal title="Razorpay" head={head} wide onClose={onClose}>
      {error && <ErrorNote error={error} />}
      {data ? (
        <>
          <div className="st-mini">
            <div><small>Payments today</small><b>{data.paymentsToday}</b><span>₹{data.collectedTodayInr.toLocaleString("en-IN")} collected</span></div>
            <div><small>Success rate</small><b>{data.successRate == null ? "–" : `${data.successRate}%`}</b><span>Last 7 days</span></div>
            <div><small>Last payment</small><b>{data.lastPaymentAt ? dateOf(data.lastPaymentAt) : "–"}</b><span>Most recent paid order</span></div>
          </div>
          <div className="adm-row2"><div className="adm-field"><label>Key ID</label><input className="adm-in" value={data.keyId} readOnly disabled /></div><div className="adm-field"><label>Mode</label><input className="adm-in" value={data.mode} readOnly disabled /></div></div>
          <div className="adm-field" style={{ marginTop: 16 }}><label>Webhook URL</label><input className="adm-in" value={data.webhookUrl} readOnly disabled /><small>{data.webhookSecretSet ? "Signed with your webhook secret." : "The webhook secret is missing on the server, so payment confirmations are not verified."}</small></div>
          <div className="adm-note" style={{ marginTop: 16, cursor: "default" }}>Keys and secrets are kept in the server&apos;s <code>.env</code> file and are never shown here. To change or disconnect Razorpay, edit the keys there and restart the server.</div>
        </>
      ) : !error && <p>Loading…</p>}
      <div className="row"><Link className="adm-btn" to="/admin/subscriptions" onClick={onClose}>View payments</Link><button type="button" className="adm-btn primary" onClick={onClose}>Close</button></div>
    </Modal>
  );
}

// Google Analytics 4: the one integration that can be connected from this screen
function Ga4({ item, canEdit, onClose, onDone }) {
  const [id, setId] = useState(item.status === "connected" ? (item.detail.match(/G-[A-Z0-9]+/) || [""])[0] : "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const save = async (value) => { setBusy(true); setErr(""); try { await api.patch("/admin/settings/integrations/ga4", { measurementId: value }); onDone(value ? "Google Analytics 4 is connected. Learners' pages now send visits to it." : "Google Analytics 4 is disconnected."); } catch (e) { setErr(e.message); setBusy(false); } };
  const head = <div className="adm-mhead plain"><Logo k="ga4" big /><div><h3>{item.status === "connected" ? "Google Analytics 4" : "Connect Google Analytics 4"}</h3><p>Track sign-ups, purchases and quiz completions</p></div><button type="button" className="adm-iconbtn" onClick={onClose} aria-label="Close"><Icon.x size={18} /></button></div>;
  return (
    <Modal title="Google Analytics 4" head={head} onClose={() => !busy && onClose()}>
      <label className="adm-mlabel" htmlFor="ga-id">Measurement ID</label>
      <input id="ga-id" className="adm-in" value={id} onChange={(e) => setId(e.target.value)} placeholder="G-XXXXXXXXXX" maxLength={16} disabled={!canEdit} autoFocus />
      <p className="sub" style={{ marginTop: 8 }}>Find it in Google Analytics under Admin → Data streams → your web stream. The Mastishq pages start sending visits to it as soon as you save.</p>
      <ErrorNote error={err} />
      <div className="row">
        {item.status === "connected" && canEdit && <button type="button" className="adm-btn danger soft" style={{ marginRight: "auto" }} onClick={() => save("")} disabled={busy}>Disconnect</button>}
        <button type="button" className="adm-btn" onClick={onClose} disabled={busy}>Cancel</button>
        {canEdit && <button type="button" className="adm-btn primary" onClick={() => save(id)} disabled={busy || !id.trim()}>{busy ? "Saving…" : item.status === "connected" ? "Save" : "Connect"}</button>}
      </div>
    </Modal>
  );
}

// the others are switched on with keys on the server
function ServerKeys({ item, onClose }) {
  const head = <div className="adm-mhead plain"><Logo k={item.key} big /><div><h3>{item.status === "connected" ? item.name : `Connect ${item.name}`}</h3><p>{item.about}</p></div><button type="button" className="adm-iconbtn" onClick={onClose} aria-label="Close"><Icon.x size={18} /></button></div>;
  return (
    <Modal title={item.name} head={head} onClose={onClose}>
      {item.status === "connected" ? <p>{item.name} is connected. {item.detail}.</p> : <p>{item.name} is not connected on this server.</p>}
      <div className="adm-note" style={{ marginTop: 12, cursor: "default" }}>Keys are kept in the server&apos;s <code>.env</code> file and are never typed into this screen. Add <b>{ENVV[item.key]}</b> there and restart the server; {item.name} then shows as Connected.{["sendgrid", "firebase", "whatsapp", "msg91", "zoom", "gdrive", "slack"].includes(item.key) ? " The app does not send anything through it yet." : ""}</div>
      <div className="row"><a className="adm-btn" href={item.learn} target="_blank" rel="noopener noreferrer"><Icon.externalLink size={14} /> Learn more</a><button type="button" className="adm-btn primary" onClick={onClose}>Close</button></div>
    </Modal>
  );
}

export default function IntegrationsTab({ data, edit, reload }) {
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(null);
  const [note, setNote] = useState("");
  const list = data.integrations;
  const n = (s) => list.filter((i) => i.status === s).length;
  const rows = list.filter((i) => (filter === "all" || i.status === filter) && (!q.trim() || `${i.name} ${i.category} ${i.about}`.toLowerCase().includes(q.trim().toLowerCase())));
  const chips = [["all", `All (${list.length})`], ["connected", `Connected (${n("connected")})`], ["not_connected", `Not connected (${n("not_connected")})`], ["attention", `Needs attention (${n("attention")})`]];
  const close = () => setOpen(null);
  return (
    <>
      {note && <div className="adm-note ok" role="status" onClick={() => setNote("")} style={{ marginBottom: 16 }}>{note}</div>}
      <div className="st-bar">
        <div className="ai-chips">{chips.map(([k, t]) => <button type="button" key={k} className={filter === k ? "on" : ""} onClick={() => setFilter(k)}>{filter === k && <Icon.check size={14} />}{t}</button>)}</div>
        <label className="st-search"><Icon.search size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search integrations" aria-label="Search integrations" /></label>
      </div>
      {rows.length === 0 ? <div className="adm-card"><div className="adm-empty">No integrations match.</div></div> : (
        <div className="st-icards">
          {rows.map((i) => {
            const [tone, label] = TONE[i.status];
            return (
              <div key={i.key} className="adm-card st-icard">
                <div className="top"><Logo k={i.key} /><div><b>{i.name}</b><small>{i.category}</small></div><span className={`adm-chip ${tone}`}>{label}</span></div>
                <p>{i.about}</p>
                <div className="meta"><Icon.info size={14} />{i.detail}</div>
                <div className="act">
                  {i.status === "connected"
                    ? <><button type="button" className="adm-btn sm" onClick={() => setOpen(i)}><Icon.settings size={14} />Manage</button>{i.key === "razorpay" && <Link className="st-link" to="/admin/subscriptions">View logs</Link>}</>
                    : <><button type="button" className="adm-btn sm primary" onClick={() => setOpen(i)}><Icon.plus size={14} />Connect</button><a className="st-link" href={i.learn} target="_blank" rel="noopener noreferrer"><Icon.externalLink size={13} /> Learn more</a></>}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {open?.key === "razorpay" && <ManageRazorpay item={open} onClose={close} />}
      {open?.key === "ga4" && <Ga4 item={open} canEdit={edit} onClose={close} onDone={(m) => { close(); setNote(m); reload(); }} />}
      {open && !["razorpay", "ga4"].includes(open.key) && <ServerKeys item={open} onClose={close} />}
    </>
  );
}
