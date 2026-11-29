import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api";
import { useGet } from "../../hooks";
import { Can } from "../../components/admin/AdminCtx.jsx";
import { BarChart, ErrorNote, Loading, Modal, Person, Stat, StatusChip, changeText, dateOf, inrShort, inrf, nf } from "../../components/admin/parts.jsx";

export default function Subscriptions() {
  const { data, loading, error, reload } = useGet("/admin/subscriptions");
  const [status, setStatus] = useState("");
  const [refund, setRefund] = useState(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const k = data?.kpis;
  const tx = (data?.transactions || []).filter((t) => !status || t.status === status);
  const best = data ? data.months.reduce((b, m, i, a) => (m.amount > a[b].amount ? i : b), 0) : 0;

  const doRefund = async () => {
    setBusy(true); setErr("");
    try { await api.post(`/admin/payments/${refund.id}/refund`, { reason }); setRefund(null); setReason(""); reload(); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="adm-page">
      <div className="adm-head">
        <div><h1>Subscriptions &amp; revenue</h1><p>Pro monthly auto-pay and payments · all amounts in INR, incl. GST</p></div>
        <Can module="settings"><Link className="adm-btn" to="/admin/settings">Edit plan price</Link></Can>
      </div>
      <ErrorNote error={error} />
      {loading && !data ? <Loading /> : data && (
        <>
          <div className="adm-grid c4">
            <Stat tone="blue" label="Revenue · last 30 days" value={inrShort(k.revenue30.amount)} sub={`${k.revenue30.payments} payments · ${changeText(k.revenue30.change, "vs previous 30 days")}`} />
            <Stat label="Monthly recurring (auto-pay)" value={inrShort(k.mrr)} sub={`${nf(k.autopay)} learner${k.autopay === 1 ? "" : "s"} charged every month`} />
            <Stat tone="green" label="Active Pro" value={nf(k.activePro)} sub={`${nf(data.totalPasses)} payments received in total`} />
            <Stat tone="red" label="Stopped paying" value={nf(k.expired30.n)} sub={`${k.expired30.pct}% of Pro in the last 30 days (cancelled or payment failed)`} />
          </div>

          <div className="adm-grid s3">
            <div className="adm-card">
              <div className="hd"><div><h3>Revenue</h3><div className="sub">Paid, per month · last 12 months</div></div></div>
              <BarChart data={data.months.map((m) => m.amount)} labels={data.months.map((m, i) => [i, m.label])} format={(v) => inrShort(v)} highlight={data.months[best].amount ? best : -1} />
            </div>
            <div className="adm-card">
              <div className="hd"><div><h3>Plans</h3><div className="sub">Shown on the Plans screen in the app</div></div></div>
              <div className="adm-list">
                {data.plans.map((p) => (
                  <div key={p.key} style={{ alignItems: "center" }}>
                    <div style={{ flex: 1 }}>
                      <p><b>{p.name}</b> <span className="adm-chip blue" style={{ marginLeft: 6 }}>{inrf(p.priceInr)}</span></p>
                      <small>{nf(p.learners)} {p.key === "pro" ? "active subscribers" : "learners"}{p.listPriceInr ? ` · struck-out price ${inrf(p.listPriceInr)}` : ""}</small>
                    </div>
                  </div>
                ))}
              </div>
              <p className="sub" style={{ marginTop: 12 }}>Change the price and struck-out price in Settings → Plan &amp; limits.</p>
            </div>
          </div>

          <div className="adm-card adm-tablewrap">
            <div className="hd">
              <div><h3>Recent transactions</h3><div className="sub">Razorpay orders, newest first</div></div>
              <select className="adm-sel" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status"><option value="">All statuses</option><option value="paid">Paid</option><option value="failed">Failed</option><option value="pending">Pending</option><option value="refunded">Refunded</option></select>
            </div>
            {tx.length === 0 ? <div className="adm-empty">No transactions yet.</div> : (
              <table className="adm-table">
                <thead><tr><th>Learner</th><th className="num">Amount</th><th>Date</th><th>Status</th><th /></tr></thead>
                <tbody>{tx.map((t) => (
                  <tr key={t.id}><td><Person name={t.learner.name} picture={t.learner.picture} /></td><td className="num"><b>{inrf(t.amount)}</b></td><td>{dateOf(t.at)}</td><td><StatusChip value={t.status} /></td>
                    <td className="num">{t.refundable && <Can module="subscriptions" action="edit"><button type="button" className="adm-btn sm" onClick={() => { setErr(""); setReason(""); setRefund(t); }}>Refund</button></Can>}</td></tr>
                ))}</tbody>
              </table>
            )}
          </div>
        </>
      )}
      {refund && (
        <Modal title="Refund this payment?" onClose={() => !busy && setRefund(null)}>
          <p>Refunds <b>{inrf(refund.amount)}</b> to {refund.learner.name} through Razorpay and takes back the Pro days that payment gave. This cannot be undone.</p>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (required, saved in the audit log)" maxLength={300} aria-label="Reason" />
          <ErrorNote error={err} />
          <div className="row"><button type="button" className="adm-btn" onClick={() => setRefund(null)} disabled={busy}>Cancel</button><button type="button" className="adm-btn danger" onClick={doRefund} disabled={busy || !reason.trim()}>{busy ? "Refunding…" : `Refund ${inrf(refund.amount)}`}</button></div>
        </Modal>
      )}
    </div>
  );
}
