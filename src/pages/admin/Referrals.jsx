import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api";
import { Icon } from "../../components/icons.jsx";
import { useGet } from "../../hooks";
import { Can } from "../../components/admin/AdminCtx.jsx";
import { Switch, downloadXls } from "../../components/admin/more.jsx";
import { Avatar } from "../../components/ui.jsx";
import { Bars, ErrorNote, Loading, Person, Stat, nf } from "../../components/admin/parts.jsx";

const CHECKS = [
  ["blockSameIp", "Block same network", "No reward when the friend signs in from the inviter's network address"],
  ["blockDisposable", "Block disposable emails", "No reward for throwaway mailboxes such as mailinator"],
  ["holdRewards", "Hold rewards 48 h for review", "Rewards are paid two days after the friend finishes the level"],
];
const STATUS = { ok: ["green", "OK"], capped: ["gray", "Capped"], held: ["amber", "Held"], suspicious: ["red", "Suspicious"] };

export default function Referrals() {
  const [days, setDays] = useState(30);
  const { data, loading, error, reload } = useGet(`/admin/referrals?days=${days}`);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const k = data?.kpis;
  const top = data?.funnel?.[1]?.n || 0;

  const setCheck = async (key, on) => {
    setErr(""); setNote("");
    try { await api.patch("/admin/referrals/rules", { [key]: on }); setNote("Saved. The change applies to rewards from now on."); reload(); } catch (e) { setErr(e.message); }
  };

  return (
    <div className="adm-page">
      <div className="adm-head">
        <div><h1>Referrals</h1><p>Learners invite friends with their code. Both get bonus AI chats when the friend finishes their first level.</p></div>
        <Can module="referrals" action="export"><button type="button" className="adm-btn" onClick={() => downloadXls("/admin/referrals-export", "referrals.xls").catch((e) => setErr(e.message))}><Icon.download size={16} />Export xls</button></Can>
      </div>
      <ErrorNote error={error || err} />
      {note && <div className="adm-note" role="status" onClick={() => setNote("")}>{note}</div>}
      {loading && !data ? <Loading /> : data && (
        <>
          <div className="adm-grid c4">
            <Stat label="Invite codes created" value={nf(k.codes)} />
            <Stat tone="blue" label="Sign-ups via referral" value={nf(k.signups)} sub="All time" />
            <Stat tone="green" label="Converted to Pro" value={nf(k.pro)} sub="Invited learners on Pro now" />
            <Stat tone="orange" label="Bonus chats rewarded" value={nf(k.chatsGiven)} sub={`${nf(k.finished)} rewarded referrals · both sides`} />
          </div>

          <div className="adm-grid s3">
            <div className="adm-card">
              <div className="hd">
                <div><h3>Referral funnel</h3><div className="sub">Friends who joined in the last {days} days</div></div>
                <select className="adm-sel" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Period"><option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option></select>
              </div>
              <Bars rows={data.funnel.map((f, i) => ({ label: f.label, n: f.n, right: i > 1 && top ? `${nf(f.n)} · ${Math.round((f.n / top) * 100)}%` : nf(f.n) }))} />
            </div>
            <div className="adm-card">
              <div className="hd"><div><h3>Reward rules</h3><div className="sub">Applied {data.rules.trigger}</div></div></div>
              <div className="adm-kv"><span>Referrer</span><b>{data.rules.referrerChats} bonus AI chats</b></div>
              <div className="adm-kv"><span>Friend</span><b>{data.rules.friendChats} bonus AI chats</b></div>
              <div className="adm-kv"><span>Reward cap</span><b>{data.rules.maxRewarded} friends per learner</b></div>
              <div className="adm-mlabel" style={{ marginTop: 16 }}>Fraud checks</div>
              {CHECKS.map(([key, label, hint]) => (
                <div className="adm-switchrow" key={key}>
                  <div><span>{label}</span><div className="adm-hint" style={{ marginTop: 2 }}>{hint}</div></div>
                  <Switch checked={data.rules.fraud[key]} onChange={(on) => setCheck(key, on)} disabled={!data.rules.canEdit} label={label} />
                </div>
              ))}
              {!data.rules.canEdit && <p className="sub" style={{ marginTop: 8 }}>Your role can view these checks but not change them.</p>}
            </div>
          </div>

          <div className="adm-card adm-tablewrap">
            <div className="hd"><div><h3>Top referrers</h3><div className="sub">All time · most sign-ups first · flagged accounts need a moderator decision</div></div></div>
            {data.top.length === 0 ? <div className="adm-empty">No referrals yet.</div> : (
              <table className="adm-table">
                <thead><tr><th>Learner</th><th>Friend</th><th className="num">Sign-ups</th><th className="num">Finished level 1</th><th className="num">Pro</th><th className="num">Rewards</th><th>Status</th><th style={{ width: 44 }} /></tr></thead>
                <tbody>{data.top.map((t) => {
                  const [tone, text] = STATUS[t.status] || STATUS.ok;
                  return (
                    <tr key={t.id} className={t.status === "suspicious" ? "flag" : ""}>
                      <td><Person name={t.name} sub={t.exam || t.email} picture={t.picture} /></td>
                      <td>{t.friend ? <div className="adm-who"><Avatar user={t.friend} /><div><b>{t.friend.name}</b><small>{t.friend.email}{t.friend.more ? ` · +${t.friend.more} more` : ""}</small></div></div> : "–"}</td>
                      <td className="num">{t.signups}</td><td className="num">{t.finished}</td><td className="num">{t.pro}</td><td className="num">{t.chats} chats</td>
                      <td><span className={`adm-chip dot ${tone}`}>{text}</span>{t.note && <small style={{ display: "block", color: "var(--gray-500)", marginTop: 2 }}>{t.note}</small>}</td>
                      <td><Can module="learners"><Link className="adm-iconbtn" to={`/admin/learners/${t.id}`} aria-label={`Open ${t.name}`} title="Open learner"><Icon.moreHorizontal size={18} /></Link></Can></td>
                    </tr>
                  );
                })}</tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
