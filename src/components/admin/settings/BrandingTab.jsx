import { useRef, useState } from "react";
import api from "../../../api";
import { Icon } from "../../icons.jsx";
import { LogoMark } from "../../ui.jsx";
import { ErrorNote, Modal, ago } from "../parts.jsx";
import { Card, Row, Soon } from "./bits.jsx";

const SLOT_TEXT = { logo: ["Primary logo", "Used in the app header, emails, invoices and certificates"], logoDark: ["Logo on dark", "Used on dark backgrounds"], favicon: ["Favicon & app icon", "Shown in the browser tab"] };
const kb = (n) => `${Math.max(1, Math.round(n / 1024))} KB`;
const ext = (a) => (a?.mime === "image/svg+xml" ? "SVG" : a?.mime === "image/png" ? "PNG" : a?.mime === "image/jpeg" ? "JPG" : a?.mime === "image/webp" ? "WEBP" : "ICO");

const readFile = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error("That file could not be read.")); r.readAsDataURL(file); });

// the default logo shown when nothing was uploaded
const Default = ({ dark }) => <span className={`br-default ${dark ? "dark" : ""}`}><LogoMark size={26} /><b>Mastishq.ai</b></span>;

// "Replace primary logo": choose a file, see it on light and dark, then use it
function UploadModal({ slot, limits, onClose, onDone }) {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const input = useRef(null);
  const [title, sub] = SLOT_TEXT[slot];
  const accept = limits.mime[slot].join(",");
  const pick = async (f) => {
    setErr("");
    if (!f) return;
    if (!limits.mime[slot].includes(f.type)) return setErr(`Use ${slot === "favicon" ? "an SVG, PNG or ICO" : "an SVG, PNG, JPG or WebP"} file.`);
    if (f.size > limits.maxKb * 1024) return setErr(`The file is too large. Keep it under ${limits.maxKb} KB.`);
    try { setFile({ name: f.name, mime: f.type, size: f.size, url: await readFile(f) }); } catch (e) { setErr(e.message); }
  };
  const go = async () => { setBusy(true); setErr(""); try { await api.post("/admin/branding/logo", { slot, name: file.name, mime: file.mime, data: file.url }); onDone(); } catch (e) { setErr(e.message); setBusy(false); } };
  const head = <div className="adm-mhead plain"><span className="adm-mic" aria-hidden><Icon.upload size={20} /></span><div><h3>Replace {title.toLowerCase()}</h3><p>{sub}</p></div><button type="button" className="adm-iconbtn" onClick={onClose} aria-label="Close"><Icon.x size={18} /></button></div>;
  return (
    <Modal title={title} head={head} wide onClose={() => !busy && onClose()}>
      <div className="br-drop" onClick={() => input.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files?.[0]); }} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && input.current?.click()}>
        <Icon.upload size={22} /><b>Drag and drop your {slot === "favicon" ? "icon" : "logo"}, or browse</b>
        <span>{slot === "favicon" ? "SVG, PNG or ICO" : "SVG, PNG, JPG or WebP"} · up to {limits.maxKb} KB</span>
        <input ref={input} type="file" accept={accept} hidden onChange={(e) => pick(e.target.files?.[0])} />
      </div>
      {file && (
        <>
          <div className="br-file"><span className="st-logo">{ext(file)}</span><div><b>{file.name}</b><small>{kb(file.size)} · ready to use</small></div><Icon.circleCheck size={20} /></div>
          <div className="adm-mlabel">Preview</div>
          <div className="br-prev"><div><span className="box"><img src={file.url} alt="" /></span><small>On light</small></div>{slot !== "favicon" && <div><span className="box dark"><img src={file.url} alt="" /></span><small>On dark</small></div>}</div>
        </>
      )}
      <ErrorNote error={err} />
      <div className="row"><button type="button" className="adm-btn" onClick={onClose} disabled={busy}>Cancel</button><button type="button" className="adm-btn primary" onClick={go} disabled={busy || !file}>{busy ? "Saving…" : slot === "favicon" ? "Use this icon" : "Use this logo"}</button></div>
    </Modal>
  );
}

