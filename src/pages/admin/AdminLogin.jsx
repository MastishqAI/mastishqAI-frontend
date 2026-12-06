import { useEffect, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import "../../admin.css";
import "../../admin2.css";
import api from "../../api";
import { useAuth } from "../../auth.jsx";
import { Logo } from "../../components/ui.jsx";
import { GoogleButton } from "../Auth.jsx";

// Admin sign-in: Google only. An invite link (?invite=TOKEN) gives the invited person their role after signing in.
export default function AdminLogin() {
  const { user, google, refresh, logout } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const token = sp.get("invite") || "";
  const [invite, setInvite] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { document.title = "Sign in · Admin"; }, []);
  useEffect(() => {
    if (!token) return;
    api.get(`/admin-invite/${encodeURIComponent(token)}`).then(setInvite).catch((e) => setErr(e.message));
  }, [token]);

  if (user?.role === "admin" && !busy) return <Navigate to="/admin" replace />;

  const signIn = async (credential) => {
    setErr(""); setBusy(true);
    try {
      const u = await google(credential);
      if (token && u.role !== "admin") {
        await api.post(`/admin-invite/${encodeURIComponent(token)}/accept`, {});
        await refresh();
        nav("/admin", { replace: true });
      } else if (u.role === "admin") {
        nav("/admin", { replace: true });
      } else {
        await logout();
        setErr("This Google account does not have admin access. Ask the Super Admin for an invite link.");
      }
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="auth-bg">
      <div className="auth-card adm-login">
        <Logo stack size={36} text={30} />
        <span className="adm-chip blue" style={{ margin: "12px auto 0", display: "flex", width: "fit-content" }}>Admin console</span>
        <h1>Sign in to continue</h1>
        <p className="sub">{invite ? <>You have been invited as <b>{invite.role}</b> ({invite.email}). Sign in with that Google account to accept.</> : "Use the Google account that has admin access."}</p>
        {err && <div className="error" role="alert">{err}</div>}
        <GoogleButton onToken={signIn} onError={setErr} />
        <p className="terms2">Admin access is recorded in the audit log.</p>
      </div>
    </div>
  );
}
