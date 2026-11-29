import { useGet } from "../../hooks";
import { ErrorNote, Loading, Stat, nf } from "../../components/admin/parts.jsx";

export default function Gamification() {
  const { data, loading, error } = useGet("/admin/gamification");
  return (
    <div className="adm-page">
      <div className="adm-head"><div><h1>Gamification</h1><p>Points, levels, badges and the leaderboard learners see</p></div></div>
      <ErrorNote error={error} />
      {loading && !data ? <Loading /> : data && (
        <>
          <div className="adm-grid c3">
            <Stat tone="blue" label="Learners with points" value={nf(data.learnersWithStats)} />
            <Stat tone="green" label="Levels" value={data.levels.length} sub="Starting at 0 points" />
            <Stat tone="amber" label="Badges" value={data.badges.length} sub={`${nf(data.badges.reduce((a, b) => a + b.earned, 0))} earned in total`} />
          </div>
          <div className="adm-note" style={{ marginTop: 16 }}>Levels and badges are defined in the app code, so they are shown here for monitoring. Editing them (and adding new badges) needs a rules editor and is planned for a later phase.</div>
          <div className="adm-grid s2b">
            <div className="adm-card adm-tablewrap">
              <div className="hd"><div><h3>Levels</h3><div className="sub">Points needed to reach each level</div></div></div>
              <table className="adm-table"><thead><tr><th>Level</th><th className="num">From points</th><th>Unlocks</th><th className="num">Learners</th></tr></thead>
                <tbody>{data.levels.map((l) => <tr key={l.level}><td><b>L{l.level}</b></td><td className="num">{nf(l.from)}</td><td>{l.unlocks}</td><td className="num">{nf(l.learners)}</td></tr>)}</tbody></table>
            </div>
            <div className="adm-card adm-tablewrap">
              <div className="hd"><div><h3>Badges</h3><div className="sub">How many learners earned each</div></div></div>
              <table className="adm-table"><thead><tr><th>Badge</th><th>Earned by clearing…</th><th className="num">Learners</th></tr></thead>
                <tbody>{data.badges.map((b) => <tr key={b.key}><td><b>{b.name}</b></td><td>{b.desc}</td><td className="num">{nf(b.earned)}</td></tr>)}</tbody></table>
            </div>
          </div>
          <div className="adm-card adm-tablewrap">
            <div className="hd"><div><h3>Top of the leaderboard</h3><div className="sub">By points</div></div></div>
            {data.leaderboard.length ? <table className="adm-table"><thead><tr><th>Rank</th><th>Learner</th><th className="num">Points</th><th className="num">Streak</th><th>Level</th></tr></thead>
              <tbody>{data.leaderboard.map((l) => <tr key={l.rank}><td>#{l.rank}</td><td><b>{l.name}</b></td><td className="num">{nf(l.points)}</td><td className="num">{l.streak}</td><td>L{l.level}</td></tr>)}</tbody></table> : <div className="adm-empty">No learners have points yet.</div>}
          </div>
        </>
      )}
    </div>
  );
}