function TextModal({ title, label, value, area, onClose, onSave }) {
  const [v, setV] = useState(value);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const go = async () => { setBusy(true); setErr(""); try { await onSave(v); } catch (e) { setErr(e.message); setBusy(false); } };
  return (
    <Modal title={title} onClose={() => !busy && onClose()}>
      <label className="adm-mlabel" htmlFor="br-t" style={{ marginTop: 0 }}>{label}</label>
      {area ? <textarea id="br-t" className="adm-in" style={{ height: 110 }} value={v} onChange={(e) => setV(e.target.value)} maxLength={300} autoFocus /> : <input id="br-t" className="adm-in" value={v} onChange={(e) => setV(e.target.value)} maxLength={80} autoFocus />}
      <ErrorNote error={err} />
      <div className="row"><button type="button" className="adm-btn" onClick={onClose} disabled={busy}>Cancel</button><button type="button" className="adm-btn primary" onClick={go} disabled={busy}>{busy ? "Saving…" : "Save"}</button></div>
    </Modal>
  );
}

// "Publish branding changes?"
export function PublishModal({ brand, onClose, onDone }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const d = brand.draft, p = brand.published;
  const lines = [
    ...["logo", "logoDark", "favicon"].filter((k) => brand.changes.includes(SLOT_TEXT[k][0])).map((k) => [SLOT_TEXT[k][0], d[k] ? `Replaced with ${d[k].name}` : "Back to the default", d[k] ? "Replaced" : "Removed"]),
    ...(brand.changes.includes("Sender name") ? [["Sender name", d.senderName || "Default", "Edited"]] : []),
    ...(brand.changes.includes("Email footer") ? [["Email footer", d.emailFooter ? "Updated text" : "Removed", "Edited"]] : []),
  ];
  const go = async () => { setBusy(true); setErr(""); try { await api.post("/admin/branding/publish"); onDone(); } catch (e) { setErr(e.message); setBusy(false); } };
  const head = <div className="adm-mhead plain"><span className="adm-mic" aria-hidden><Icon.sparkles size={20} /></span><div><h3>Publish branding changes?</h3></div><button type="button" className="adm-iconbtn" onClick={onClose} aria-label="Close"><Icon.x size={18} /></button></div>;
  return (
    <Modal title="Publish branding changes" head={head} onClose={() => !busy && onClose()}>
      <p>Learners see the new logo and favicon within about 5 minutes, the next time the app loads.</p>
      <div className="br-lines">{lines.map(([t, s, chip]) => <div key={t}><div><b>{t}</b><small>{s}</small></div><span className={`adm-chip ${chip === "Edited" ? "amber" : "blue"}`}>{chip}</span></div>)}</div>
      <ErrorNote error={err} />
      <div className="row"><button type="button" className="adm-btn" onClick={onClose} disabled={busy}>Keep editing</button><button type="button" className="adm-btn primary" onClick={go} disabled={busy}><Icon.send size={14} />{busy ? "Publishing…" : "Publish now"}</button></div>
    </Modal>
  );
}

