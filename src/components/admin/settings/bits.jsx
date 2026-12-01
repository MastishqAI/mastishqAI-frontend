import { Icon } from "../../icons.jsx";

// small pieces shared by the Settings tabs

export const Soon = ({ children = "Not available yet" }) => <span className="adm-chip gray st-soon">{children}</span>;

// a label with a hint on the left and a control on the right
export function Row({ title, hint, children, soon, className = "" }) {
  return (
    <div className={`st-row ${className}`}>
      <div><b>{title}{soon && <Soon>{soon === true ? undefined : soon}</Soon>}</b>{hint && <small>{hint}</small>}</div>
      {children && <div className="st-ctl">{children}</div>}
    </div>
  );
}

// the pill buttons used for "Allowed admin sign-in methods"
export function Pill({ on, disabled, onClick, children }) {
  return <button type="button" className={`st-pill ${on ? "on" : ""}`} disabled={disabled} onClick={onClick} aria-pressed={!!on}>{on && <Icon.check size={13} />}{children}</button>;
}

export const Card = ({ title, sub, chip, children, className = "" }) => (
  <section className={`adm-card st-card ${className}`}>
    <div className="st-hd"><div><h3>{title}</h3>{sub && <div className="sub">{sub}</div>}</div>{chip}</div>
    {children}
  </section>
);
