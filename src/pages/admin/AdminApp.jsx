import { useEffect, useState } from "react";
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import "../../admin.css";
import "../../admin2.css";
import api from "../../api";
import { useAuth } from "../../auth.jsx";
import { Icon } from "../../components/icons.jsx";
import { Avatar, Logo, useBrand } from "../../components/ui.jsx";
import { nice } from "../../components/admin/parts.jsx";
import { AdminCtx, makeCan, useAdmin } from "../../components/admin/AdminCtx.jsx";
import Dashboard from "./Dashboard.jsx";
import Learners from "./Learners.jsx";
import LearnerDetail from "./LearnerDetail.jsx";
import Subscriptions from "./Subscriptions.jsx";
import Referrals from "./Referrals.jsx";
import AdminAI from "./AdminAI.jsx";
import PromptLibrary from "./PromptLibrary.jsx";
import FlaggedReview from "./FlaggedReview.jsx";
import Reports from "./Reports.jsx";
import ReportReview from "./ReportReview.jsx";
import Subjects from "./Subjects.jsx";
import Gamification from "./Gamification.jsx";
import Roles from "./Roles.jsx";
import RoleEditor from "./RoleEditor.jsx";
import Team from "./Team.jsx";
import AuditLog from "./AuditLog.jsx";
import Settings from "./Settings.jsx";

// [label, path, icon, permission module, super admin only?]
const NAV = [
  ["Overview", [["Dashboard", "/admin", "grid", "dashboard"]]],
  ["Learners", [["Learners", "/admin/learners", "users", "learners"], ["Subscriptions", "/admin/subscriptions", "gem", "subscriptions"], ["Referrals", "/admin/referrals", "gift", "referrals"]]],
  ["Content", [["Reported Question", "/admin/reports", "flag", "reports"], ["Subjects", "/admin/subjects", "lightbulb", "subjects"]]],
  ["AI & Trust", [["Mastishq AI", "/admin/ai", "sparkles", "ai_settings"]]],
  ["Engagement", [["Gamification", "/admin/gamification", "trophy", "gamification"]]],
  ["Administration", [["Roles & permissions", "/admin/roles", "lock", "roles", true], ["Admin team", "/admin/team", "user", "admin_team", true], ["Audit log", "/admin/audit", "fileText", "audit"], ["Settings", "/admin/settings", "settings", "settings"]]],
];
const ALL = NAV.flatMap(([, items]) => items);
const titleFor = (pathname) => {
  const hit = [...ALL].sort((a, b) => b[1].length - a[1].length).find(([, p]) => (p === "/admin" ? pathname === "/admin" : pathname.startsWith(p)));
  return hit ? hit[0] : "Admin";
};

// the Figma sidebar mark (blue square + open book); a logo published in Settings > Branding replaces it
function Brand() {
  const brand = useBrand();
  if (brand?.logo) return <Logo size={26} text={20} to="/admin" />;
  return <NavLink to="/admin" className="adm-brandlink" aria-label="Mastishq.ai dashboard"><span className="adm-mark" aria-hidden><Icon.bookOpen size={18} /></span><b className="adm-brand-name">Mastishq.ai</b></NavLink>;
}

function Sidebar({ user, onLogout, open, onClose }) {
  const { me, can } = useAdmin();
  return (
    <aside className={`adm-side${open ? " open" : ""}`} aria-label="Admin navigation">
      <div className="adm-brand"><Brand /><span className="tag">Admin</span><button type="button" className="adm-iconbtn adm-closenav" onClick={onClose} aria-label="Close menu"><Icon.x size={18} /></button></div>
      <nav className="adm-nav">
        {NAV.map(([group, items]) => {
          const shown = items.filter(([, , , mod, superOnly]) => (superOnly ? me.isSuper : can(mod)));
          if (!shown.length) return null;
          return (
            <div key={group} style={{ display: "contents" }}>
              <h6>{group}</h6>
              {shown.map(([label, path, icon]) => {
                const I = Icon[icon];
                const count = path === "/admin/reports" ? me.badges?.reports || 0 : 0;      // learner reports nobody has opened yet
                return <NavLink key={path} to={path} end={path === "/admin"} onClick={onClose} className={({ isActive }) => (isActive ? "on" : "")}><I size={20} />{label}{count > 0 && <span className="adm-count-badge" aria-label={`${count} new`}>{count > 99 ? "99+" : count}</span>}</NavLink>;
              })}
            </div>
          );
        })}
      </nav>
      <div className="adm-me">
        <Avatar user={user} />
        <div><b>{nice(user.name)}</b><small>{me.roleName}{me.isOwner ? " · Owner" : ""}</small></div>
        <button type="button" onClick={onLogout} aria-label="Sign out" title="Sign out"><Icon.logOut size={18} /></button>
      </div>
    </aside>
  );
}