export default function BrandingTab({ brand, reload, edit, publishing, setPublishing }) {
  const [up, setUp] = useState("");
  const [txt, setTxt] = useState("");
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const d = brand.draft;
  const n = brand.changes.length;
  const removeLogo = async (slot) => { setErr(""); try { await api.delete(`/admin/branding/logo/${slot}`); reload(); } catch (e) { setErr(e.message); } };
  const discard = async () => { setErr(""); try { await api.post("/admin/branding/discard"); reload(); } catch (e) { setErr(e.message); } };
  const saveText = (key) => async (v) => { await api.patch("/admin/branding", { [key]: v }); setTxt(""); reload(); };
  const tile = (slot) => {
    const a = d[slot], [title] = SLOT_TEXT[slot];
    return (
      <div className="br-tile" key={slot}>
        <div className={`box ${slot === "logoDark" ? "dark" : ""} ${slot === "favicon" ? "icon" : ""}`}>
          {a ? <img src={a.dataUrl} alt={title} /> : slot === "favicon" ? <span className="br-fav">M</span> : <Default dark={slot === "logoDark"} />}
        </div>
        <b>{title}</b>
        <small>{a ? `${ext(a)} · ${kb(a.size)} · edited ${ago(a.at)} ago` : "Default"}</small>
        {edit && <div className="act"><button type="button" className="adm-btn sm" onClick={() => setUp(slot)}><Icon.upload size={14} />Replace</button>{a && <button type="button" className="adm-iconbtn" onClick={() => removeLogo(slot)} aria-label={`Remove ${title}`}><Icon.trash size={16} /></button>}</div>}
      </div>
    );
  };
  return (
    <>
      {n > 0 && (
        <div className="adm-note br-banner" style={{ cursor: "default" }}>
          <Icon.info size={18} /><div><b>You have {n} unpublished change{n === 1 ? "" : "s"}</b><p>{brand.changes.join(", ")} {n === 1 ? "was" : "were"} edited by {brand.editedBy || "an admin"}{brand.editedAt ? ` ${ago(brand.editedAt)} ago` : ""}. Preview {n === 1 ? "it" : "them"} on the right, then publish.</p></div>
          {edit && <button type="button" className="adm-btn sm" onClick={discard}>Discard</button>}
        </div>
      )}
      <ErrorNote error={err} />
      {note && <div className="adm-note ok" role="status" onClick={() => setNote("")} style={{ marginBottom: 16 }}>{note}</div>}
      <div className="st-cols" style={{ marginTop: n ? 16 : 0 }}>
        <div className="st-col">
          <Card title="Logo & favicon" sub="Shown in the app, browser tab and sign-in page"><div className="br-tiles">{["logo", "logoDark", "favicon"].map(tile)}</div></Card>
        </div>
        <div className="st-col">
          <Card title="Live preview" sub="How learners will see your brand">
            <div className="br-mock">
              <div className="nav">{d.logo ? <img src={d.logo.dataUrl} alt="" /> : <Default />}<span className="av">AK</span></div>
              <div className="hero"><b>Welcome, Akash. Your journey starts today.</b><span>Take a 10-minute diagnostic</span></div>
            </div>
          </Card>
          <Card title="Email, domain & certificates">
            <Row title="Sender name" hint={d.senderName || "Not set"}>{edit && <button type="button" className="st-link" onClick={() => setTxt("senderName")}>Edit</button>}</Row>
            <Row title="Email footer" hint={d.emailFooter || "Not set"}>{brand.changes.includes("Email footer") && <span className="adm-chip amber">Edited</span>}{edit && <button type="button" className="st-link" onClick={() => setTxt("emailFooter")}>Edit</button>}</Row>
            <Row title="Certificate template" hint="Classic · certificates are not issued yet" soon><button type="button" className="adm-btn sm" disabled><Icon.eye size={14} />Preview</button></Row>
            <Row title="Custom domain" hint={window.location.host}><span className="adm-chip green">Live</span></Row>
            <p className="sub" style={{ marginTop: 8 }}>Emails are not sent from the app yet, so the sender name and footer are saved for when an email service is connected.</p>
          </Card>
        </div>
      </div>
      {up && <UploadModal slot={up} limits={brand.limits} onClose={() => setUp("")} onDone={() => { setUp(""); reload(); }} />}
      {txt === "senderName" && <TextModal title="Sender name" label="Name emails come from" value={d.senderName} onClose={() => setTxt("")} onSave={saveText("senderName")} />}
      {txt === "emailFooter" && <TextModal title="Email footer" label="Text at the bottom of every email" value={d.emailFooter} area onClose={() => setTxt("")} onSave={saveText("emailFooter")} />}
      {publishing && <PublishModal brand={brand} onClose={() => setPublishing(false)} onDone={() => { setPublishing(false); setNote("Published. Learners see the new branding within about 5 minutes."); reload(); }} />}
    </>
  );
}
