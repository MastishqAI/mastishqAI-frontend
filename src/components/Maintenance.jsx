import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

// Shown over the learner app while an admin has maintenance mode on. api.js fires "mastishq:maintenance" when the server answers 503 with maintenance: true.
export default function Maintenance() {
  const [msg, setMsg] = useState(null);
  const { pathname } = useLocation();
  useEffect(() => {
    const on = (e) => setMsg(e.detail || "");
    window.addEventListener("mastishq:maintenance", on);
    return () => window.removeEventListener("mastishq:maintenance", on);
  }, []);
  if (msg === null || pathname.startsWith("/admin")) return null;
  return (
    <div className="maint" role="alertdialog" aria-labelledby="maint-t">
      <div className="maint-box">
        <img src="/favicon.svg" alt="" width="56" height="56" />
        <h1 id="maint-t">We&apos;ll be right back</h1>
        <p>{msg || "Mastishq is being updated and will be available again shortly."}</p>
        <button type="button" className="btn" onClick={() => location.reload()}>Try again</button>
      </div>
    </div>
  );
}
