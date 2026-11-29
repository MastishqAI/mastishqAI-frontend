import { useState } from "react";
import { useGet } from "../../hooks";
import { Bars, ErrorNote, Loading, Person, Stat, StatusChip, nf } from "../../components/admin/parts.jsx";

export default function Referrals() {
  const [days, setDays] = useState(30);
  const { data, loading, error } = useGet(`/admin/referrals?days=${days}`);
  const k = data?.kpis;
  const top = data?.funnel?.[1]?.n || 0;

  return (
    <div className="adm-page">
      <div className="adm-head"><div><h1>Referrals</h1><p>Learners invite friends with their code. Both get bonus AI chats when the friend finishes their first level.</p></div></div>
      <ErrorNote error={error} />
      {loading && !data ? <Loading /> : data && (
        <>
          <div className="adm-grid c4">
            <Stat label="Invite codes created" value={nf(k.codes)} />
            <Stat tone="blue" label="Sign-ups via referral" value={nf(k.signups)} sub="All time" />
            <Stat tone="green" label="Finished first level" value={nf(k.finished)} sub="Rewarded referrals" />
            <Stat tone="orange" label="Bonus chats given" value={nf(k.chatsGiven)} sub="Both sides, all time" />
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
              <p className="sub" style={{ marginTop: 12 }}>Reward rules and fraud checks become editable with the Settings screens.</p>
            </div>
          </div>

          <div className="adm-card adm-tablewrap">
            <div className="hd"><div><h3>Top referrers</h3><div className="sub">All time · most sign-ups first</div></div></div>
            {data.top.length === 0 ? <div className="adm-empty">No referrals yet.</div> : (
              <table className="adm-table">
                <thead><tr><th>Learner</th><th className="num">Sign-ups</th><th className="num">Finished level 1</th><th className="num">Pro</th><th className="num">Bonus chats</th><th>Status</th></tr></thead>
                <tbody>{data.top.map((t) => (
                  <tr key={t.id}><td><Person name={t.name} sub={t.exam || t.email} picture={t.picture} /></td><td className="num">{t.signups}</td><td className="num">{t.finished}</td><td className="num">{t.pro}</td><td className="num">{t.chats}</td><td><StatusChip value={t.status} /></td></tr>
                ))}</tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
