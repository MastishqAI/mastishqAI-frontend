import { useEffect, useState } from "react";
import api from "../../api";
import { Icon } from "../../components/icons.jsx";
import { useGet } from "../../hooks";
import { Switch } from "../../components/admin/more.jsx";
import BadgeModal from "../../components/admin/BadgeModal.jsx";
import { ErrorNote, Loading, Modal, nf } from "../../components/admin/parts.jsx";

// a small number box that saves when you leave it (so typing "12" does not save "1" first)
function Num({ value, onCommit, min = 0, max = 1000, disabled, label }) {
  const [v, setV] = useState(String(value));
  useEffect(() => setV(String(value)), [value]);
  const done = () => { if (v !== String(value) && v.trim() !== "") onCommit(Number(v)); else setV(String(value)); };
  return <input className="gm-num" type="number" min={min} max={max} value={v} disabled={disabled} aria-label={label} onChange={(e) => setV(e.target.value)} onBlur={done} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />;
}
const Edited = ({ text = "Edited" }) => <span className="gm-edited">{text}</span>;

// the Points rules table: [rule, icon, label, cap kind]
const RULES = [
  ["diagnostic", "flag", "Finish the diagnostic", "Once"],
  ["firstStage", "award", "Clear your first stage (Rookie bonus)", "Once"],
  ["mistakeFixed", "circleCheck", "Fix a Mistake Bank item (2 correct)", "day"],
  ["dailyGoal", "star", "Hit the daily goal", "1 per day"],
  ["streak7", "flame", "7-day streak bonus", "Weekly"],
  ["referral", "gift", "Successful referral", "month"],
  ["aiChat", "sparkles", "Ask Mastishq AI", "day"],
];
const BOARD = { week: "This week", month: "This month", all: "All time" };

// "Edit levels": where each level starts
function LevelsModal({ levels, from, onClose, onSave }) {
  const [v, setV] = useState(from.map(String));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const save = async () => { setBusy(true); setErr(""); try { await onSave(v.map(Number)); } catch (e) { setErr(e.message); setBusy(false); } };
  const head = <div className="adm-mhead plain"><div><h3>Edit levels</h3><p>Set how many total points a learner needs to reach each level. Each level must start higher than the one before.</p></div><button type="button" className="adm-iconbtn" onClick={onClose} aria-label="Close"><Icon.x size={18} /></button></div>;
  return (
    <Modal title="Edit levels" head={head} wide onClose={() => !busy && onClose()}>
      <div className="gm-levedit">
        {levels.map((l, i) => (
          <label key={l.level}><span className="gm-lv">{l.level}</span><b>{l.name}</b>
            <input className="gm-num wide" type="number" min="0" value={v[i]} disabled={i === 0} aria-label={`Level ${l.level} starts at`} onChange={(e) => setV((x) => x.map((y, j) => (j === i ? e.target.value : y)))} /><small>pts</small></label>
        ))}
      </div>
      <div className="adm-hint">Learners keep their points. Their level is worked out again from the new numbers.</div>
      <ErrorNote error={err} />
      <div className="row"><button type="button" className="adm-btn" onClick={onClose} disabled={busy}>Cancel</button><button type="button" className="adm-btn primary" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save changes"}</button></div>
    </Modal>
  );
}

