// components.jsx — shared UI for the member experience
const { useState, useMemo, useEffect, useRef } = React;

const MONTHS_FR = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const WEEKDAYS_FR = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

function parseISO(iso) {const [y, m, d] = iso.split("-").map(Number);return new Date(y, m - 1, d);}
function fmtLong(iso) {const d = parseISO(iso);const wd = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"][d.getDay()];return `${wd} ${d.getDate()} ${MONTHS_FR[d.getMonth()]}`;}
function fmtShort(iso) {const d = parseISO(iso);return `${d.getDate()} ${MONTHS_FR[d.getMonth()].slice(0, 4)}.`;}
function todayISO() {const d = new Date();return window.isoDate(d);}

// roster counts ------------------------------------------------
function rosterCounts(event) {
  const active = event.signups.filter((s) => s.status !== "absent");
  const by = { tank: 0, heal: 0, dps: 0 };
  active.forEach((s) => {if (by[s.role] != null) by[s.role]++;});
  return { by, total: active.length };
}

// ---- atoms ----
function ClassDot({ cls, size = 10 }) {
  const c = window.CLASSES[cls];
  return <span className="cls-dot" style={{ width: size, height: size, background: c ? c.color : "#888" }}></span>;
}

function TypeTag({ type, small }) {
  const t = window.EVENT_TYPES[type];
  return <span className={"type-tag" + (small ? " sm" : "")} style={{ color: t.accent, borderColor: t.color + "66", background: t.color + "1A" }}>{t.label}</span>;
}

function RoleChip({ role, count }) {
  const r = window.ROLES[role];
  return (
    <span className="role-chip" style={{ color: r.color, borderColor: r.color + "44" }}>
      <span className="role-glyph">{r.glyph}</span>{count}
    </span>);

}

function CapBar({ count, cap }) {
  const pct = cap ? Math.min(100, Math.round(count / cap * 100)) : 0;
  const full = cap && count >= cap;
  return (
    <div className="capbar" title={`${count}/${cap || "∞"} inscrits`}>
      <div className="capbar-track"><div className="capbar-fill" style={{ width: pct + "%", background: full ? "#E5484D" : "var(--gold)" }}></div></div>
      <span className="capbar-num">{count}{cap ? `/${cap}` : ""}</span>
    </div>);

}

// ---- Calendar ----
function Calendar({ events, month, onMonth, selectedDate, onSelectDate }) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const startWd = (first.getDay() + 6) % 7; // monday-first
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const byDate = useMemo(() => {
    const m = {};
    events.forEach((e) => {(m[e.date] = m[e.date] || []).push(e);});
    return m;
  }, [events]);

  const cells = [];
  for (let i = 0; i < startWd; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const today = todayISO();

  return (
    <div className="cal">
      <div className="cal-head">
        <div className="cal-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>{MONTHS_FR[month.getMonth()]} <span className="cal-year">{month.getFullYear()}</span></div>
        <div className="cal-nav">
          <button className="iconbtn" onClick={() => onMonth(-1)} aria-label="Mois précédent">‹</button>
          <button className="iconbtn" onClick={() => onMonth(0)}>Aujourd'hui</button>
          <button className="iconbtn" onClick={() => onMonth(1)} aria-label="Mois suivant">›</button>
        </div>
      </div>
      <div className="cal-grid cal-wd">
        {WEEKDAYS_FR.map((w) => <div key={w} className="cal-wdcell">{w}</div>)}
      </div>
      <div className="cal-grid">
        {cells.map((d, i) => {
          if (d == null) return <div key={i} className="cal-cell empty"></div>;
          const iso = window.isoDate(new Date(month.getFullYear(), month.getMonth(), d));
          const evs = byDate[iso] || [];
          const isToday = iso === today;
          const isSel = iso === selectedDate;
          return (
            <button key={i} className={"cal-cell" + (isToday ? " today" : "") + (isSel ? " sel" : "") + (evs.length ? " has" : "")}
            onClick={() => onSelectDate(iso)}>
              <span className="cal-num">{d}</span>
              <span className="cal-dots">
                {evs.slice(0, 4).map((e) => <span key={e.id} className="cal-dot" style={{ background: window.EVENT_TYPES[e.type].accent }}></span>)}
              </span>
            </button>);

        })}
      </div>
    </div>);

}

// ---- Event list item ----
function EventRow({ event, active, onClick }) {
  const { by, total } = rosterCounts(event);
  const t = window.EVENT_TYPES[event.type];
  return (
    <button className={"event-row" + (active ? " active" : "")} onClick={onClick}>
      <div className="er-spine" style={{ background: t.color }}></div>
      <div className="er-main">
        <div className="er-top">
          <TypeTag type={event.type} small />
          <span className="er-date">{fmtShort(event.date)} · {event.time}</span>
        </div>
        <div className="er-title">{event.title}</div>
        <div className="er-roles">
          <RoleChip role="tank" count={by.tank} />
          <RoleChip role="heal" count={by.heal} />
          <RoleChip role="dps" count={by.dps} />
          <span className="er-total">{total}{event.cap ? `/${event.cap}` : ""}</span>
        </div>
      </div>
    </button>);

}

// ---- Roster grouped by role ----
function RosterColumn({ role, signups }) {
  const r = window.ROLES[role];
  const confirmed = signups.filter((s) => s.status === "confirmed");
  const tentative = signups.filter((s) => s.status === "tentative");
  return (
    <div className="roster-col">
      <div className="rc-head" style={{ color: r.color }}>
        <span className="rc-glyph" style={{ borderColor: r.color + "55" }}>{r.glyph}</span>
        <span className="rc-label">{r.label}</span>
        <span className="rc-count" style={{ background: r.color + "22", color: r.color }}>{confirmed.length}</span>
      </div>
      <div className="rc-list">
        {confirmed.map((s) => <RosterMember key={s.id} s={s} />)}
        {tentative.length > 0 && <div className="rc-divider">Incertain</div>}
        {tentative.map((s) => <RosterMember key={s.id} s={s} dim />)}
        {confirmed.length === 0 && tentative.length === 0 && <div className="rc-empty">—</div>}
      </div>
    </div>);

}

function RosterMember({ s, dim }) {
  const c = window.CLASSES[s.cls];
  return (
    <div className={"rmember" + (dim ? " dim" : "") + (s.mine ? " mine" : "")} title={s.race + " · " + s.cls}>
      <ClassDot cls={s.cls} />
      <span className="rm-name" style={{ color: c ? c.color : "#ccc" }}>{s.pseudo}</span>
      <span className="rm-spec">{s.spec}</span>
    </div>);

}

function RosterView({ event }) {
  const roles = ["tank", "heal", "dps"];
  const byRole = { tank: [], heal: [], dps: [] };
  event.signups.filter((s) => s.status !== "absent").forEach((s) => {if (byRole[s.role]) byRole[s.role].push(s);});
  const absents = event.signups.filter((s) => s.status === "absent");
  return (
    <div className="roster">
      <div className="roster-grid">
        {roles.map((r) => <RosterColumn key={r} role={r} signups={byRole[r]} />)}
      </div>
      {absents.length > 0 &&
      <div className="absent-row">
          <span className="absent-label">Absents</span>
          {absents.map((s) => <span key={s.id} className={"absent-name" + (s.mine ? " mine" : "")}>{s.pseudo}</span>)}
        </div>
      }
    </div>);

}

// ---- Signup form ----
function SignupForm({ event, me, mySignup, busy, onAuth, onSubmit, onWithdraw }) {
  if (!me) {
    return (
      <div className="signup">
        <div className="su-head"><span className="su-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>S'inscrire à l'événement</span></div>
        <window.AuthBox onAuth={onAuth} busy={busy}
        intro="Première inscription ? Choisis un nom de compte et un mot de passe : tu pourras ensuite t'inscrire avec n'importe lequel de tes personnages et modifier tes inscriptions." />
      </div>);
  }
  const k = event.id + "|" + (mySignup ? mySignup.id + mySignup.charId + mySignup.spec + mySignup.status : "none") + "|" + me.characters.length;
  return <SignupInner key={k} event={event} me={me} mySignup={mySignup} busy={busy} onSubmit={onSubmit} onWithdraw={onWithdraw} />;
}

function SignupInner({ event, me, mySignup, busy, onSubmit, onWithdraw }) {
  const chars = me.characters;
  const initialChar = mySignup ? mySignup.charId : chars.length ? chars[0].id : "new";
  const [charId, setCharId] = useState(initialChar);
  const [draft, setDraft] = useState(window.emptyCharacter());
  const startChar = chars.find((c) => c.id === initialChar);
  const [spec, setSpec] = useState(mySignup ? mySignup.spec : startChar ? startChar.spec : "");
  const [status, setStatus] = useState(mySignup ? mySignup.status : "confirmed");
  const [err, setErr] = useState("");

  const isNew = charId === "new";
  const char = chars.find((c) => c.id === charId);
  const cls = isNew ? draft.cls : char ? char.cls : "";
  const curSpec = isNew ? draft.spec : spec;
  const clsDef = cls ? window.CLASSES[cls] : null;
  const role = clsDef && curSpec ? (clsDef.specs.find((s) => s.name === curSpec) || {}).role : null;

  function pick(id) {
    setCharId(id);setErr("");
    const c = chars.find((x) => x.id === id);
    if (c) setSpec(c.spec);
  }

  async function submit(e) {
    e.preventDefault();
    if (isNew) {const m = window.validateCharacter(draft);if (m) return setErr(m);} else
    if (!char) return setErr("Choisis un personnage.");else
    if (!spec) return setErr("Choisis une spécialisation.");
    if (!role) return setErr("Choisis une spécialisation.");
    setErr("");
    try {
      await onSubmit({ persoId: isNew ? undefined : charId, perso: isNew ? { ...draft, name: draft.name.trim() } : undefined, spe: curSpec, role, statut: status });
    } catch (ex) {setErr(ex.message);}
  }

  return (
    <form className="signup" onSubmit={submit}>
      <div className="su-head">
        <span className="su-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>{mySignup ? "Modifier mon inscription" : "S'inscrire à l'événement"}</span>
        {mySignup && <button type="button" className="su-withdraw" disabled={busy} onClick={() => onWithdraw().catch((ex) => setErr(ex.message))}>Se désinscrire</button>}
      </div>

      <div className="field">
        <span className="field-label">Personnage</span>
        <div className="char-pick">
          {chars.map((c) => {
            const col = window.CLASSES[c.cls] ? window.CLASSES[c.cls].color : "#ccc";
            return (
              <button type="button" key={c.id} className={"char-pill" + (charId === c.id ? " on" : "")}
              style={charId === c.id ? { borderColor: col, background: col + "22" } : {}} onClick={() => pick(c.id)}>
                <ClassDot cls={c.cls} /><span style={{ color: col }}>{c.name}</span>
              </button>);
          })}
          <button type="button" className={"char-pill add" + (isNew ? " on" : "")} onClick={() => pick("new")}>+ Nouveau personnage</button>
        </div>
      </div>

      {isNew ?
      <window.CharacterFields value={draft} onChange={setDraft} /> :
      char &&
      <div className="field">
          <span className="field-label">Spécialisation pour cet événement</span>
          <window.SpecPicker cls={char.cls} value={spec} onChange={setSpec} />
        </div>
      }

      <div className="field">
        <span className="field-label">Présence</span>
        <div className="seg seg-status">
          {Object.entries(window.STATUSES).map(([k, v]) =>
          <button type="button" key={k} className={"seg-btn" + (status === k ? " on" : "")}
          style={status === k ? { borderColor: v.color, color: v.color, background: v.color + "1A" } : {}}
          onClick={() => setStatus(k)}>{v.label}</button>
          )}
        </div>
      </div>

      {role && <div className="role-preview">Rôle : <strong style={{ color: window.ROLES[role].color }}>{window.ROLES[role].glyph} {window.ROLES[role].label}</strong></div>}
      {err && <div className="form-err">{err}</div>}

      <button type="submit" className="btn-primary" disabled={busy}>{busy ? "Enregistrement…" : mySignup ? "Mettre à jour" : "Confirmer l'inscription"}</button>
    </form>);
}

Object.assign(window, {
  Calendar, EventRow, RosterView, SignupForm, TypeTag, RoleChip, ClassDot, CapBar,
  rosterCounts, fmtLong, fmtShort, parseISO, MONTHS_FR, todayISO
});