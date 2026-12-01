import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../../api";
import { Icon } from "../../components/icons.jsx";
import { useGet } from "../../hooks";
import { useAdmin } from "../../components/admin/AdminCtx.jsx";
import { ErrorNote, Loading, Tabs } from "../../components/admin/parts.jsx";
import GeneralTab from "../../components/admin/settings/GeneralTab.jsx";
import SecurityTab from "../../components/admin/settings/SecurityTab.jsx";
import LimitsTab from "../../components/admin/settings/LimitsTab.jsx";
import PrivacyTab from "../../components/admin/settings/PrivacyTab.jsx";
import IntegrationsTab from "../../components/admin/settings/IntegrationsTab.jsx";
import BrandingTab from "../../components/admin/settings/BrandingTab.jsx";

const TABS = [["general", "General"], ["security", "Security"], ["integrations", "Integrations"], ["branding", "Branding"], ["privacy", "Data & privacy"], ["limits", "Plan & limits"]];
const copy = (d) => ({ general: { ...d.general }, security: { ...d.security, methods: { ...d.security.methods } }, privacy: { ...d.privacy } });

// A.19: Platform-wide configuration. General, Security and Data & privacy are edited together and saved with "Save changes".
export default function Settings() {
  const { can } = useAdmin();
  const [sp, setSp] = useSearchParams();
  const tab = TABS.some(([k]) => k === sp.get("tab")) ? sp.get("tab") : "general";
  const { data, loading, error, reload } = useGet("/admin/settings/config");
  const brand = useGet("/admin/branding");
  const [publishing, setPublishing] = useState(false);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  useEffect(() => { document.title = "Settings · Admin"; }, []);
  useEffect(() => { if (data) setDraft(copy(data)); }, [data]);
  useEffect(() => { window.addEventListener("settings-saved", reload); return () => window.removeEventListener("settings-saved", reload); }, [reload]);
  const base = useMemo(() => (data ? copy(data) : null), [data]);
  const changed = draft && base ? ["general", "security", "privacy"].filter((k) => JSON.stringify(draft[k]) !== JSON.stringify(base[k])) : [];
  const edit = !!data?.canEdit;
  const setTab = (t) => { const n = new URLSearchParams(sp); if (t === "general") n.delete("tab"); else n.set("tab", t); setSp(n, { replace: true }); setOk(""); setErr(""); };
  const setSection = (k, patch) => { setOk(""); setDraft((d) => ({ ...d, [k]: { ...d[k], ...patch } })); };
  const save = async () => {
    setBusy(true); setErr(""); setOk("");
    try { await api.patch("/admin/settings/config", Object.fromEntries(changed.map((k) => [k, draft[k]]))); setOk("Saved. The changes are live now."); reload(); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const saves = ["general", "security", "privacy"].includes(tab);

  return (
    <div className="adm-page">
      <div className="adm-head">
        <div><h1>Settings</h1><p>Platform-wide configuration. Only the Super Admin can change Security and Danger-zone settings.</p></div>
        <div className="adm-pill">
          {can("audit") && <Link className="adm-btn" to="/admin/audit?q=settings"><Icon.clock size={16} />View change history</Link>}
          {tab === "branding" && edit && brand.data && <button type="button" className="adm-btn primary" onClick={() => setPublishing(true)} disabled={!brand.data.changes.length}><Icon.check size={16} />Publish branding</button>}
          {saves && edit && <button type="button" className="adm-btn primary" onClick={save} disabled={busy || !changed.length}><Icon.check size={16} />{busy ? "Saving…" : "Save changes"}</button>}
        </div>
      </div>
      <Tabs value={tab} onChange={setTab} tabs={TABS.map(([key, label]) => ({ key, label }))} />
      <div className="st-body">
        <ErrorNote error={error || err} />
        {ok && <div className="adm-note ok" role="status" onClick={() => setOk("")}>{ok}</div>}
        {!edit && data && <div className="adm-note" style={{ marginBottom: 16 }}>Your role can view these settings but not change them.</div>}
        {loading && !data ? <Loading /> : data && draft && (
          <>
            {tab === "general" && <GeneralTab data={data} draft={draft} setSection={setSection} edit={edit} isSuper={data.isSuper} integrations={data.integrations} goTab={setTab} />}
            {tab === "security" && <SecurityTab data={data} draft={draft} setSection={setSection} edit={edit} isSuper={data.isSuper} />}
            {tab === "integrations" && <IntegrationsTab data={data} edit={edit} reload={reload} />}
            {tab === "privacy" && <PrivacyTab draft={draft} setSection={setSection} edit={edit} isSuper={data.isSuper} />}
            {tab === "limits" && <LimitsTab />}
            {tab === "branding" && (brand.data ? <BrandingTab brand={brand.data} reload={brand.reload} edit={edit} publishing={publishing} setPublishing={setPublishing} /> : brand.error ? <ErrorNote error={brand.error} /> : <Loading />)}
          </>
        )}
      </div>
    </div>
  );
}
