import api from "../../api";

// ---- more shared pieces for the admin screens ----
export function Switch({ checked, onChange, disabled, label }) {
  return <span className="adm-switch"><input type="checkbox" checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} aria-label={label} /><i /></span>;
}

export function Field({ label, hint, children }) {
  return <div className="adm-field">{label && <label>{label}</label>}{children}{hint && <small>{hint}</small>}</div>;
}

// download a CSV the API generates (the request carries the sign-in token, so a plain link would not work)
export async function downloadCsv(path, filename) {
  const text = await api.get(path, { responseType: "text", transformResponse: (d) => d });
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}

// downloads an Excel (.xls) file made by the server
export async function downloadXls(path, filename) {
  const text = await api.get(path, { responseType: "text", transformResponse: (d) => d });
  const url = URL.createObjectURL(new Blob([text], { type: "application/vnd.ms-excel" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}

const ACTION_LABEL = {
  "learner.suspend": "Suspended a learner", "learner.reinstate": "Reinstated a learner", "role.create": "Created a role", "role.update": "Changed a role", "role.delete": "Deleted a role",
  "admin.invite": "Invited an admin", "admin.invite_revoke": "Cancelled an invite", "admin.invite_accept": "Accepted an admin invite", "admin.role_change": "Changed an admin role", "admin.deactivate": "Removed an admin",
  "question.create": "Added a question", "question.update": "Edited a question", "question.submit": "Sent a question for review", "question.approve": "Approved a question", "question.reject": "Rejected a question", "question.unpublish": "Unpublished a question",
  "question.delete": "Deleted a question", "question.import": "Imported questions", "question.export": "Exported questions", "subject.create": "Added a subject", "subject.rename": "Renamed a subject", "subject.delete": "Deleted a subject",
  "report.resolve": "Resolved a report", "dashboard.export": "Exported the dashboard report", "settings.update": "Changed platform settings", "branding.edit": "Edited branding", "branding.publish": "Published branding", "session.revoke": "Ended an admin session", "owner.transfer": "Transferred ownership", "data.export": "Exported data", "audit.export": "Exported the audit log", "payment.refund": "Refunded a payment", "referrals.export": "Exported referrals", "referrals.rules": "Changed referral fraud checks", "gamification.publish": "Published gamification changes", "gamification.discard": "Discarded gamification draft", "roles.export": "Exported the access matrix", "role.restore": "Restored a role", "ai.model": "Changed AI model and budget", "ai.prompt": "Changed an AI prompt", "ai.flag_decision": "Decided on a flagged AI answer", "ai.export": "Exported AI conversations", "coupon.create": "Created a discount code", "coupon.update": "Changed a discount code", "coupon.delete": "Deleted a discount code", "payments.export": "Exported payments", "ai.controls": "Changed Mastishq AI controls", "learners.export": "Exported learners", "learner.controls": "Changed a learner's controls", "learner.plan.grant": "Gave a learner Pro", "learner.plan.revoke": "Ended a learner's Pro", "learner.reset_link": "Made a password reset link", "learner.delete_request": "Asked to delete an account", "learner.delete_cancel": "Cancelled an account deletion", "learner.delete": "Deleted a learner account",
};
export const actionLabel = (a) => ACTION_LABEL[a] || String(a).replace(/[._]/g, " ");

export const DIFF = { easy: ["green", "Easy"], medium: ["amber", "Medium"], hard: ["red", "Hard"] };
export const QSTATUS = { draft: ["gray", "Draft"], in_review: ["amber", "In review"], live: ["green", "Live"], rejected: ["red", "Rejected"] };
export const SOURCE = { ai: "AI", expert: "Expert", import: "Import" };
export const Chip = ({ map, value }) => { const [tone, text] = map[value] || ["gray", value]; return <span className={`adm-chip dot ${tone}`}>{text}</span>; };