const shortName = (n = "") => { const w = nice(n).trim().split(/\s+/); return w.length > 1 ? `${w[0]} ${w[w.length - 1][0]}.` : nice(n); };

// search learners, admins and questions from the top bar
function Search() {
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [res, setRes] = useState(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) { setRes(null); return undefined; }
    const h = setTimeout(() => api.get(`/admin/search?q=${encodeURIComponent(t)}`).then(setRes).catch(() => setRes(null)), 250);
    return () => clearTimeout(h);
  }, [q]);
  const go = (path) => { setOpen(false); setQ(""); setRes(null); nav(path); };
  const groups = res ? [["Learners", res.learners, (x) => `/admin/learners/${x.id}`], ["Admins", res.admins, () => "/admin/team"]].filter(([, list]) => list.length) : [];
  return (
    <form className="adm-search" role="search" onSubmit={(e) => { e.preventDefault(); go(`/admin/learners?q=${encodeURIComponent(q.trim())}`); }}>
      <Icon.search size={18} />
      <input value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} placeholder="Search learners, admins…" aria-label="Search learners and admins" />
      {open && q.trim().length >= 2 && (
        <div className="adm-sdrop" role="listbox">
          {groups.length === 0 ? <p className="adm-sempty">{res ? "No matches. Press Enter to search learners." : "Searching…"}</p> : groups.map(([name, list, to]) => (
            <div key={name}><h6>{name}</h6>{list.map((x) => <button type="button" key={x.id} role="option" onMouseDown={(e) => { e.preventDefault(); go(to(x)); }}><b>{nice(x.name)}</b>{x.sub ? <small>{x.sub}</small> : null}</button>)}</div>
          ))}
        </div>
      )}
    </form>
  );
}

function Topbar({ user, onMenu, menuOpen }) {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const { me, can } = useAdmin();
  return (
    <header className="adm-top">
      <button type="button" className="adm-iconbtn adm-burger" onClick={onMenu} aria-label="Open menu" aria-expanded={menuOpen}><Icon.menu size={22} /></button>
      <div className="adm-crumb">Admin console<i>›</i><b>{titleFor(pathname)}</b></div>
      {(can("learners") || me.isSuper) && <Search />}
      <span className="adm-status" style={can("learners") ? undefined : { marginLeft: "auto" }}>All systems normal</span>
      {can("reports") && <button type="button" className="adm-iconbtn adm-bell" aria-label="Reported questions" title="Reported questions" onClick={() => nav("/admin/reports")}><Icon.bell size={20} />{me.badges?.reports > 0 && <i className="dot" />}</button>}
      <a className="adm-iconbtn" href="/support" target="_blank" rel="noopener noreferrer" aria-label="Help" title="Help"><Icon.helpCircle size={20} /></a>
      <div className="adm-user"><Avatar user={user} /><div><b>{shortName(user.name)}</b><small>{me.roleName}</small></div></div>
    </header>
  );
}

export function NoAccess() {
  return (
    <div className="adm-page">
      <div className="adm-card"><div className="adm-empty"><b style={{ display: "block", color: "var(--gray-900)", fontSize: 18, marginBottom: 6 }}>You do not have access to this page</b>Your role does not include it. Ask the Super Admin if you need it.</div></div>
    </div>
  );
}

// shows the page only when the role allows it
function Guard({ module, action = "view", superOnly, children }) {
  const { me, can } = useAdmin();
  return (superOnly ? me.isSuper : can(module, action)) ? children : <NoAccess />;
}

// the first page this admin may open
function Home() {
  const { me, can } = useAdmin();
  if (can("dashboard")) return <Dashboard />;
  const first = ALL.find(([, , , mod, superOnly]) => (superOnly ? me.isSuper : can(mod)));
  return first ? <Navigate to={first[1]} replace /> : <NoAccess />;
}

