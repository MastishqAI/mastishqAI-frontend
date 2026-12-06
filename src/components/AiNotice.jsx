import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import { Icon } from "./icons.jsx";

const KEY = "ai-notify";
const read = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
const write = (on) => { try { on ? localStorage.setItem(KEY, "1") : localStorage.removeItem(KEY); } catch { /* private mode */ } };

// Is doubt chat paused by an admin right now? Checks every 30 seconds while the screen is open.
// "Notify me" is remembered on this device; when chat comes back while the page is open, `back` turns true.
export function useAiStatus() {
  const [st, setSt] = useState({ paused: false, checkedAt: null });
  const [back, setBack] = useState(false);
  const [notify, setNotifyState] = useState(read);
  const was = useRef(false);
  const check = useCallback(async () => {
    try {
      const r = await api.get("/ai/status");
      const paused = !!r.paused;
      if (was.current && !paused && read()) { setBack(true); write(false); setNotifyState(false); }
      was.current = paused;
      setSt({ paused, checkedAt: new Date() });
    } catch { /* keep what we knew */ }
  }, []);
  useEffect(() => {
    check();
    const t = setInterval(check, 30000);
    return () => clearInterval(t);
  }, [check]);
  return {
    ...st, back, notify,
    dismissBack: () => setBack(false),
    setNotify: (on) => { write(on); setNotifyState(on); },
    markPaused: () => { was.current = true; setSt({ paused: true, checkedAt: new Date() }); },
  };
}

const clock = (d) => (d ? d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase() : "");

// "Doubt chat is taking a short break": shown in place of the chat while an admin has paused it
export function AiResting({ status, compact = false }) {
  const nav = useNavigate();
  return (
    <div className={`ai-rest${compact ? " compact" : ""}`} role="status">
      <span className="ai-ic"><Icon.eyeOff size={compact ? 26 : 34} /></span>
      <span className="ai-chip">AI is resting</span>
      <h2>Doubt chat is taking a short break</h2>
      <p>Our team has paused AI doubt chat for now. Your past chats are saved, and you can pick up where you left off as soon as it is back.</p>
      <div className="ai-card">
        <div>
          <h6>Still available</h6>
          <ul className="g"><li>Practice questions and mock tests</li><li>Written solutions and notes</li><li>Your progress and weak-spot reports</li></ul>
        </div>
        <div>
          <h6>Paused for now</h6>
          <ul className="a"><li>In-question doubt chat</li><li>Ask AI</li></ul>
        </div>
      </div>
      <div className="ai-btns">
        <button type="button" className="ai-pri" onClick={() => nav("/practice")}>Practice questions</button>
        <button type="button" className="ai-sec" aria-pressed={status.notify} onClick={() => status.setNotify(!status.notify)}>
          {status.notify ? <><Icon.check size={15} /> We'll tell you here when it is back</> : "Notify me when it is back"}
        </button>
      </div>
      {status.checkedAt && <small>Last checked today, {clock(status.checkedAt)}</small>}
    </div>
  );
}

// "AI is not working right now": bottom sheet on phones, centred card on desktop. Shown when the AI request itself failed.
export function AiErrorSheet({ onRetry, onClose }) {
  const nav = useNavigate();
  useEffect(() => {
    const h = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return (
    <div className="ai-sheet-bg" onClick={onClose}>
      <div className="ai-sheet" role="alertdialog" aria-modal="true" aria-labelledby="ai-fail-t" onClick={(e) => e.stopPropagation()}>
        <span className="ai-grab" aria-hidden="true" />
        <span className="ai-ic red"><Icon.eyeOff size={26} /></span>
        <h3 id="ai-fail-t">AI is not working right now</h3>
        <p>Something went wrong on our side. Your question is kept in the box, so you can try again in a few minutes.</p>
        <button type="button" className="ai-pri" autoFocus onClick={onRetry}>Try again</button>
        <button type="button" className="ai-sec" onClick={() => { onClose(); nav("/practice"); }}>Back to practice</button>
      </div>
    </div>
  );
}

// the "chat is back" notice for people who asked to be told
export function AiBack({ onClose }) {
  return <div className="ai-back" role="status"><Icon.check size={16} /> Doubt chat is back. Ask away.<button type="button" aria-label="Dismiss" onClick={onClose}><Icon.x size={14} /></button></div>;
}
