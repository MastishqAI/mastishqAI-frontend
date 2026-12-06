import { useEffect, useRef } from "react";
import { Avatar } from "../ui.jsx";

// ---- formatting ----
export const nf = (n) => (n == null ? "–" : Number(n).toLocaleString("en-IN"));
export const inrf = (n) => (n == null ? "–" : `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`);
export function inrShort(n) {
  const v = Number(n) || 0;
  if (v >= 1e7) return `₹${(v / 1e7).toFixed(2)} Cr`;
  if (v >= 1e5) return `₹${(v / 1e5).toFixed(1)}L`;
  return inrf(v);
}
export const dateOf = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "–");
export const shortDate = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "–");
export function ago(d) {
  if (!d) return "Never";
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 90) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 172800) return "Yesterday";
  if (s < 86400 * 60) return `${Math.round(s / 86400)} days ago`;
  return dateOf(d);
}
export const changeText = (c, label) => (c == null ? label : `${c >= 0 ? "+" : ""}${c}% ${label}`);

// "akash srivastava" -> "Akash Srivastava"; names that already have capitals are left alone
export const nice = (n = "") => { const t = String(n || ""); return t && t === t.toLowerCase() ? t.replace(/(^|[\s'-])([a-z])/g, (_m, a, b) => a + b.toUpperCase()) : t; };

// ---- small pieces ----
export function Stat({ tone = "", label, value, sub, subClass = "" }) {
  return (
    <div className={`adm-stat ${tone}`}>
      <div className="lb">{label}</div>
      <div className="v">{value}</div>
      {sub != null && <div className={`s ${subClass}`}>{sub}</div>}
    </div>
  );
}

const STATUS = { active: ["green", "Active"], suspended: ["red", "Suspended"], deletion: ["red", "Deletion requested"], inactive: ["gray", "Inactive"], new: ["amber", "New"], paid: ["green", "Paid"], refunded: ["gray", "Refunded"], failed: ["red", "Failed"], pending: ["amber", "Pending"], capped: ["gray", "Capped"], ok: ["green", "OK"] };
export function StatusChip({ value }) {
  const [tone, text] = STATUS[value] || ["gray", value];
  return <span className={`adm-chip dot ${tone}`}>{text}</span>;
}
export const PlanChip = ({ pro }) => <span className={`adm-chip ${pro ? "blue" : "gray"}`}>{pro ? "Pro" : "Free"}</span>;

export function Person({ name, sub, picture }) {
  return (
    <div className="adm-who">
      <Avatar user={{ name, picture }} />
      <div><b>{nice(name)}</b>{sub ? <small>{sub}</small> : null}</div>
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="adm-tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.key} role="tab" aria-selected={value === t.key} className={value === t.key ? "on" : ""} onClick={() => onChange(t.key)} type="button">
          {t.label}{t.count != null && <small>{nf(t.count)}</small>}
        </button>
      ))}
    </div>
  );
}

export function Bars({ rows, tone = "" }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <div className="adm-bars">
      {rows.map((r) => (
        <div key={r.label} className={`adm-bar ${tone}`}>
          <div className="t"><span>{r.label}</span><span>{r.right ?? nf(r.n)}</span></div>
          <i><u style={{ width: `${Math.max(2, (r.n / max) * 100)}%` }} /></i>
        </div>
      ))}
    </div>
  );
}

