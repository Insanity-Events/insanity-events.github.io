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
  const active = event.signups.filter((s) => s.status !== "absent" && !s.bench);
  const by = { tank: 0, heal: 0, dps: 0 };
  active.forEach((s) => {if (by[s.role] != null) by[s.role]++;});
  return { by, total: active.length, bench: event.signups.filter((s) => s.bench).length };
}

// Ligne /inv pour le jeu : Pseudo-Royaume. Le royaume perd ses espaces et ses tirets,
// les apostrophes sont conservées (Arak-arahm → Arakarahm, Cho'gall → Cho'gall).
function invLine(s) {
  const realm = (s.realm || "").replace(/[\s-]+/g, "");
  return "/inv " + s.pseudo + (realm ? "-" + realm : "");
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
  const { by, total, bench } = rosterCounts(event);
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
          <span className="er-total">{total}{event.cap ? `/${event.cap}` : ""}{bench ? ` +${bench} rempl.` : ""}</span>
        </div>
      </div>
    </button>);

}

// ---- JcJ : factions et groupes ----
const FACTION_COLORS = { Alliance: "#4A8FE7", Horde: "#D8434A" };

// faction = null → tous les joueurs (arènes)
function sideCount(event, faction) {
  return event.signups.filter((s) => s.status !== "absent" && !s.bench && (!faction || s.faction === faction));
}
function sideBench(event, faction) {
  return event.signups.filter((s) => s.bench && (!faction || s.faction === faction));
}
function pvpSides(event) {
  const mode = window.pvpRule(event).mode;
  if (mode === "arene") return [null];
  if (mode === "solo") return [event.faction || "Alliance"];
  return ["Alliance", "Horde"];
}

