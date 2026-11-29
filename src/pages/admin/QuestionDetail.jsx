import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../api";
import { Icon } from "../../components/icons.jsx";
import { useGet } from "../../hooks";
import { useAdmin } from "../../components/admin/AdminCtx.jsx";
import QuestionForm from "../../components/admin/QuestionForm.jsx";
import { Chip, DIFF, QSTATUS, SOURCE } from "../../components/admin/more.jsx";
import { ErrorNote, Loading, Modal, dateOf } from "../../components/admin/parts.jsx";

export default function QuestionDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { can } = useAdmin();
  const { data, loading, error, reload } = useGet(`/admin/questions/${id}`);
  const subjects = useGet("/admin/subjects");
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  if (loading && !data) return <div className="adm-page"><Loading /></div>;
  if (error || !data) return <div className="adm-page"><Link className="adm-back" to="/admin/questions"><Icon.arrowLeft size={16} />Back to questions</Link><ErrorNote error={error || "Question not found"} /></div>;
  const q = data.question;
  const canEdit = can("questions", "edit");

  const step = async (name) => { setErr(""); setBusy(true); try { await api.post(`/admin/questions/${id}/${name}`, {}); reload(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  const save = async (v) => { const r = await api.patch(`/admin/questions/${id}`, v); setSaved(r.status === "in_review" && q.status === "live" ? "Saved. Because it was live, it went back to review." : "Saved."); reload(); };
  const remove = async () => { setBusy(true); try { await api.delete(`/admin/questions/${id}`); nav("/admin/questions", { replace: true }); } catch (e) { setErr(e.message); setConfirm(false); setBusy(false); } };

  return (
    <div className="adm-page">
      <Link className="adm-back" to="/admin/questions"><Icon.arrowLeft size={16} />Back to questions</Link>
      <div className="adm-head">
        <div><h1 style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>Review question <Chip map={QSTATUS} value={q.status} /></h1>
          <p>{q.subject}{q.topic ? ` › ${q.topic}` : ""} · <Chip map={DIFF} value={q.difficulty} /> · {SOURCE[q.source]} · updated {dateOf(q.updatedAt)}</p></div>
        <div className="adm-actions">
          {["draft", "rejected"].includes(q.status) && can("questions", "edit") && <button type="button" className="adm-btn primary" disabled={busy} onClick={() => step("submit")}>Send for review</button>}
          {q.status === "in_review" && can("questions", "approve") && <><button type="button" className="adm-btn danger" disabled={busy} onClick={() => step("reject")}>Reject</button><button type="button" className="adm-btn primary" disabled={busy} onClick={() => step("approve")}><Icon.check size={16} />Approve and publish</button></>}
          {q.status === "live" && can("questions", "edit") && <button type="button" className="adm-btn" disabled={busy} onClick={() => step("unpublish")}>Unpublish</button>}
          {can("questions", "delete") && <button type="button" className="adm-btn" disabled={busy} onClick={() => setConfirm(true)} aria-label="Delete question"><Icon.trash size={16} /></button>}
        </div>
      </div>
      <ErrorNote error={err} />
      {saved && <div className="adm-note" style={{ marginBottom: 16 }}>{saved}</div>}
      <div className="adm-card">
        {!canEdit && <div className="adm-note" style={{ marginBottom: 16 }}>Your role can view this question but not edit it.</div>}
        <QuestionForm key={q.updatedAt} initial={q} subjects={(subjects.data?.subjects || []).map((s) => s.name)} onSubmit={save} disabled={!canEdit} submitText="Save changes" />
      </div>
      {confirm && (
        <Modal title="Delete this question?" onClose={() => !busy && setConfirm(false)}>
          <p>This permanently removes the question from the bank. It cannot be undone. Consider unpublishing it instead.</p>
          <div className="row"><button type="button" className="adm-btn" onClick={() => setConfirm(false)} disabled={busy}>Cancel</button><button type="button" className="adm-btn danger" onClick={remove} disabled={busy}>{busy ? "Deleting…" : "Delete question"}</button></div>
        </Modal>
      )}
    </div>
  );
}
