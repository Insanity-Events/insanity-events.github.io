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
          {event.type === "pvp" ? <FactionChips event={event} /> :
          <>
              <RoleChip role="tank" count={by.tank} />
              <RoleChip role="heal" count={by.heal} />
              <RoleChip role="dps" count={by.dps} />
            </>}
          <span className="er-total">{total}{event.cap ? `/${event.cap}` : ""}</span>
        </div>
      </div>
    </button>);

}

// ---- JcJ : factions et groupes ----
const FACTION_COLORS = { Alliance: "#4A8FE7", Horde: "#D8434A" };

function sideCount(event, faction) {
  return event.signups.filter((s) => s.status !== "absent" && s.faction === faction);
}

function FactionChips({ event }) {
  const r = window.pvpRule(event);
  return (
    <>
      {["Alliance", "Horde"].map((f) =>
      <span key={f} className="role-chip" style={{ color: FACTION_COLORS[f], borderColor: FACTION_COLORS[f] + "44" }}>
          {f === "Alliance" ? "A" : "H"} {sideCount(event, f).length}/{r.perSide}
        </span>
      )}
    </>);
}

function buildGroups(list, r) {
  const order = (a, b) => (a.status === b.status ? 0 : a.status === "confirmed" ? -1 : 1);
  const heals = list.filter((s) => s.role === "heal").sort(order);
  const others = list.filter((s) => s.role !== "heal").sort(order);
  const groups = Array.from({ length: Math.max(1, r.groups) }, () => ({ heal: null, members: [] }));
  const reserve = [];
  heals.forEach((h, i) => {if (i < groups.length) groups[i].heal = h;else reserve.push(h);});
  // les DPS remplissent d'abord les places DPS, puis les places de soigneur restées libres
  const overflow = [];
  others.forEach((d) => {
    const g = groups.find((x) => x.members.length < r.groupSize - 1);
    if (g) g.members.push(d);else overflow.push(d);
  });
  overflow.forEach((d) => {
    const g = groups.find((x) => !x.heal && x.members.length < r.groupSize);
    if (g) g.members.push(d);else reserve.push(d);
  });
  return { groups, reserve };
}

function PvpSide({ event, faction, r }) {
  const list = sideCount(event, faction);
  const { groups, reserve } = buildGroups(list, r);
  const col = FACTION_COLORS[faction];
  const healCount = list.filter((s) => s.role === "heal").length;
  return (
    <div className="pvp-side" style={{ borderColor: col + "55" }}>
      <div className="pvp-side-head" style={{ color: col }}>
        <span className="pvp-side-name">{faction}</span>
        <span className="pvp-side-count">{list.length}/{r.perSide}</span>
        <span className="pvp-side-heals" title="Soigneurs (1 par groupe)">✚ {healCount}/{r.heals}</span>
      </div>
      <div className={"pvp-groups" + (r.groups > 4 ? " many" : "")}>
        {groups.map((g, i) =>
        <div key={i} className="pvp-group">
            <div className="pvp-group-title">Groupe {i + 1}</div>
            {g.heal ? <RosterMember s={g.heal} dim={g.heal.status === "tentative"} /> :
          g.members.length < r.groupSize && <div className="pvp-slot heal">✚ soigneur</div>}
            {g.members.map((m) => <RosterMember key={m.id} s={m} dim={m.status === "tentative"} />)}
            {Array.from({ length: Math.max(0, r.groupSize - 1 - g.members.length) }, (_, k) => <div key={k} className="pvp-slot">⚔ DPS</div>)}
          </div>
        )}
      </div>
      {reserve.length > 0 &&
      <div className="pvp-reserve"><span className="absent-label">Hors groupes</span>{reserve.map((s) => <RosterMember key={s.id} s={s} dim />)}</div>
      }
    </div>);
}

function PvpRoster({ event }) {
  const r = window.pvpRule(event);
  const absents = event.signups.filter((s) => s.status === "absent");
  return (
    <div className="roster">
      <div className="pvp-rule">Pas de tank · 1 soigneur par groupe de {r.groupSize} · {r.perSide} joueurs par faction</div>
      <div className="pvp-sides">
        <PvpSide event={event} faction="Alliance" r={r} />
        <PvpSide event={event} faction="Horde" r={r} />
      </div>
      {absents.length > 0 &&
      <div className="absent-row">
          <span className="absent-label">Absents</span>
          {absents.map((s) => <span key={s.id} className={"absent-name" + (s.mine ? " mine" : "")}>{s.pseudo}</span>)}
        </div>
      }
    </div>);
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
  if (event.type === "pvp") return <PvpRoster event={event} />;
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
  const isPvp = event.type === "pvp";
  // en JcJ, une spé tank n'est pas proposée : on prend la première spé non-tank
  function defaultSpec(c) {
    if (!c || !window.CLASSES[c.cls]) return c ? c.spec : "";
    const def = window.CLASSES[c.cls].specs.find((x) => x.name === c.spec);
    if (isPvp && def && def.role === "tank") {
      const alt = window.CLASSES[c.cls].specs.find((x) => x.role !== "tank");
      return alt ? alt.name : "";
    }
    return c.spec;
  }
  const [spec, setSpec] = useState(mySignup ? mySignup.spec : defaultSpec(startChar));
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
    if (c) setSpec(defaultSpec(c));
  }

  async function submit(e) {
    e.preventDefault();
    if (isNew) {const m = window.validateCharacter(draft);if (m) return setErr(m);} else
    if (!char) return setErr("Choisis un personnage.");else
    if (!spec) return setErr("Choisis une spécialisation.");
    if (!role) return setErr("Choisis une spécialisation.");
    if (isPvp && role === "tank") return setErr("Pas de tank en JcJ : choisis une spécialisation soigneur ou DPS pour cet événement.");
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
          <window.SpecPicker cls={char.cls} value={spec} onChange={setSpec} noTank={isPvp} />
        </div>
      }

      {isPvp && <PvpSignupInfo event={event} faction={isNew ? draft.faction : char ? char.faction : ""} role={role} mySignup={mySignup} />}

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

function PvpSignupInfo({ event, faction, role, mySignup }) {
  if (!faction) return null;
  const r = window.pvpRule(event);
  const others = sideCount(event, faction).filter((s) => !s.mine);
  const heals = others.filter((s) => s.role === "heal").length;
  const full = others.length >= r.perSide;
  const healsFull = heals >= r.heals;
  return (
    <div className={"pvp-info" + (full || role === "heal" && healsFull ? " warn" : "")}>
      <strong style={{ color: FACTION_COLORS[faction] }}>{faction}</strong> : {others.length}/{r.perSide} places prises · soigneurs {heals}/{r.heals}
      {full && <div>Ce camp est complet : seule une inscription « Absent » est possible.</div>}
      {!full && role === "heal" && healsFull && <div>Plus de place de soigneur dans ce camp : choisis une spé DPS.</div>}
    </div>);
}

Object.assign(window, {
  Calendar, EventRow, RosterView, SignupForm, TypeTag, RoleChip, ClassDot, CapBar,
  rosterCounts, fmtLong, fmtShort, parseISO, MONTHS_FR, todayISO
});