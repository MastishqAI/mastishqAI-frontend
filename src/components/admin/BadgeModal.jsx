import { useRef, useState } from "react";
import { Icon } from "../icons.jsx";
import { ErrorNote, Modal } from "./parts.jsx";

const MAX_BYTES = 2 * 1024 * 1024;
const kb = (n) => `${Math.max(1, Math.round(n / 1024))} KB`;

// PNG / JPG are shrunk to 256 x 256 in the browser (so they stay small); an SVG is kept as it is
function readIcon(file) {
  return new Promise((resolve, reject) => {
    if (!/^image\/(png|jpeg|svg\+xml)$/.test(file.type)) return reject(new Error("Use a PNG, JPG or SVG image."));
    if (file.size > MAX_BYTES) return reject(new Error("That image is larger than 2 MB."));
    const fr = new FileReader();
    fr.onerror = () => reject(new Error("We could not read that file."));
    fr.onload = () => {
      const url = String(fr.result);
      if (file.type === "image/svg+xml") return url.length > 380 * 1024 ? reject(new Error("That SVG is too detailed. Use one under 280 KB.")) : resolve(url);
      const img = new Image();
      img.onerror = () => reject(new Error("That image could not be opened."));
      img.onload = () => {
        const c = document.createElement("canvas"); c.width = c.height = 256;
        const ctx = c.getContext("2d"), s = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 256, 256);      // centre square, like the 256 x 256 the design asks for
        resolve(c.toDataURL("image/png"));
      };
      img.src = url;
    };
    fr.readAsDataURL(file);
  });
}

// "Add new badge" / "Edit badge" (Figma A.13). badge = null to add.
export default function BadgeModal({ badge, onClose, onSave, onDelete }) {
  const editing = !!badge;
  const [icon, setIcon] = useState(badge?.icon || "");
  const [file, setFile] = useState(badge ? { name: `${badge.name.toLowerCase().replace(/\s+/g, "-")}-badge.png`, size: Math.round(((badge.icon || "").length * 3) / 4) } : null);
  const [after, setAfter] = useState(badge ? String(badge.afterLevel) : "");
  const [name, setName] = useState(badge?.name || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [drag, setDrag] = useState(false);
  const pick = useRef(null);

  const take = async (f) => {
    if (!f) return;
    setErr("");
    try { const url = await readIcon(f); setIcon(url); setFile({ name: f.name, size: f.size }); } catch (e) { setErr(e.message); }
  };
  const ready = icon && after && name.trim().length >= 2;
  const run = async (fn) => { setBusy(true); setErr(""); try { await fn(); } catch (e) { setErr(e.message); setBusy(false); } };

  const head = (
    <div className="adm-mhead plain">
      <div><h3>{editing ? "Edit badge" : "Add new badge"}</h3><p>{editing ? "Update the icon, level requirement and badge name." : "Celebrate progress with a badge learners can unlock."}</p></div>
      <button type="button" className="adm-iconbtn" onClick={() => !busy && onClose()} aria-label="Close"><Icon.x size={18} /></button>
    </div>
  );

  return (
    <Modal title={editing ? "Edit badge" : "Add new badge"} head={head} wide onClose={() => !busy && onClose()}>
      <div className="adm-mlabel">Badge icon</div>
      {icon ? (
        <div className="gm-uploaded">
          <img src={icon} alt="" width="64" height="64" />
          <div><b>{file?.name}</b><small>{kb(file?.size || 0)} · Upload complete</small>
            <div className="gm-ibtns"><button type="button" className="adm-btn sm" onClick={() => pick.current?.click()}>Change picture</button><button type="button" className="adm-iconbtn" aria-label="Remove picture" onClick={() => { setIcon(""); setFile(null); }}><Icon.trash size={16} /></button></div>
          </div>
        </div>
      ) : (
        <div className={`gm-drop${drag ? " on" : ""}`} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); take(e.dataTransfer.files?.[0]); }}>
          <Icon.upload size={22} />
          <p>Drag and drop your badge icon here</p>
          <button type="button" className="adm-btn sm" onClick={() => pick.current?.click()}>Add picture</button>
          <small>PNG, JPG or SVG · Max. 2 MB · 256 × 256 px</small>
        </div>
      )}
      <input ref={pick} type="file" accept="image/png,image/jpeg,image/svg+xml" hidden onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }} />

      <label className="adm-mlabel" htmlFor="bd-after">Award badge after</label>
      <select id="bd-after" className="adm-sel full" value={after} onChange={(e) => setAfter(e.target.value)}>
        <option value="">Select number of levels</option>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} {n === 1 ? "level" : "levels"}</option>)}
      </select>
      <div className="adm-hint">Learners earn this badge after completing these levels.</div>

      <label className="adm-mlabel" htmlFor="bd-name">Badge name</label>
      <input id="bd-name" className="adm-in" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder="e.g. Skilled" />
      <div className="adm-hint">Choose a short, memorable name. Max. 30 characters.</div>

      <ErrorNote error={err} />
      <div className="row">
        {editing && <button type="button" className="adm-btn danger" style={{ marginRight: "auto" }} onClick={() => run(() => onDelete(badge))} disabled={busy}>Delete badge</button>}
        <button type="button" className="adm-btn" onClick={onClose} disabled={busy}>Cancel</button>
        <button type="button" className="adm-btn primary" disabled={!ready || busy} onClick={() => run(() => onSave({ ...(badge || {}), icon, afterLevel: Number(after), name: name.trim() }))}>{busy ? "Saving…" : editing ? "Save changes" : "Add badge"}</button>
      </div>
    </Modal>
  );
}