export default function Gamification() {
  const [board, setBoard] = useState("all");
  const { data, loading, error, reload } = useGet(`/admin/gamification?board=${board}`);
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [badge, setBadge] = useState(undefined);        // undefined = closed, null = add, object = edit
  const [levelsOpen, setLevelsOpen] = useState(false);
  useEffect(() => { if (data) setD(data); }, [data]);
  if (loading && !d) return <div className="adm-page"><Loading /></div>;
  if (!d) return <div className="adm-page"><ErrorNote error={error} /></div>;

  const edit = d.canEdit;
  const dr = d.draft;
  const changed = new Set(d.changes.map((c) => c.key));
  const touched = (...keys) => keys.some((k) => changed.has(k));
  const q = `?board=${board}`;

  const send = async (patch) => {
    setErr(""); setNote("");
    try { setD(await api.patch(`/admin/gamification/draft${q}`, patch)); } catch (e) { setErr(e.message); reload(); throw e; }
  };
  const post = async (path, done) => {
    setBusy(true); setErr(""); setNote("");
    try { setD(await api.post(`/admin/gamification/${path}${q}`, {})); setNote(done); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const pts = (k, n) => send({ points: { [k]: n } });
  const on = (k, v) => send({ active: { [k]: v } });
  const cap = (k, n) => send({ caps: { [k]: n } });

  const saveBadge = async (b) => {
    const list = dr.badges.some((x) => x.id === b.id) ? dr.badges.map((x) => (x.id === b.id ? { ...x, ...b } : x)) : [...dr.badges, { ...b, id: b.id || undefined }];
    await send({ badges: list.map(({ earned, ...x }) => x) }); setBadge(undefined);
  };
  const delBadge = async (b) => { await send({ badges: dr.badges.filter((x) => x.id !== b.id).map(({ earned, ...x }) => x) }); setBadge(undefined); };

  return (
    <div className="adm-page">
      <div className="adm-head">
        <div><h1>Gamification</h1><p>Points, levels, streaks and leaderboard rules that power the learner Progress screens</p></div>
        <div className="adm-pill">
          <a className="adm-btn" href="/progress" target="_blank" rel="noopener noreferrer"><Icon.eye size={16} />Preview in app</a>
          {edit && <button type="button" className="adm-btn primary" onClick={() => post("publish", "Published. Learners see the changes now.")} disabled={!d.hasDraft || busy}><Icon.send size={16} />{busy ? "Publishing…" : "Publish changes"}</button>}
        </div>
      </div>
      <ErrorNote error={error || err} />
      {note && <div className="adm-note" role="status" onClick={() => setNote("")}>{note}</div>}

      {d.hasDraft && (
        <div className="gm-banner" role="status">
          <Icon.alertTriangle size={18} />
          <div><b>{d.changes.length} unpublished {d.changes.length === 1 ? "change" : "changes"}</b><p>{d.changes.map((c) => c.text).join(" · ")}. Learners see changes after you publish.</p></div>
          {edit && <button type="button" className="adm-btn sm" onClick={() => post("discard", "Draft discarded.")} disabled={busy}>Discard</button>}
        </div>
      )}

      <div className="adm-grid s3">
        <div className="adm-card">
          <div className="hd"><div><h3>Points rules</h3><div className="sub">How learners earn points · {nf(d.pointsThisMonth)} points awarded this month</div></div></div>
          <table className="adm-table gm-rules">
            <thead><tr><th>Action</th><th>Points</th><th>Cap</th><th className="num">Active</th></tr></thead>
            <tbody>
              <tr>
                <td><span className="gm-act"><span className="gm-ic"><Icon.target size={16} /></span><span>Correct answer · Easy / Medium / Hard {touched("easy", "medium", "hard") && <Edited />}</span></span></td>
                <td><span className="gm-trio">{["easy", "medium", "hard"].map((k, i) => <span key={k}>{i > 0 && <i>/</i>}<Num value={dr.points[k]} min={1} max={100} disabled={!edit} label={`Points per ${k} answer`} onCommit={(n) => pts(k, n)} /></span>)}</span></td>
                <td>—</td><td className="num"><Switch checked disabled label="Correct answers always count" /></td>
              </tr>
              {RULES.map(([k, icon, label, c]) => {
                const I = Icon[icon];
                return (
                  <tr key={k}>
                    <td><span className="gm-act"><span className="gm-ic"><I size={16} /></span><span>{label} {touched(k) && <Edited />}</span></span></td>
                    <td><Num value={dr.points[k]} disabled={!edit} label={`Points for ${label}`} onCommit={(n) => pts(k, n)} /></td>
                    <td>{c === "day" || c === "month" ? <span className="gm-cap"><Num value={dr.caps[k]} disabled={!edit} label={`Cap for ${label}`} onCommit={(n) => cap(k, n)} /> <small>{dr.caps[k] ? `per ${c}` : "no cap"}</small></span> : c}</td>
                    <td className="num"><Switch checked={dr.active[k]} disabled={!edit} onChange={(v) => on(k, v)} label={`${label} active`} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="sub" style={{ marginTop: 10 }}>Marks for a correct answer set how much each quiz is worth, so they cannot be switched off. The daily-goal, streak and referral rules start switched off.</p>
        </div>

        <div className="adm-card">
          <div className="hd"><div><h3>Levels</h3><div className="sub">Unlocked by total points {touched("levels") && <Edited />}</div></div>
            {edit && <button type="button" className="adm-iconbtn" aria-label="Edit levels" onClick={() => setLevelsOpen(true)}><Icon.pencil size={16} /></button>}</div>
          <div className="gm-levels">
            {d.levels.map((l) => (
              <div key={l.level}><span className="gm-lv">{l.level}</span><div><b>{l.name}</b><small>{nf(l.from)} pts</small></div><span>{nf(l.learners)} learners</span></div>
            ))}
          </div>
        </div>
      </div>

      <div className="gm-row2">
        <div className="adm-card">
          <div className="hd"><div><h3>Streaks</h3><div className="sub">Daily habit · {d.streaks.threePlusPct}% of learners with a streak are on 3+ days</div></div></div>
          <div className="gm-selects">
            <label><span>Day resets at</span><select className="adm-sel full" disabled value="00:00" aria-label="Day resets at"><option value="00:00">00:00 IST</option></select></label>
            <label><span>Reminder push</span><select className="adm-sel full" disabled value="" aria-label="Reminder push"><option value="">Not set up</option></select></label>
          </div>
          <div className="adm-hint" style={{ marginBottom: 8 }}>The day always resets at midnight India time. Reminder pushes need a push service, which is not connected yet.</div>
          <div className="adm-kv"><span>Learners on a streak now</span><b>{nf(d.streaks.activeNow)}</b></div>
          <div className="adm-kv"><span>Average current streak</span><b>{d.streaks.avg} days</b></div>
          <div className="adm-kv"><span>Longest streak ever</span><b>{d.streaks.best} days</b></div>
        </div>
        <div className="adm-card">
          <div className="hd"><div><h3>Leaderboard</h3><div className="sub">{board === "week" ? "Weekly board resets Monday 00:00 IST" : board === "month" ? "Resets on the 1st, 00:00 IST" : "By total points, all time"}</div></div>
            <select className="adm-sel" value={board} onChange={(e) => setBoard(e.target.value)} aria-label="Leaderboard period">{Object.entries(BOARD).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
          {d.leaderboard.length === 0 ? <div className="adm-empty">No points earned {board === "all" ? "yet" : "in this period"}.</div> : d.leaderboard.map((r) => (
            <div key={r.rank} className={`gm-lb${r.hidden ? " hid" : ""}`}>
              <b className="rk">#{r.rank}</b><div><b>{r.name}</b><small>{r.exam || "—"}</small></div>
              {r.hidden && <span className="gm-hidden">{r.hidden}</span>}<span className="pt">{nf(r.points)} pts</span>
            </div>
          ))}
          <div className="adm-switchrow" style={{ marginTop: 6 }}>
            <span>Hide suspended &amp; flagged learners from the board {touched("hideSuspended") && <Edited />}</span>
            <Switch checked={dr.hideSuspended} disabled={!edit} onChange={(v) => send({ hideSuspended: v })} label="Hide suspended learners from the leaderboard" />
          </div>
        </div>
      </div>

      <div className="adm-card">
        <div className="hd"><div><h3>Badges</h3><div className="sub">Built-in badges are earned from real activity. Add your own for reaching a level.</div></div>
          {edit && <button type="button" className="adm-btn" onClick={() => setBadge(null)} disabled={dr.badges.length >= 20}><Icon.plus size={16} />Add badge</button>}</div>
        <div className="gm-badges">
          {d.builtinBadges.map((b) => (
            <div key={b.key}><img src={`/badges/${b.key}.png`} alt="" width="56" height="56" /><b>{b.name}</b><small>{b.desc}</small><span>{nf(b.earned)} earned</span></div>
          ))}
          {d.customBadges.map((b) => (
            <div key={b.id} className="custom">
              <img src={b.icon} alt="" width="56" height="56" /><b>{b.name} {touched(`badge:${b.id}`) && <Edited text={d.live.badges.some((x) => x.id === b.id) ? "Edited" : "New"} />}</b><small>Awarded at level {b.afterLevel}</small><span>{nf(b.earned)} earned</span>
              {edit && <button type="button" className="adm-iconbtn" aria-label={`Edit ${b.name}`} onClick={() => setBadge(b)}><Icon.pencil size={16} /></button>}
            </div>
          ))}
        </div>
      </div>

      {badge !== undefined && <BadgeModal badge={badge} onClose={() => setBadge(undefined)} onSave={saveBadge} onDelete={delBadge} />}
      {levelsOpen && <LevelsModal levels={d.levels} from={dr.levels} onClose={() => setLevelsOpen(false)} onSave={async (froms) => { await send({ levels: froms }); setLevelsOpen(false); }} />}
    </div>
  );
}
