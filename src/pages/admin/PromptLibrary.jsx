import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api";
import { Icon } from "../../components/icons.jsx";
import { useGet } from "../../hooks";
import { ErrorNote, Loading, Modal, ago } from "../../components/admin/parts.jsx";

const ST = { live: ["green", "Live"], draft: ["amber", "Draft"], retired: ["gray", "Retired"] };
const ini = (n = "") => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "P";

// New / Edit prompt: write the instructions, save a draft, publish, retire, restore an older version
function PromptModal({ id, features, onClose, onSaved }) {
  const one = useGet(id ? `/admin/ai/prompts/${id}` : "/admin/ai/prompts");
  const p = id ? one.data?.prompt : null;
  const [name, setName] = useState("");
  const [feature, setFeature] = useState("ask_why");
  const [description, setDescription] = useState("");
  const [text, setText] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  if (id && p && !loaded) { setName(p.name); setFeature(p.feature); setDescription(p.description); setText(p.draftText || p.liveText); setLoaded(true); }
  const edit = !id || one.data?.canEdit;
  const run = async (what, fn, done) => { setBusy(what); setErr(""); try { await fn(); onSaved(done); } catch (e) { setErr(e.message); setBusy(""); } };
  const patch = (action, extra = {}) => api.patch(`/admin/ai/prompts/${id}`, { action, name, description, text, ...extra });
  const head = <div className="adm-mhead plain"><div><h3>{id ? "Edit prompt" : "New prompt"}</h3><p>Instructions added to the AI&apos;s built-in prompt for one feature. Only the live version is used.</p></div><button type="button" className="adm-iconbtn" onClick={onClose} aria-label="Close"><Icon.x size={18} /></button></div>;
  return (
    <Modal title="Prompt" head={head} wide onClose={() => !busy && onClose()}>
      {id && !p ? <p>{one.error || "Loading…"}</p> : (
        <>
          <label className="adm-mlabel" htmlFor="pr-name">Name</label>
          <input id="pr-name" className="adm-in" value={name} onChange={(e) => setName(e.target.value)} disabled={!edit} maxLength={60} placeholder="For example: Hindi reply style" />
          <div className="adm-row2">
            <div><label className="adm-mlabel" htmlFor="pr-feat" style={{ marginTop: 0 }}>Feature</label>
              <select id="pr-feat" className="adm-sel full" value={feature} onChange={(e) => setFeature(e.target.value)} disabled={!edit || !!id}>{Object.entries(features).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
            <div><label className="adm-mlabel" htmlFor="pr-desc" style={{ marginTop: 0 }}>Short description</label>
              <input id="pr-desc" className="adm-in" value={description} onChange={(e) => setDescription(e.target.value)} disabled={!edit} maxLength={140} placeholder="What it does" /></div>
          </div>
          <label className="adm-mlabel" htmlFor="pr-text">Instructions</label>
          <textarea id="pr-text" className="adm-in" style={{ height: 150 }} value={text} onChange={(e) => setText(e.target.value)} disabled={!edit} maxLength={4000} placeholder="For example: Keep Hindi answers simple and avoid heavy Sanskrit-based words." />
          <div className="adm-count">{text.length} / 4000</div>
          {p && p.versions.length > 0 && (
            <>
              <div className="adm-mlabel">Version history</div>
              <div className="ai-versions">{p.versions.map((v) => (
                <div key={v.n}><b>v{v.n}</b><span className={`adm-chip ${v.status === "live" ? "green" : v.status === "draft" ? "amber" : "gray"}`}>{v.status === "old" ? "Older" : v.status[0].toUpperCase() + v.status.slice(1)}</span><small>{v.by} · {ago(v.at)} ago</small>
                  {edit && v.status !== "draft" && <button type="button" className="adm-btn sm" onClick={() => run("restore", () => patch("restore", { version: v.n }), "Restored as a new draft.")} disabled={!!busy}>Restore as draft</button>}</div>
              ))}</div>
            </>
          )}
          <ErrorNote error={err} />
          {edit && (
            <div className="row">
              {id && p?.status === "live" && <button type="button" className="adm-btn danger soft" style={{ marginRight: "auto" }} onClick={() => run("retire", () => patch("retire"), "Prompt retired. It is no longer used.")} disabled={!!busy}>Retire</button>}
              <button type="button" className="adm-btn" onClick={onClose} disabled={!!busy}>Cancel</button>
              {id
                ? <><button type="button" className="adm-btn" onClick={() => run("save", () => patch("save"), "Draft saved.")} disabled={!!busy || text.trim().length < 10}>{busy === "save" ? "Saving…" : "Save draft"}</button>
                  <button type="button" className="adm-btn primary" onClick={() => run("publish", () => patch("publish"), "Published. The AI uses it now.")} disabled={!!busy || text.trim().length < 10}>{busy === "publish" ? "Publishing…" : "Publish"}</button></>
                : <button type="button" className="adm-btn primary" onClick={() => run("create", () => api.post("/admin/ai/prompts", { name, feature, description, text }), "Prompt created as a draft. Open it to publish.")} disabled={!!busy || name.trim().length < 3 || text.trim().length < 10}>{busy ? "Creating…" : "Create prompt"}</button>}
            </div>
          )}
        </>
      )}
    </Modal>
  );
}

export default function PromptLibrary() {
  const { data, loading, error, reload } = useGet("/admin/ai/prompts");
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState(undefined);       // undefined = closed, null = new, id = edit
  const [note, setNote] = useState("");
  const rows = (data?.prompts || []).filter((p) => filter === "all" || p.feature === filter);
  const total = data?.prompts.length || 0;
  return (
    <div className="adm-page">
      <Link className="adm-back" to="/admin/ai"><Icon.arrowLeft size={16} />Back to Mastishq AI</Link>
      <div className="adm-head">
        <div><h1>Prompt library</h1><p>The instructions that shape how Mastishq AI answers, one set per feature</p></div>
        {data?.canEdit && <button type="button" className="adm-btn" onClick={() => setOpen(null)}><Icon.plus size={16} />New prompt</button>}
      </div>
      <ErrorNote error={error} />
      {note && <div className="adm-note" role="status" onClick={() => setNote("")}>{note}</div>}
      <div className="ai-chips" style={{ marginTop: 16 }}>
        <button type="button" className={filter === "all" ? "on" : ""} onClick={() => setFilter("all")}>{filter === "all" && <Icon.check size={14} />}All · {total}</button>
        {data && Object.entries(data.features).map(([k, t]) => <button type="button" key={k} className={filter === k ? "on" : ""} onClick={() => setFilter(k)}>{filter === k && <Icon.check size={14} />}{t}</button>)}
      </div>
      <div className="adm-card adm-tablewrap">
        <div className="hd"><div><h3>Prompts</h3><div className="sub">Changes go live as soon as a new version is published</div></div>
          <Link className="adm-btn sm" to="/admin/audit?q=ai.prompt"><Icon.externalLink size={14} />Version history</Link></div>
        {loading && !data ? <Loading /> : rows.length === 0 ? <div className="adm-empty">{total ? "No prompts for this feature." : "No prompts yet. The AI uses its built-in instructions. Add a prompt to refine how it answers."}</div> : rows.map((p) => {
          const [tone, label] = ST[p.status];
          return (
            <div key={p.id} className="ai-row">
              <span className="ai-av">{ini(p.name)}</span>
              <div><b>{p.name}</b> <small>{p.featureLabel} · v{p.version}</small><p>{p.description || p.summary}</p></div>
              <div className="r"><span className={`adm-chip ${tone}`}>{label}{p.hasDraft ? " + draft" : ""}</span><small>{p.status === "retired" ? "Retired" : "Edited"} {ago(p.editedAt)} ago{p.by ? ` · ${p.by.split(" ")[0]}` : ""}</small></div>
              <button type="button" className="adm-btn sm" onClick={() => setOpen(p.id)}>Edit</button>
            </div>
          );
        })}
      </div>
      {open !== undefined && <PromptModal id={open} features={data?.features || {}} onClose={() => setOpen(undefined)} onSaved={(m) => { setOpen(undefined); setNote(m); reload(); }} />}
    </div>
  );
}
