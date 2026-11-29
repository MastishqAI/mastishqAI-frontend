// Shows an AI reply the way it was meant to look: headings, bold, italics, bullets, numbered steps, `code`, links, and simple maths.
// Small on purpose (no library): it never injects HTML, everything is rendered as React text.

const MATH = [[/\\times/g, "×"], [/\\cdot/g, "·"], [/\\div/g, "÷"], [/\\pm/g, "±"], [/\\leq?/g, "≤"], [/\\geq?/g, "≥"], [/\\neq/g, "≠"], [/\\approx/g, "≈"], [/\\rightarrow|\\to/g, "→"],
  [/\\Delta/g, "Δ"], [/\\theta/g, "θ"], [/\\mu/g, "μ"], [/\\pi/g, "π"], [/\\alpha/g, "α"], [/\\beta/g, "β"], [/\\omega/g, "ω"], [/\\sqrt\{([^}]*)\}/g, "√($1)"], [/\\frac\{([^}]*)\}\{([^}]*)\}/g, "($1)/($2)"],
  [/\\text\{([^}]*)\}/g, "$1"], [/\\,|\\;|\\ /g, " "], [/\^\{2\}|\^2/g, "²"], [/\^\{3\}|\^3/g, "³"], [/_\{([^}]*)\}/g, "_$1"], [/\^\{([^}]*)\}/g, "^$1"]];

// \( F = ma \)  and  \[ v = u + at \]  -> plain readable text
export function plainMath(t = "") {
  const clean = (m) => MATH.reduce((s, [re, to]) => s.replace(re, to), m).trim();
  return String(t).replace(/\\\(([\s\S]*?)\\\)/g, (_, m) => clean(m)).replace(/\\\[([\s\S]*?)\\\]/g, (_, m) => clean(m)).replace(/\$\$([\s\S]*?)\$\$/g, (_, m) => clean(m));
}

const INLINE = /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*\s][^*]*\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g;
function inline(text, key) {
  return text.split(INLINE).map((p, i) => {
    const k = `${key}-${i}`;
    if (/^\*\*[^*]+\*\*$/.test(p) || /^__[^_]+__$/.test(p)) return <strong key={k}>{p.slice(2, -2)}</strong>;
    if (/^`[^`]+`$/.test(p)) return <code key={k}>{p.slice(1, -1)}</code>;
    if (/^\*[^*\s][^*]*\*$/.test(p)) return <em key={k}>{p.slice(1, -1)}</em>;
    const m = p.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
    return m ? <a key={k} className="inl" href={m[2]} target="_blank" rel="noopener noreferrer">{m[1]}</a> : p;
  });
}

export default function Markdown({ text = "" }) {
  const lines = plainMath(text).replace(/\r/g, "").split("\n");
  const blocks = [];
  let para = [];
  const flush = () => { if (para.length) { blocks.push({ t: "p", lines: para }); para = []; } };
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, "");
    let m;
    if (!line.trim()) { flush(); continue; }
    if ((m = line.match(/^\s*(#{1,6})\s+(.*)$/))) { flush(); blocks.push({ t: "h", text: m[2].replace(/\s*#+\s*$/, ""), level: m[1].length }); continue; }
    if ((m = line.match(/^(\s*)[-*•]\s+(.*)$/))) { flush(); blocks.push({ t: "li", mark: "•", depth: Math.min(2, Math.floor(m[1].length / 2)), text: m[2] }); continue; }
    if ((m = line.match(/^(\s*)(\d+)[.)]\s+(.*)$/))) { flush(); blocks.push({ t: "li", mark: `${m[2]}.`, depth: Math.min(2, Math.floor(m[1].length / 2)), text: m[3] }); continue; }
    if (/^\s*(---+|\*\*\*+)\s*$/.test(line)) { flush(); blocks.push({ t: "hr" }); continue; }
    para.push(line.trim());
  }
  flush();
  return (
    <div className="md">
      {blocks.map((b, i) => {
        if (b.t === "h") return <p key={i} className={`md-h md-h${Math.min(b.level, 3)}`}>{inline(b.text, i)}</p>;
        if (b.t === "li") return <div key={i} className="md-li" style={{ paddingLeft: b.depth * 18 }}><span className="md-mk">{b.mark}</span><span>{inline(b.text, i)}</span></div>;
        if (b.t === "hr") return <hr key={i} />;
        return <p key={i} className="md-p">{b.lines.map((l, k) => <span key={k}>{k > 0 && <br />}{inline(l, `${i}-${k}`)}</span>)}</p>;
      })}
    </div>
  );
}