// Two-series line chart (weekly), drawn as plain SVG
export function LineChart({ labels, series }) {
  const W = 640, H = 240, P = { l: 36, r: 16, t: 22, b: 30 };
  const top = Math.max(1, ...series.flatMap((s) => s.data));
  const max = Math.max(4, Math.ceil(top / 4) * 4);                 // y-axis goes up in whole numbers: 0, max/4, ... max
  const x = (i) => P.l + (i * (W - P.l - P.r)) / Math.max(1, labels.length - 1);
  const y = (v) => P.t + (1 - v / max) * (H - P.t - P.b);
  const path = (d) => d.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  return (
    <svg className="adm-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Weekly learner growth">
      {[0, 1, 2, 3, 4].map((g) => {
        const v = (max / 4) * g;
        return (
          <g key={g}>
            <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke="#EEF0F3" />
            <text x={P.l - 8} y={y(v) + 4} fontSize="11" fill="#6B7280" textAnchor="end">{v}</text>
          </g>
        );
      })}
      {series.map((s) => (
        <g key={s.name}>
          {s.fill && <path d={`${path(s.data)} L${x(s.data.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={s.color} opacity=".12" />}
          <path d={path(s.data)} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        </g>
      ))}
      {/* a dot on every week with a number above or below it, and a tooltip with the full detail */}
      {series.map((s, si) => s.data.map((v, i) => {
        const other = series[1 - si]?.data[i] ?? 0;
        const above = v > other || (v === other && si === 0);     // the higher line's number goes above its dot, the lower one's below
        return (
          <g key={`${s.name}-${i}`}>
            <circle cx={x(i)} cy={y(v)} r={v ? 4 : 2.5} fill="#fff" stroke={s.color} strokeWidth="2"><title>{`Week of ${labels[i]} · ${s.name}: ${v}`}</title></circle>
            {v > 0 && <text x={x(i)} y={y(v) + (above ? -9 : 17)} fontSize="11" fontWeight="700" fill={s.color} textAnchor="middle">{v}</text>}
          </g>
        );
      }))}
      {labels.map((l, i) => (i === labels.length - 1 || (i % 2 === 0 && labels.length - 1 - i >= 2)) && <text key={i} x={x(i)} y={H - 8} fontSize="11" fill="#6B7280" textAnchor={i === 0 ? "start" : i === labels.length - 1 ? "end" : "middle"}>{l}</text>)}
    </svg>
  );
}

export function BarChart({ data, labels, color = "#3EAEF0", highlight, height = 190, emptyText = "No data yet", format = (v) => v.toLocaleString("en-IN") }) {
  const W = 640, P = { l: 4, r: 4, t: 20, b: 26 };
  const max = Math.max(1, ...data);
  const bw = (W - P.l - P.r) / data.length;
  return (
    <svg className="adm-chart" viewBox={`0 0 ${W} ${height}`} role="img" aria-label="Bar chart">
      {[0, 1, 2, 3].map((g) => { const gy = height - P.b - (g / 3) * (height - P.t - P.b); return <line key={g} x1={P.l} x2={W - P.r} y1={gy} y2={gy} stroke={g ? "#EEF0F3" : "#D0D5DD"} />; })}
      {data.every((v) => !v) && <text x={W / 2} y={(height - P.b) / 2 + 4} fontSize="13" fill="#667085" textAnchor="middle">{emptyText}</text>}
      {data.map((v, i) => {
        const h = (v / max) * (height - P.t - P.b);
        return (
          <g key={i}>
            <rect x={P.l + i * bw + 3} y={height - P.b - h} width={bw - 6} height={Math.max(v ? 2 : 0, h)} rx="4" fill={i === highlight ? "#0F80C3" : color}><title>{`${labels.find(([k]) => k === i)?.[1] ?? i}: ${format(v)}`}</title></rect>
            {v > 0 && <text x={P.l + i * bw + bw / 2} y={height - P.b - h - 5} fontSize={data.length > 12 ? 9 : 11} fontWeight="700" fill="#374151" textAnchor="middle">{format(v)}</text>}
          </g>
        );
      })}
      {labels.map(([i, t]) => <text key={t} x={P.l + i * bw + bw / 2} y={height - 8} fontSize="11" fill="#6B7280" textAnchor="middle">{t}</text>)}
    </svg>
  );
}

export function Donut({ pct, size = 64 }) {
  const r = 26, c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r={r} fill="none" stroke="#E7F5FD" strokeWidth="6" />
      <circle cx="32" cy="32" r={r} fill="none" stroke="#3EAEF0" strokeWidth="6" strokeLinecap="round" strokeDasharray={`${(Math.min(pct, 100) / 100) * c} ${c}`} transform="rotate(-90 32 32)" />
      <text x="32" y="36" fontSize="13" fontWeight="700" textAnchor="middle" fill="#0C6498">{Math.round(pct)}%</text>
    </svg>
  );
}

export function Modal({ title, head, children, onClose, wide }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;                 // always the latest handler, without re-running the effects below
  useEffect(() => {
    const k = (e) => e.key === "Escape" && closeRef.current();
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, []);
  // focus the first field only once, when the dialog opens (an input that is already focused keeps it)
  useEffect(() => {
    const el = ref.current;
    if (el && !el.contains(document.activeElement)) el.querySelector("input:not([type=radio]):not([type=checkbox]),textarea,select,button")?.focus();
  }, []);
  return (
    <div className="adm-modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`adm-modal${wide ? " wide" : ""}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        {head ?? <h3>{title}</h3>}
        {children}
      </div>
    </div>
  );
}

export const Loading = () => <div className="adm-empty">Loading…</div>;
export const ErrorNote = ({ error }) => (error ? <div className="adm-err" role="alert">{error}</div> : null);