export default function AdminApp() {
  const { user, loading, logout } = useAuth();
  const [me, setMe] = useState(null);
  const [err, setErr] = useState("");
  const isAdmin = user?.role === "admin";
  const { pathname } = useLocation();
  const [navOpen, setNavOpen] = useState(false);
  useEffect(() => { setNavOpen(false); }, [pathname]);
  useEffect(() => { document.title = `${titleFor(pathname)} · Admin`; }, [pathname]);
  useEffect(() => {
    if (!navOpen) return undefined;
    const k = (e) => e.key === "Escape" && setNavOpen(false);
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [navOpen]);

  useEffect(() => {
    if (!isAdmin) return;
    api.get("/admin/me").then(setMe).catch((e) => setErr(e.message));
  }, [isAdmin]);

  // Settings > Security: sign admins out after a period without any activity
  const [idle, setIdle] = useState(0);
  useEffect(() => { if (isAdmin) api.get("/admin/session-rules").then((r) => setIdle(r.idleMinutes || 0)).catch(() => {}); }, [isAdmin]);
  useEffect(() => {
    if (!isAdmin || !idle) return undefined;
    let last = Date.now();
    const touch = () => { last = Date.now(); };
    const evs = ["mousemove", "keydown", "click", "scroll", "touchstart"];
    evs.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    const t = setInterval(() => { if (Date.now() - last >= idle * 60000) { clearInterval(t); logout(); } }, 15000);
    return () => { evs.forEach((e) => window.removeEventListener(e, touch)); clearInterval(t); };
  }, [isAdmin, idle, logout]);

  if (loading) return <div className="auth-bg">Loading…</div>;
  if (!user) return <Navigate to="/admin/login" replace />;
  if (!isAdmin) return <div className="auth-bg"><div className="auth-card"><h1>No admin access</h1><p className="sub">This account is not an admin. Sign out and sign in with an admin account, or ask the Super Admin for an invite.</p><button className="btn block" type="button" onClick={async () => { await logout(); }}>Sign out</button></div></div>;
  if (err) return <div className="auth-bg"><div className="auth-card"><h1>Could not open the admin console</h1><p className="sub">{err}</p><button className="btn block" type="button" onClick={logout}>Sign out</button></div></div>;
  if (!me) return <div className="auth-bg">Loading…</div>;

  const ctx = { me, can: makeCan(me) };
  return (
    <AdminCtx.Provider value={ctx}>
      <div className="adm">
        <Sidebar user={user} onLogout={logout} open={navOpen} onClose={() => setNavOpen(false)} />
        {navOpen && <div className="adm-backdrop" onClick={() => setNavOpen(false)} aria-hidden="true" />}
        <div className="adm-main">
          <Topbar user={user} onMenu={() => setNavOpen(true)} menuOpen={navOpen} />
          <Routes>
            <Route index element={<Home />} />
            <Route path="learners" element={<Guard module="learners"><Learners /></Guard>} />
            <Route path="learners/:id" element={<Guard module="learners"><LearnerDetail /></Guard>} />
            <Route path="subscriptions" element={<Guard module="subscriptions"><Subscriptions /></Guard>} />
            <Route path="referrals" element={<Guard module="referrals"><Referrals /></Guard>} />
            <Route path="questions/*" element={<Navigate to="/admin/reports" replace />} />
            <Route path="reports" element={<Guard module="reports"><Reports /></Guard>} />
            <Route path="reports/:id" element={<Guard module="reports"><ReportReview /></Guard>} />
            <Route path="subjects" element={<Guard module="subjects"><Subjects /></Guard>} />
            <Route path="ai" element={<Guard module="ai_settings"><AdminAI /></Guard>} />
            <Route path="ai/prompts" element={<Guard module="ai_settings"><PromptLibrary /></Guard>} />
            <Route path="ai/flagged/:id" element={<Guard module="ai_settings"><FlaggedReview /></Guard>} />
            <Route path="gamification" element={<Guard module="gamification"><Gamification /></Guard>} />
            <Route path="roles" element={<Guard superOnly><Roles /></Guard>} />
            <Route path="roles/new" element={<Guard superOnly><RoleEditor /></Guard>} />
            <Route path="roles/:id" element={<Guard superOnly><RoleEditor /></Guard>} />
            <Route path="team" element={<Guard superOnly><Team /></Guard>} />
            <Route path="audit" element={<Guard module="audit"><AuditLog /></Guard>} />
            <Route path="settings" element={<Guard module="settings"><Settings /></Guard>} />
            <Route path="*" element={<NoAccess />} />
          </Routes>
        </div>
      </div>
    </AdminCtx.Provider>
  );
}
