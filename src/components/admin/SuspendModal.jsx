import { useState } from "react";
import { Icon } from "../icons.jsx";
import { ErrorNote, Modal } from "./parts.jsx";

export const SUSPEND_REASONS = [
  ["abuse", "Abusive or inappropriate chat"],
  ["spam", "Spam or fake account"],
  ["cheating", "Cheating or sharing answers"],
  ["fraud", "Payment fraud or chargeback"],
  ["other", "Other"],
];
const DURATIONS = [["24h", "24 hours"], ["7d", "7 days"], ["30d", "30 days"], ["forever", "Indefinite"]];

// "Suspend learner" dialog (Figma M.3): reason, how long, notes. `who` is one name or a number of learners.
export default function SuspendModal({ who, onClose, onSubmit, busy, err }) {
  const [category, setCategory] = useState("");
  const [duration, setDuration] = useState("7d");
  const [note, setNote] = useState("");
  const many = typeof who === "number";
  const noun = many ? `${who} ${who === 1 ? "learner" : "learners"}` : who;
  const needNote = category === "other";
  const ready = category && (!needNote || note.trim());
  const label = duration === "forever" ? (many ? "Suspend learners" : "Suspend learner") : `Suspend for ${DURATIONS.find((d) => d[0] === duration)[1]}`;

  const head = (
    <div className="adm-mhead">
      <span className="adm-mic" aria-hidden><Icon.lock size={20} /></span>
      <div>
        <h3>Suspend {noun}?</h3>
        <p>{many ? "They'll be" : "They'll be"} signed out on every device and can&apos;t sign in until the suspension ends or you reinstate them. The reason is saved in the audit log.</p>
      </div>
      <button type="button" className="adm-iconbtn" onClick={() => !busy && onClose()} aria-label="Close"><Icon.x size={18} /></button>
    </div>
  );

  return (
    <Modal title={`Suspend ${noun}?`} head={head} wide onClose={() => !busy && onClose()}>
      <label className="adm-mlabel" htmlFor="sus-reason">Reason</label>
      <select id="sus-reason" className="adm-sel full" value={category} onChange={(e) => setCategory(e.target.value)}>
        <option value="">Choose a reason…</option>
        {SUSPEND_REASONS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
      </select>

      <div className="adm-mlabel" id="sus-dur">Duration</div>
      <div className="adm-chips" role="radiogroup" aria-labelledby="sus-dur">
        {DURATIONS.map(([k, t]) => <button type="button" key={k} role="radio" aria-checked={duration === k} className={duration === k ? "on" : ""} onClick={() => setDuration(k)}>{t}</button>)}
      </div>

      <label className="adm-mlabel" htmlFor="sus-note">Notes {needNote ? "(required)" : "(optional)"}</label>
      <textarea id="sus-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="What happened? Only admins can see this." />
      <div className="char-count" style={{ textAlign: "right", fontSize: 12, color: "var(--gray-500)" }}>{note.length}/300</div>

      <ErrorNote error={err} />
      <div className="row">
        <button type="button" className="adm-btn" onClick={onClose} disabled={busy}>Cancel</button>
        <button type="button" className="adm-btn danger" disabled={busy || !ready} onClick={() => onSubmit({ category, duration, note: note.trim() })}>{busy ? "Suspending…" : label}</button>
      </div>
    </Modal>
  );
}