function FactionChips({ event }) {
  return (
    <>
      {pvpSides(event).map((f) => {
        const r = window.pvpRule(event, sideCount(event, f).length + sideBench(event, f).length);
        const col = f ? FACTION_COLORS[f] : "#C19BFF";
        return (
          <span key={f || "all"} className="role-chip" style={{ color: col, borderColor: col + "44" }}>
            {f ? (f === "Alliance" ? "A " : "H ") + sideCount(event, f).length + (r.unlimited ? "" : "/" + r.perSide) : r.groups + " équipe" + (r.groups > 1 ? "s" : "")}
          </span>);
      })}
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

function PvpSide({ event, faction }) {
  const list = sideCount(event, faction);
  const benchList = sideBench(event, faction);
  const r = window.pvpRule(event, list.length + benchList.length);
  const { groups, reserve } = buildGroups(list, r);
  const col = faction ? FACTION_COLORS[faction] : "#C19BFF";
  const groupWord = r.mode === "arene" ? "Équipe" : "Groupe";
  const healCount = list.filter((s) => s.role === "heal").length;
  return (
    <div className="pvp-side" style={{ borderColor: col + "55" }}>
      <div className="pvp-side-head" style={{ color: col }}>
        <span className="pvp-side-name">{faction || "Équipes (factions mélangées)"}</span>
        <span className="pvp-side-count">{list.length}{r.unlimited ? "" : "/" + r.perSide}</span>
        <span className="pvp-side-heals" title="Soigneurs (1 par groupe)">✚ {healCount}/{r.heals}</span>
      </div>
      <div className={"pvp-groups" + (r.groups > 4 ? " many" : "")}>
        {groups.map((g, i) =>
        <div key={i} className="pvp-group">
            <div className="pvp-group-title">{groupWord} {i + 1}</div>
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
      {benchList.length > 0 &&
      <div className="pvp-reserve bench"><span className="absent-label">Remplaçants</span>{benchList.map((s, i) => <RosterMember key={s.id} s={s} dim rank={i + 1} />)}</div>
      }
    </div>);
}

function PvpRoster({ event, canManage }) {
  const r = window.pvpRule(event);
  const sides = pvpSides(event);
  const absents = event.signups.filter((s) => s.status === "absent");
  const rule = r.mode === "arene" ? "Équipes de " + r.groupSize + " · factions mélangées · pas de tank · 1 soigneur max par équipe" :
  r.mode === "solo" ? "Entraînement contre l'IA · réservé à la faction " + (event.faction || "?") + " · " + r.perSide + " joueurs · pas de tank · 1 soigneur par groupe de " + r.groupSize :
  "Pas de tank · 1 soigneur par groupe de " + r.groupSize + " · " + (r.unlimited ? "nombre de joueurs illimité" : r.perSide + " joueurs par faction");
  return (
    <div className="roster">
      <div className="pvp-rule">{rule}</div>
      <div className={"pvp-sides" + (sides.length === 1 ? " single" : "")}>
        {sides.map((f) => <PvpSide key={f || "all"} event={event} faction={f} />)}
      </div>
      {absents.length > 0 &&
      <div className="absent-row">
          <span className="absent-label">Absents</span>
          {absents.map((s) => <span key={s.id} className={"absent-name" + (s.mine ? " mine" : "")}>{s.pseudo}</span>)}
        </div>
      }
      {canManage &&
      <div className={"inv-sides" + (sides.length === 1 ? " single" : "")}>
          {sides.map((f) => <InvBlock key={f || "all"} title={"Invitations" + (f ? " " + f : "")} list={sideCount(event, f)} color={f ? FACTION_COLORS[f] : "var(--gold)"} />)}
        </div>
      }
    </div>);
}

// ---- Bloc /inv (organisateurs) ----
function InvBlock({ title, list, color }) {
  const [copied, setCopied] = useState(false);
  if (!list.length) return null;
  const text = list.map(invLine).join("\n");
  const missing = list.filter((s) => !s.realm).length;
  function copy() {
    const done = () => {setCopied(true);setTimeout(() => setCopied(false), 1800);};
    try {navigator.clipboard.writeText(text).then(done, () => {});} catch (e) {}
  }
  return (
    <div className="inv-block">
      <div className="inv-head">
        <span style={{ color }}>{title}</span>
        <button type="button" className="oi-btn" onClick={copy}>{copied ? "Copié ✓" : "Copier"}</button>
      </div>
      <pre className="inv-text">{text}</pre>
      {missing > 0 && <div className="inv-warn">{missing} personnage{missing > 1 ? "s" : ""} sans royaume renseigné.</div>}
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

function RosterMember({ s, dim, rank }) {
  const c = window.CLASSES[s.cls];
  return (
    <div className={"rmember" + (dim ? " dim" : "") + (s.mine ? " mine" : "")} title={s.race + " · " + s.cls + (s.realm ? " · " + s.realm : "") + (s.comment ? "\n« " + s.comment + " »" : "")}>
      {rank && <span className="rm-rank">{rank}</span>}
      <ClassDot cls={s.cls} />
      <span className="rm-name" style={{ color: c ? c.color : "#ccc" }}>{s.pseudo}</span>
      {s.comment && <span className="rm-comment" title={s.comment}>💬</span>}
      <span className="rm-spec">{s.spec}</span>
    </div>);

}

// ---- Donjon : groupes de 5 (1 tank, 1 soigneur, 3 DPS), ajoutés automatiquement ----
function DungeonRoster({ event, canManage }) {
  const order = (a, b) => (a.status === b.status ? 0 : a.status === "confirmed" ? -1 : 1);
  const list = event.signups.filter((s) => s.status !== "absent");
  const tanks = list.filter((s) => s.role === "tank").sort(order);
  const heals = list.filter((s) => s.role === "heal").sort(order);
  const dps = list.filter((s) => s.role === "dps").sort(order);
  const n = Math.max(1, tanks.length, heals.length, Math.ceil(dps.length / 3));
  const groups = Array.from({ length: n }, (_, i) => ({ tank: tanks[i], heal: heals[i], dps: dps.slice(i * 3, i * 3 + 3) }));
  const absents = event.signups.filter((s) => s.status === "absent");
  const slot = (role, k) => <div key={k} className="pvp-slot" style={{ color: window.ROLES[role].color }}>{window.ROLES[role].glyph} {window.ROLES[role].label}</div>;
  return (
    <div className="roster">
      <div className="pvp-rule">Groupes de 5 : 1 tank, 1 soigneur, 3 DPS · factions mélangées · un groupe est ajouté automatiquement quand le précédent est plein</div>
      <div className="dungeon-groups">
        {groups.map((g, i) => {
          const complete = g.tank && g.heal && g.dps.length === 3;
          return (
            <div key={i} className={"pvp-group" + (complete ? " complete" : "")}>
              <div className="pvp-group-title">Groupe {i + 1}{complete ? " · complet" : ""}</div>
              {g.tank ? <RosterMember s={g.tank} dim={g.tank.status === "tentative"} /> : slot("tank", "t")}
              {g.heal ? <RosterMember s={g.heal} dim={g.heal.status === "tentative"} /> : slot("heal", "h")}
              {g.dps.map((m) => <RosterMember key={m.id} s={m} dim={m.status === "tentative"} />)}
              {Array.from({ length: 3 - g.dps.length }, (_, k) => slot("dps", "d" + k))}
            </div>);
        })}
      </div>
      {absents.length > 0 &&
      <div className="absent-row">
          <span className="absent-label">Absents</span>
          {absents.map((s) => <span key={s.id} className={"absent-name" + (s.mine ? " mine" : "")}>{s.pseudo}</span>)}
        </div>
      }
      {canManage && <InvBlock title="Invitations" list={list} color="var(--gold)" />}
    </div>);
}

function RosterView({ event, canManage }) {
  if (event.type === "pvp") return <PvpRoster event={event} canManage={canManage} />;
  if (event.type === "mythic") return <DungeonRoster event={event} canManage={canManage} />;
  const roles = ["tank", "heal", "dps"];
  const byRole = { tank: [], heal: [], dps: [] };
  const titulaires = event.signups.filter((s) => s.status !== "absent" && !s.bench);
  titulaires.forEach((s) => {if (byRole[s.role]) byRole[s.role].push(s);});
  const bench = event.signups.filter((s) => s.bench);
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
      {bench.length > 0 &&
      <div className="bench-row">
          <span className="absent-label">Remplaçants</span>
          {bench.map((s, i) => <RosterMember key={s.id} s={s} dim rank={i + 1} />)}
        </div>
      }
      {canManage && <InvBlock title="Invitations" list={titulaires} color="var(--gold)" />}
    </div>);

}

// ---- Signup form : un compte peut inscrire plusieurs personnages ----
function SignupForm({ event, me, busy, onAuth, onSubmit, onWithdraw }) {
  const [editId, setEditId] = useState(null);
  useEffect(() => {setEditId(null);}, [event.id]);
  if (!me) {
    return (
      <div className="signup">
        <div className="su-head"><span className="su-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>S'inscrire à l'événement</span></div>
        <window.AuthBox onAuth={onAuth} busy={busy}
        intro="Première inscription ? Choisis un nom de compte et un mot de passe : tu pourras ensuite t'inscrire avec un ou plusieurs de tes personnages et modifier tes inscriptions." />
      </div>);
  }
  const mine = event.signups.filter((s) => s.mine);
  const editing = mine.find((s) => s.id === editId) || null;
  const isPvp = event.type === "pvp";
  const benchRank = (s) => event.signups.filter((x) => x.bench && (!isPvp || x.faction === s.faction)).findIndex((x) => x.id === s.id) + 1;
  const k = event.id + "|" + (editing ? editing.id + editing.charId + editing.spec + editing.status + editing.comment : "new" + mine.length) + "|" + me.characters.length;

  async function withdraw(s) {
    await onWithdraw(s.id);
    if (editId === s.id) setEditId(null);
  }

  return (
    <div className="signup-wrap">
      {mine.length > 0 &&
      <div className="my-signups">
          <div className="su-title" style={{ fontFamily: "\"Hanken Grotesk\"", marginBottom: 10 }}>Mes inscriptions ({mine.length})</div>
          {mine.map((s) => {
          const col = window.CLASSES[s.cls] ? window.CLASSES[s.cls].color : "#ccc";
          const st = window.STATUSES[s.status];
          return (
            <div key={s.id} className={"my-signup" + (editId === s.id ? " editing" : "")}>
                <div className="ms-main">
                  <div className="ms-line">
                    <ClassDot cls={s.cls} /><strong style={{ color: col }}>{s.pseudo}</strong>
                    <span className="ms-spec">{window.ROLES[s.role] ? window.ROLES[s.role].glyph : ""} {s.spec}</span>
                  </div>
                  <div className="ms-line ms-sub">
                    <span style={{ color: st ? st.color : undefined }}>{st ? st.label : s.status}</span>
                    {s.bench && <span className="ms-bench">remplaçant n° {benchRank(s)}</span>}
                    {s.comment && <span className="ms-comment">« {s.comment} »</span>}
                  </div>
                </div>
                <button type="button" className="oi-btn" onClick={() => setEditId(editId === s.id ? null : s.id)}>{editId === s.id ? "Annuler" : "Modifier"}</button>
                <button type="button" className="oi-btn danger" disabled={busy} onClick={() => withdraw(s).catch(() => {})}>Retirer</button>
              </div>);
        })}
          {mine.some((s) => s.bench) && <div className="ms-hint">Un remplaçant passe titulaire automatiquement dès qu'une place se libère.</div>}
        </div>
      }
      <SignupInner key={k} event={event} me={me} mine={mine} editing={editing} busy={busy}
      onSubmit={async (data) => {await onSubmit(editing ? { ...data, inscriptionId: editing.id } : data);setEditId(null);}}
      onCancel={() => setEditId(null)} />
    </div>);
}

function SignupInner({ event, me, mine, editing, busy, onSubmit, onCancel }) {
  const isPvp = event.type === "pvp";
  const takenIds = mine.filter((s) => !editing || s.id !== editing.id).map((s) => s.charId);
  const allowed = (c) => !event.faction || c.faction === event.faction;
  const chars = me.characters;
  const free = chars.filter((c) => !takenIds.includes(c.id) && allowed(c));
  const initialChar = editing ? editing.charId : free.length ? free[0].id : "new";
  const [charId, setCharId] = useState(initialChar);
  const [draft, setDraft] = useState(() => ({ ...window.emptyCharacter(), faction: event.faction || "Alliance" }));
  const startChar = chars.find((c) => c.id === initialChar);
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
  const [spec, setSpec] = useState(editing ? editing.spec : defaultSpec(startChar));
  const [status, setStatus] = useState(editing ? editing.status : "confirmed");
  const [comment, setComment] = useState(editing ? editing.comment || "" : "");
  const [err, setErr] = useState("");

  const isNew = charId === "new";
  const char = chars.find((c) => c.id === charId);
  const cls = isNew ? draft.cls : char ? char.cls : "";
  const curSpec = isNew ? draft.spec : spec;
  const clsDef = cls ? window.CLASSES[cls] : null;
  const role = clsDef && curSpec ? (clsDef.specs.find((s) => s.name === curSpec) || {}).role : null;
  const faction = isNew ? draft.faction : char ? char.faction : "";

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
    if (event.faction && faction !== event.faction) return setErr("Cet événement est réservé à la faction " + event.faction + ".");
    setErr("");
    try {
      await onSubmit({ persoId: isNew ? undefined : charId, perso: isNew ? { ...draft, name: draft.name.trim() } : undefined,
        spe: curSpec, role, statut: status, commentaire: comment.trim() });
      if (!editing) {setComment("");}
    } catch (ex) {setErr(ex.message);}
  }

  const title = editing ? "Modifier l'inscription de " + editing.pseudo : mine.length ? "Inscrire un autre personnage" : "S'inscrire à l'événement";

  return (
    <form className="signup" onSubmit={submit}>
      <div className="su-head">
        <span className="su-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>{title}</span>
        {editing && <button type="button" className="su-withdraw" onClick={onCancel}>Annuler</button>}
      </div>

      {event.faction && <div className="pvp-info">Événement réservé à la faction <strong style={{ color: FACTION_COLORS[event.faction] }}>{event.faction}</strong>.</div>}

      <div className="field">
        <span className="field-label">Personnage</span>
        <div className="char-pick">
          {chars.map((c) => {
            const col = window.CLASSES[c.cls] ? window.CLASSES[c.cls].color : "#ccc";
            const taken = takenIds.includes(c.id);
            const blocked = !allowed(c);
            return (
              <button type="button" key={c.id} className={"char-pill" + (charId === c.id ? " on" : "")} disabled={taken || blocked}
              title={taken ? "Déjà inscrit" : blocked ? "Réservé à la faction " + event.faction : ""}
              style={charId === c.id ? { borderColor: col, background: col + "22" } : {}} onClick={() => pick(c.id)}>
                <ClassDot cls={c.cls} /><span style={{ color: col }}>{c.name}</span>{taken && <span className="cp-tag">inscrit</span>}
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

      {char && !char.realm && <div className="pvp-info">Royaume non renseigné pour ce personnage : ajoute-le dans « Mon compte » pour que l'organisateur puisse t'inviter.</div>}
      {isPvp ? <PvpSignupInfo event={event} faction={faction} role={role} mySignup={editing} /> :
      !editing && event.cap > 0 && window.rosterCounts(event).total >= event.cap &&
      <div className="pvp-info warn">L'événement est complet : tu seras inscrit comme <strong>remplaçant</strong>.</div>}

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

      <label className="field">
        <span className="field-label">Commentaire (facultatif)</span>
        <input className="inp" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={140} placeholder="Ex : j'arrive vers 21h15, je peux tank si besoin…" />
      </label>

      {role && <div className="role-preview">Rôle : <strong style={{ color: window.ROLES[role].color }}>{window.ROLES[role].glyph} {window.ROLES[role].label}</strong></div>}
      {err && <div className="form-err">{err}</div>}

      <button type="submit" className="btn-primary" disabled={busy}>{busy ? "Enregistrement…" : editing ? "Mettre à jour" : "Confirmer l'inscription"}</button>
    </form>);
}

function PvpSignupInfo({ event, faction, role, mySignup }) {
  if (!faction) return null;
  const mode = window.pvpRule(event).mode;
  if (mode === "solo" && event.faction && faction !== event.faction) {
    return <div className="pvp-info warn">Cet entraînement est réservé à la faction <strong style={{ color: FACTION_COLORS[event.faction] }}>{event.faction}</strong> : choisis un personnage {event.faction}.</div>;
  }
  if (mode === "arene") faction = null;
  const others = sideCount(event, faction).filter((s) => !mySignup || s.id !== mySignup.id);
  const r = window.pvpRule(event, others.length + sideBench(event, faction).length + 1);
  const heals = others.filter((s) => s.role === "heal").length;
  const full = !r.unlimited && others.length >= r.perSide;
  const healsFull = heals >= r.heals;
  if (mySignup && mySignup.bench) return null;
  return (
    <div className={"pvp-info" + (full || role === "heal" && healsFull ? " warn" : "")}>
      <strong style={{ color: faction ? FACTION_COLORS[faction] : "#C19BFF" }}>{faction || "Arène"}</strong> : {others.length}{r.unlimited ? "" : "/" + r.perSide} joueurs{mode === "arene" ? " · " + r.groups + " équipe" + (r.groups > 1 ? "s" : "") : ""} · soigneurs {heals}/{r.heals}
      {full && <div>Ce camp est complet : tu seras inscrit comme remplaçant.</div>}
      {!full && role === "heal" && healsFull && <div>Toutes les places de soigneur sont prises : tu seras remplaçant, ou choisis une spé DPS.</div>}
    </div>);
}

Object.assign(window, {
  Calendar, EventRow, RosterView, SignupForm, TypeTag, RoleChip, ClassDot, CapBar,
  rosterCounts, invLine, fmtLong, fmtShort, parseISO, MONTHS_FR, todayISO
});