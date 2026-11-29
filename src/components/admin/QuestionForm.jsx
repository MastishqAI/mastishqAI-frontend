import { useState } from "react";
import { ErrorNote } from "./parts.jsx";
import { Field } from "./more.jsx";

const EMPTY = { text: "", options: ["", "", "", ""], correctIndex: -1, explanation: "", subject: "", topic: "", difficulty: "medium", language: "en" };

// one form for adding and editing a bank question. onSubmit(values) must return a promise.
export default function QuestionForm({ initial, subjects = [], onSubmit, onCancel, submitText = "Save question", disabled }) {
  const [v, setV] = useState({ ...EMPTY, ...initial, options: [...(initial?.options || EMPTY.options)] });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (patch) => setV((x) => ({ ...x, ...patch }));
  const setOpt = (i, t) => set({ options: v.options.map((o, k) => (k === i ? t : o)) });

  const submit = async (e) => {
    e.preventDefault(); setErr("");
    if (v.correctIndex < 0) return setErr("Mark which option is the correct answer.");
    setBusy(true);
    try { await onSubmit(v); } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit}>
      <Field label="Question text"><textarea className="adm-in" value={v.text} onChange={(e) => set({ text: e.target.value })} disabled={disabled} maxLength={600} placeholder="Write the question…" required /></Field>
      <div className="adm-field"><span className="adm-lbl">Options · pick the correct one</span>
        <div className="adm-opts">
          {v.options.map((o, i) => (
            <div key={i} className={`adm-opt ${v.correctIndex === i ? "ok" : ""}`}>
              <span className="ltr">{"ABCD"[i]}</span>
              <input type="text" value={o} onChange={(e) => setOpt(i, e.target.value)} disabled={disabled} maxLength={200} placeholder={`Option ${"ABCD"[i]}`} aria-label={`Option ${"ABCD"[i]}`} required />
              <label><input type="radio" name="correct" checked={v.correctIndex === i} onChange={() => set({ correctIndex: i })} disabled={disabled} />Correct</label>
            </div>
          ))}
        </div>
      </div>
      <Field label="Explanation (shown after the answer)"><textarea className="adm-in" value={v.explanation} onChange={(e) => set({ explanation: e.target.value })} disabled={disabled} maxLength={1000} /></Field>
      <div className="adm-row2" style={{ marginTop: 16 }}>
        <Field label="Subject"><input className="adm-in" list="adm-subjects" value={v.subject} onChange={(e) => set({ subject: e.target.value })} disabled={disabled} maxLength={40} required /><datalist id="adm-subjects">{subjects.map((s) => <option key={s} value={s} />)}</datalist></Field>
        <Field label="Topic (optional)"><input className="adm-in" value={v.topic} onChange={(e) => set({ topic: e.target.value })} disabled={disabled} maxLength={60} /></Field>
      </div>
      <div className="adm-row2">
        <Field label="Difficulty"><select className="adm-sel" style={{ width: "100%" }} value={v.difficulty} onChange={(e) => set({ difficulty: e.target.value })} disabled={disabled}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></Field>
        <Field label="Language"><select className="adm-sel" style={{ width: "100%" }} value={v.language} onChange={(e) => set({ language: e.target.value })} disabled={disabled}><option value="en">English</option><option value="hi">Hindi</option></select></Field>
      </div>
      <div style={{ marginTop: 16 }}><ErrorNote error={err} /></div>
      {!disabled && (
        <div className="adm-actions-end">
          {onCancel && <button type="button" className="adm-btn" onClick={onCancel} disabled={busy}>Cancel</button>}
          <button type="submit" className="adm-btn primary" disabled={busy}>{busy ? "Saving…" : submitText}</button>
        </div>
      )}
    </form>
  );
}
