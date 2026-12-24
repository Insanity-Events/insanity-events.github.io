// components.jsx — shared UI for the member experience
const { useState, useMemo, useEffect, useRef } = React;

const MONTHS_FR = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const WEEKDAYS_FR = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const JOURS_COURTS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];

function parseISO(iso) {const [y, m, d] = iso.split("-").map(Number);return new Date(y, m - 1, d);}
function fmtLong(iso, an) {const d = parseISO(iso);const wd = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"][d.getDay()];return `${wd} ${d.getDate()} ${MONTHS_FR[d.getMonth()]}` + (an ? " " + d.getFullYear() : "");}
function fmtHours(e) {
  if (e.endDate && e.endDate !== e.date && e.endTime) {
    const lendemain = window.isoDate(new Date(parseISO(e.date).getTime() + 86400000)) === e.endDate && e.endTime < e.time;
    // sur plusieurs jours : l'année est toujours précisée
    return lendemain ? e.time + " – " + e.endTime : e.time + " → " + fmtShort(e.endDate, true) + " · " + e.endTime;
  }
  return e.endTime ? e.time + " – " + e.endTime : e.time;
}
// Événement sur plusieurs jours (hors simple passage de minuit)
function multiJours(e) {return lastDay(e) !== e.date;}
// « sam. 5 déc. 2026 · 21:00 → dim. 31 janv. 2027 · 23:00 » ou « ven. 12 déc. · 21:00 → 23:00 »
function fmtPeriode(e) {
  const jour = (iso, an) => {const d = parseISO(iso);return JOURS_COURTS[d.getDay()] + " " + fmtShort(iso, an);};
  if (multiJours(e)) return jour(e.date, true) + " · " + e.time + " → " + jour(lastDay(e), true) + (e.endTime ? " · " + e.endTime : "");
  return jour(e.date) + " · " + e.time + (e.endTime ? " → " + e.endTime : "");
}
// L'événement occupe-t-il ce jour ? (événements sur plusieurs jours)
function covers(e, iso) {
  const fin = e.endDate && e.endDate > e.date && !(e.endTime && e.endTime < e.time && window.isoDate(new Date(parseISO(e.date).getTime() + 86400000)) === e.endDate) ? e.endDate : e.date;
  return iso >= e.date && iso <= fin;
}
function lastDay(e) {
  return e.endDate && e.endDate > e.date && !(e.endTime && e.endTime < e.time && window.isoDate(new Date(parseISO(e.date).getTime() + 86400000)) === e.endDate) ? e.endDate : e.date;
}
// abréviations françaises usuelles des mois
const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
function fmtShort(iso, an) {const d = parseISO(iso);return `${d.getDate()} ${MOIS_COURTS[d.getMonth()]}` + (an ? " " + d.getFullYear() : "");}
function todayISO() {const d = new Date();return window.isoDate(d);}

// roster counts ------------------------------------------------
function rosterCounts(event) {
  const active = event.signups.filter((s) => (event.type === "pvp" ? s.status === "confirmed" : s.status !== "absent") && !s.bench);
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

// Icône du rôle (tank / soigneur / DPS) affichée dans les groupes à la place de la spécialisation
// Couronne jaune : chef de groupe désigné par l'organisateur
function LeaderCrown() {
  return (
    <span className="rm-leader" title="Chef de groupe" aria-label="Chef de groupe" role="img">
      <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M3 7.5l4.6 3.6L12 4.5l4.4 6.6L21 7.5l-1.9 10.2H4.9L3 7.5zm2 11.7h14v1.8H5v-1.8z" /></svg>
    </span>);
}

function RoleIcon({ role, spec }) {
  const r = window.ROLES[role];
  if (!r) return <span className="rm-spec">{spec}</span>;
  const label = r.label + (spec ? " — " + spec : "");
  return <span className="rm-role" style={{ color: r.color, borderColor: r.color + "55", background: r.color + "1A" }} title={label} aria-label={label} role="img">{r.glyph}</span>;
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

// ---- Calendrier : vue semaine, mois ou année ----
const ECHELLES_CAL = [["semaine", "Semaine"], ["mois", "Mois"], ["annee", "Année"]];
function ajoutJours(iso, n) {const d = parseISO(iso);d.setDate(d.getDate() + n);return window.isoDate(d);}
function lundiDe(iso) {const d = parseISO(iso);return ajoutJours(iso, -((d.getDay() + 6) % 7));}
// Couloirs : un événement garde la même ligne sur tous ses jours
function couloirs(events) {
  const tri = [...events].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const fins = [], res = {};
  tri.forEach((e) => {
    let l = fins.findIndex((f) => f < e.date);
    if (l < 0) {l = fins.length;fins.push("");}
    fins[l] = lastDay(e);res[e.id] = l;
  });
  return res;
}
const triEv = (a, b) => (a.date + a.time).localeCompare(b.date + b.time);

function CalendarView({ events, scale, onScale, anchor, onAnchor, onOpen, mode, onMode }) {
  const today = todayISO();
  const a = parseISO(anchor);
  function deplacer(dir) {
    if (dir === 0) return onAnchor(today);
    if (scale === "semaine") return onAnchor(ajoutJours(anchor, 7 * dir));
    if (scale === "annee") return onAnchor(window.isoDate(new Date(a.getFullYear() + dir, a.getMonth(), 1)));
    onAnchor(window.isoDate(new Date(a.getFullYear(), a.getMonth() + dir, 1)));
  }
  let titre;
  if (scale === "semaine") {
    const l = lundiDe(anchor), d = ajoutJours(l, 6);
    const pl = parseISO(l), pd = parseISO(d);
    titre = "Semaine du " + pl.getDate() + (pl.getMonth() !== pd.getMonth() ? " " + MOIS_COURTS[pl.getMonth()] : "") + (pl.getFullYear() !== pd.getFullYear() ? " " + pl.getFullYear() : "") + " au " + fmtShort(d, true);
  } else if (scale === "annee") titre = String(a.getFullYear());else
  titre = MONTHS_FR[a.getMonth()] + " " + a.getFullYear();
  const unite = scale === "semaine" ? "Semaine" : scale === "annee" ? "Année" : "Mois";
  return (
    <div className={"calv calv-" + scale}>
      <div className="calv-head">
        <div className="calv-nav">
          <button type="button" className="iconbtn" onClick={() => deplacer(-1)} aria-label={unite + " précédent" + (scale === "semaine" || scale === "annee" ? "e" : "")}>‹</button>
          <button type="button" className="iconbtn" onClick={() => deplacer(0)}>Aujourd'hui</button>
          <button type="button" className="iconbtn" onClick={() => deplacer(1)} aria-label={unite + " suivant" + (scale === "semaine" || scale === "annee" ? "e" : "")}>›</button>
          <h2 className="calv-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>{titre}</h2>
        </div>
        <div className="calv-tools">
          <div className="seg calv-scale" role="group" aria-label="Échelle du calendrier">
            {ECHELLES_CAL.map(([k, l]) => <button key={k} type="button" className={"seg-btn" + (scale === k ? " on" : "")} onClick={() => onScale(k)}>{l}</button>)}
          </div>
          <ModeSwitch mode={mode} onMode={onMode} />
        </div>
      </div>
      {scale === "semaine" && <CalSemaine events={events} anchor={anchor} today={today} onOpen={onOpen} />}
      {scale === "mois" && <CalMois events={events} anchor={anchor} today={today} onOpen={onOpen} onDay={(iso) => {onAnchor(iso);onScale("semaine");}} />}
      {scale === "annee" && <CalAnnee events={events} year={a.getFullYear()} today={today}
      onMonth={(iso) => {onAnchor(iso);onScale("mois");}} onDay={(iso) => {onAnchor(iso);onScale("semaine");}} />}
      <div className="calv-legend">
        {Object.entries(window.EVENT_TYPES).map(([k, t]) => <span key={k} className="calv-leg"><span className="calv-leg-dot" style={{ background: t.accent }}></span>{t.label}</span>)}
      </div>
    </div>);
}

function CalBarre({ e, iso, avecTitre, onOpen }) {
  const t = window.EVENT_TYPES[e.type] || { accent: "#888", color: "#888" };
  const debut = e.date === iso, fin = lastDay(e) === iso;
  return (
    <button type="button" className={"calv-bar" + (debut ? " debut" : "") + (fin ? " fin" : "") + (e.cancelled ? " annule" : "") + (e.hidden ? " passe" : "")}
    style={{ background: t.color + "33", borderColor: t.accent, color: "var(--text)" }}
    title={e.title + " — " + fmtPeriode(e) + (e.cancelled ? " (annulé)" : "")} onClick={(ev) => {ev.stopPropagation();onOpen(e);}}>
      {avecTitre ? <><span className="calv-bar-time">{debut ? e.time : "…"}</span> {e.title}</> : " "}
    </button>);
}

function CalMois({ events, anchor, today, onOpen, onDay }) {
  const a = parseISO(anchor);
  const premier = window.isoDate(new Date(a.getFullYear(), a.getMonth(), 1));
  const dernier = window.isoDate(new Date(a.getFullYear(), a.getMonth() + 1, 0));
  const debutGrille = lundiDe(premier);
  const semaines = [];
  for (let l = debutGrille; l <= dernier; l = ajoutJours(l, 7)) semaines.push(l);
  const visibles = events.filter((e) => e.date <= ajoutJours(semaines[semaines.length - 1], 6) && lastDay(e) >= debutGrille);
  const lanes = useMemo(() => couloirs(visibles), [events, anchor]);
  const MAX = 3;
  return (
    <div className="calm">
      <div className="calm-wd">{WEEKDAYS_FR.map((w) => <div key={w}>{w}</div>)}</div>
      {semaines.map((l) =>
      <div key={l} className="calm-week">
          {Array.from({ length: 7 }).map((_, k) => {
          const iso = ajoutJours(l, k);
          const dans = iso.slice(0, 7) === premier.slice(0, 7);
          const evs = visibles.filter((e) => covers(e, iso));
          const lignes = [];
          evs.forEach((e) => {if (lanes[e.id] < MAX) lignes[lanes[e.id]] = e;});
          const caches = evs.filter((e) => lanes[e.id] >= MAX).length;
          return (
            <div key={iso} className={"calm-day" + (dans ? "" : " hors") + (iso === today ? " today" : "")} data-iso={iso}>
                <button type="button" className="calm-num" onClick={() => onDay(iso)} title="Voir la semaine">{parseISO(iso).getDate()}</button>
                <div className="calm-bars">
                  {Array.from({ length: Math.min(MAX, lignes.length) }).map((_, i) => lignes[i] ?
                <CalBarre key={i} e={lignes[i]} iso={iso} avecTitre={lignes[i].date === iso || k === 0} onOpen={onOpen} /> :
                <span key={i} className="calv-bar vide"></span>)}
                  {caches > 0 && <button type="button" className="calm-more" onClick={() => onDay(iso)}>+{caches} autre{caches > 1 ? "s" : ""}</button>}
                </div>
              </div>);
        })}
        </div>
      )}
    </div>);
}

function CalSemaine({ events, anchor, today, onOpen }) {
  const l = lundiDe(anchor);
  const jours = Array.from({ length: 7 }).map((_, k) => ajoutJours(l, k));
  return (
    <div className="calw">
      {jours.map((iso, k) => {
        const d = parseISO(iso);
        const evs = events.filter((e) => covers(e, iso)).sort((x, y) => (x.date < iso ? "0" : "1" + x.time).localeCompare(y.date < iso ? "0" : "1" + y.time));
        return (
          <div key={iso} className={"calw-day" + (iso === today ? " today" : "")} data-iso={iso}>
            <div className="calw-head"><span className="calw-wd">{WEEKDAYS_FR[k]}</span><span className="calw-num">{d.getDate()}</span><span className="calw-month">{MOIS_COURTS[d.getMonth()]}</span></div>
            <div className="calw-list">
              {evs.length === 0 && <div className="calw-empty">—</div>}
              {evs.map((e) => {
                const t = window.EVENT_TYPES[e.type] || { color: "#888", accent: "#888" };
                const { total } = rosterCounts(e);
                const suite = e.date < iso, continue_ = lastDay(e) > iso;
                const heure = suite ? continue_ ? "toute la journée" : "→ " + (e.endTime || "fin") : e.time + (e.endTime && !continue_ ? " – " + e.endTime : continue_ ? " →" : "");
                return (
                  <button type="button" key={e.id} className={"calw-ev" + (e.cancelled ? " annule" : "") + (e.hidden ? " passe" : "")} style={{ borderLeftColor: t.accent }}
                  onClick={() => onOpen(e)} title={e.title + " — " + fmtPeriode(e)}>
                    <span className="calw-time">{heure}</span>
                    <span className="calw-title">{e.title}</span>
                    <span className="calw-meta"><TypeTag type={e.type} small /><span>{total}{e.cap ? "/" + e.cap : ""}</span>{e.cancelled && <span className="cancel-badge">Annulé</span>}</span>
                  </button>);
              })}
            </div>
          </div>);
      })}
    </div>);
}

function CalAnnee({ events, year, today, onMonth, onDay }) {
  return (
    <div className="caly">
      {Array.from({ length: 12 }).map((_, m) => {
        const premier = window.isoDate(new Date(year, m, 1));
        const nb = new Date(year, m + 1, 0).getDate();
        const decal = (new Date(year, m, 1).getDay() + 6) % 7;
        const evMois = events.filter((e) => e.date <= window.isoDate(new Date(year, m, nb)) && lastDay(e) >= premier);
        return (
          <div key={m} className="caly-month">
            <button type="button" className="caly-title" onClick={() => onMonth(premier)}>{MONTHS_FR[m]} <span className="caly-count">{evMois.length || ""}</span></button>
            <div className="caly-grid">
              {WEEKDAYS_FR.map((w) => <span key={w} className="caly-wd">{w[0]}</span>)}
              {Array.from({ length: decal }).map((_, i) => <span key={"v" + i}></span>)}
              {Array.from({ length: nb }).map((_, i) => {
                const iso = window.isoDate(new Date(year, m, i + 1));
                const evs = evMois.filter((e) => covers(e, iso));
                return (
                  <button type="button" key={iso} className={"caly-day" + (evs.length ? " has" : "") + (iso === today ? " today" : "")} data-iso={iso}
                  title={evs.length ? evs.map((e) => e.title + " — " + fmtPeriode(e)).join("\n") : undefined} onClick={() => onDay(iso)}>
                    {i + 1}
                    {evs.length > 0 && <span className="caly-marks">{evs.slice(0, 3).map((e) => <span key={e.id} style={{ background: (window.EVENT_TYPES[e.type] || {}).accent }}></span>)}</span>}
                  </button>);
              })}
            </div>
          </div>);
      })}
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
          <span className="er-date">{fmtShort(event.date, multiJours(event))} · {fmtHours(event)}</span>
        </div>
        <div className="er-title">{event.title}{event.cancelled && <span className="cancel-badge">Annulé</span>}{event.hidden && <span className="cancel-badge ended">Terminé</span>}</div>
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
window.FACTION_COLORS = FACTION_COLORS;

// faction = null → tous les joueurs (arènes)
function sideCount(event, faction) {
  return event.signups.filter((s) => s.status === "confirmed" && !s.bench && (!faction || s.faction === faction));
}
function sideBench(event, faction) {
  return event.signups.filter((s) => s.bench && (!faction || s.faction === faction));
}
// Places réservées encore vides, sous forme de « membres » d'un groupe (celles qui sont prises affichent leur joueur)
function resasDe(event, faction) {
  return (event.reservations || []).filter((x) => !x.signupId && (!faction || x.faction === faction)).
  map((x) => ({ ...x, reserve: true, status: "confirmed", pinned: true }));
}
// Règle d'un camp JcJ (places réservées vides comprises) ; extra = joueurs en plus à prévoir
function regleCote(event, faction, extra) {
  const r0 = window.pvpRule(event, sideCount(event, faction).length + sideBench(event, faction).length + resasDe(event, faction).length + (extra || 0));
  // règle stricte : 1 soigneur et 4 DPS par groupe de 5 (petites équipes d'arène : pas de maximum de DPS)
  const r = { ...r0, strict: !!event.strict, maxDps: r0.groupSize >= 5 ? r0.groupSize - 1 : r0.groupSize };
  if (!r.unlimited) return r;
  const n = Math.max(r.groups, (event.groupCounts || {})[faction || "tous"] || 0, ...(event.reservations || []).filter((x) => !faction || x.faction === faction).map((x) => x.group || 0));
  return { ...r, groups: n, heals: n };
}
// Conditions d'une place réservée, en clair. campImpose : la faction est celle du camp, inutile de la répéter.
function condsResa(x, campImpose) {
  const c = x.conds || {}, out = [];
  if (x.faction && !campImpose) out.push(x.faction);
  if (c.levelMin && c.levelMax) out.push(c.levelMin === c.levelMax ? "Niv. " + c.levelMin : "Niv. " + c.levelMin + " à " + c.levelMax);else
  if (c.levelMin) out.push("Niv. " + c.levelMin + " min.");else
  if (c.levelMax) out.push("Niv. " + c.levelMax + " max.");
  [c.races, c.classes, c.realms].forEach((l) => {if (l && l.length) out.push(l.join(" ou "));});
  return out;
}
// Le joueur remplit-il toutes les conditions de la place ? (même règle que le serveur)
function remplitResa(s, x) {
  const c = x.conds || {}, cle = (r) => String(r || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const dans = (l, v) => !(l && l.length) || l.includes(v);
  return !(x.role && s.role !== x.role) && !(x.faction && s.faction !== x.faction) &&
  !((c.levelMin || c.levelMax) && !s.level) && !(c.levelMin && s.level < c.levelMin) && !(c.levelMax && s.level > c.levelMax) &&
  dans(c.races, s.race) && dans(c.classes, s.cls) && dans((c.realms || []).map(cle), cle(s.realm));
}
const campImpose = (event) => event.type === "pvp" && window.pvpRule(event).mode !== "arene";
const sansResas = (l) => l.filter((m) => !m.reserve);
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
        const r = regleCote(event, f);
        const col = f ? FACTION_COLORS[f] : "#C19BFF";
        return (
          <span key={f || "all"} className="role-chip" style={{ color: col, borderColor: col + "44" }}>
            {f ? (f === "Alliance" ? "A " : "H ") + sideCount(event, f).length + (r.unlimited ? "" : "/" + r.perSide) : r.groups + " équipe" + (r.groups > 1 ? "s" : "")}
          </span>);
      })}
    </>);
}

// Ordre d'affichage dans un groupe : tank, soigneur, DPS
const ROLE_ORDER = { tank: 0, heal: 1, dps: 2 };
const rangRole = (m) => m.role in ROLE_ORDER ? ROLE_ORDER[m.role] : 3; // place réservée « tous rôles » en dernier
const byStatus = (a, b) => (a.status === b.status ? 0 : a.status === "confirmed" ? -1 : 1);

// Groupes JcJ : les placements manuels (s.group) d'abord, puis le placement automatique
// (1 soigneur par groupe, les DPS remplissent les places restantes).
function buildGroups(list, r) {
  const maxManual = Math.max(0, ...list.map((s) => s.group || 0));
  const n = Math.max(1, r.unlimited ? Math.max(r.groups, maxManual) : r.groups);
  const groups = Array.from({ length: n }, () => ({ members: [] }));
  const reserve = [];
  const inRange = (s) => s.group > 0 && s.group <= n;
  list.filter(inRange).forEach((s) => groups[s.group - 1].members.push({ ...s, pinned: true }));
  const auto = list.filter((s) => !inRange(s)).sort(byStatus);
  const hasHeal = (g) => g.members.some((m) => m.role === "heal");
  if (r.strict) {
    // Règle stricte : jamais 2 soigneurs ni plus de 4 DPS ; la place du soigneur reste libre s'il en manque un.
    const nbDps = (g) => g.members.filter((m) => m.role === "dps").length;
    const libre = (g) => r.groupSize - g.members.length;
    auto.filter((s) => s.role === "heal").forEach((h) => {
      const ok = groups.filter((g) => !hasHeal(g) && libre(g) > 0);
      const g = ok.find((x) => libre(x) > r.maxDps - nbDps(x)) || ok[0]; // d'abord une place qu'un DPS ne pourrait pas prendre
      if (g) g.members.push(h);else reserve.push(h);
    });
    auto.filter((s) => s.role !== "heal").forEach((d) => {
      const g = groups.find((x) => nbDps(x) < r.maxDps && libre(x) > 0);
      if (g) g.members.push(d);else reserve.push(d);
    });
    groups.forEach((g) => g.members.sort((x, y) => rangRole(x) - rangRole(y)));
    return { groups, reserve };
  }
  const overflow = [];
  auto.filter((s) => s.role === "heal").forEach((h) => {
    const g = groups.find((x) => !hasHeal(x) && x.members.length < r.groupSize);
    if (g) g.members.push(h);else reserve.push(h); // jamais 2 soigneurs dans un groupe
  });
  auto.filter((s) => s.role !== "heal").forEach((d) => {
    const g = groups.find((x) => x.members.length < r.groupSize - (hasHeal(x) ? 0 : 1));
    if (g) g.members.push(d);else overflow.push(d);
  });
  overflow.forEach((d) => {
    const g = groups.find((x) => x.members.length < r.groupSize);
    if (g) g.members.push(d);else reserve.push(d);
  });
  groups.forEach((g) => g.members.sort((x, y) => rangRole(x) - rangRole(y)));
  return { groups, reserve };
}

// Groupes de donjon : 1 tank, 1 soigneur, 3 DPS ; un groupe est ajouté quand il n'y a plus de place.
function buildDungeonGroups(list) {
  const maxManual = Math.max(0, ...list.map((s) => s.group || 0));
  const groups = Array.from({ length: Math.max(1, maxManual) }, () => ({ members: [] }));
  list.filter((s) => s.group > 0).forEach((s) => groups[s.group - 1].members.push({ ...s, pinned: true }));
  const count = (g, role) => g.members.filter((m) => m.role === role).length;
  const quota = { tank: 1, heal: 1, dps: 3 };
  const auto = list.filter((s) => !(s.group > 0)).sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || byStatus(a, b));
  auto.forEach((s) => {
    let g = groups.find((x) => count(x, s.role) < quota[s.role] && x.members.length < 5);
    if (!g) {g = { members: [] };groups.push(g);}
    g.members.push(s);
  });
  groups.forEach((g) => g.members.sort((x, y) => rangRole(x) - rangRole(y)));
  return groups;
}

// Joueurs placés à la main ou places attribuées par l'organisateur (hors attribution automatique)
const aPlacementManuel = (event) => event.signups.some((s) => s.group > 0 && !s.resa) || (event.reservations || []).some((x) => x.assigned);

// Sélecteur de groupe (mode « Modifier les groupes »)
function GroupPicker({ s, max, allowNew, onMove }) {
  const opts = Array.from({ length: max + (allowNew ? 1 : 0) }, (_, i) => i + 1);
  return (
    <select className="group-pick" value={s.resa ? 0 : s.group || 0} onChange={(e) => onMove(s.id, Number(e.target.value) || "")} title="Déplacer vers un autre groupe">
      <option value={0}>{s.resa ? "Réservé" : "Auto"}</option>
      {opts.map((n) => <option key={n} value={n}>{n > max ? "Nouveau groupe" : "Groupe " + n}</option>)}
    </select>);
}

// Présence (mode « Modifier les groupes ») : l'organisateur peut passer un joueur en Incertain ou Absent
function StatusPicker({ s, onStatus }) {
  return (
    <select className={"status-pick st-" + s.status} value={s.status} onChange={(e) => onStatus(s.id, e.target.value)} title="Changer la présence">
      {Object.entries(window.STATUSES).map(([k, st]) => <option key={k} value={k}>{st.label}</option>)}
    </select>);
}

function GroupMember({ s, edit, max, allowNew, onMove, onStatus, showFaction, rank, onLeader, resa }) {
  if (s.reserve) return <ReservedSlot s={s} edit={edit} resa={resa} />;
  const withPicker = edit && onMove && max != null && s.status === "confirmed" && !s.bench;
  const withLeader = edit && onLeader && s.status === "confirmed" && !s.bench;
  return (
    <div className={"gm-row" + (s.pinned ? " pinned" : "")}>
      {showFaction && <span className="gm-faction" style={{ color: FACTION_COLORS[s.faction] || "var(--muted)" }} title={s.faction}>{s.faction === "Horde" ? "H" : s.faction === "Alliance" ? "A" : "·"}</span>}
      <RosterMember s={s} dim={s.status !== "confirmed" || s.bench} rank={rank} />
      {s.resa && <ResaMark s={s} edit={edit} resa={resa} />}
      {s.pinned && !s.resa && withPicker && <span className="gm-pin" title="Placé à la main par l'organisateur">📌</span>}
      {(withPicker || withLeader || edit && onStatus) &&
      <div className="gm-tools">
          {withLeader &&
        <button type="button" className={"leader-toggle" + (s.leader ? " on" : "")} onClick={() => onLeader(s)}
        title={s.leader ? "Retirer le rôle de chef de groupe" : "Désigner chef de groupe"} aria-pressed={!!s.leader} aria-label={s.leader ? "Retirer le rôle de chef de groupe" : "Désigner chef de groupe"}>
              <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M3 7.5l4.6 3.6L12 4.5l4.4 6.6L21 7.5l-1.9 10.2H4.9L3 7.5zm2 11.7h14v1.8H5v-1.8z" /></svg>
            </button>
        }
          {withPicker && <GroupPicker s={s} max={max} allowNew={allowNew} onMove={onMove} />}
          {edit && onStatus && <StatusPicker s={s} onStatus={onStatus} />}
        </div>
      }
    </div>);
}

// Blocs « Incertains » et « Absents » sous les groupes
function StatusBlocks({ event, edit, onStatus, showFaction }) {
  const blocks = [["tentative", "Incertains"], ["absent", "Absents"]].
  map(([k, label]) => [k, label, event.signups.filter((s) => s.status === k)]).
  filter(([, , list]) => list.length > 0);
  if (!blocks.length) return null;
  return (
    <div className="status-blocks">
      {blocks.map(([k, label, list]) =>
      <div key={k} className={"pvp-group status-group st-" + k}>
          <div className="pvp-group-title">{label} · {list.length}</div>
          {list.map((s) => <GroupMember key={s.id} s={s} edit={edit} onStatus={onStatus} showFaction={showFaction} />)}
        </div>
      )}
    </div>);
}

// Barre d'outils de l'organisateur
function GroupToolbar({ edit, setEdit, hasManual, onReset, busy, children, label, hint }) {
  return (
    <div className="group-toolbar">
      <button type="button" className={"oi-btn" + (edit ? " on" : "")} onClick={() => setEdit(!edit)}>{edit ? "Terminer" : label || "Modifier les groupes"}</button>
      {children}
      {edit && hasManual && <button type="button" className="oi-btn" disabled={busy} onClick={onReset}>Tout remettre en automatique</button>}
      {edit && <span className="gt-hint">{hint || "Choisis le groupe et la présence de chaque personnage. « Auto » le laisse placer automatiquement. 📌 = placé à la main."}</span>}
    </div>);
}

function PvpSide({ event, faction, edit, onMove, onStatus, onLeader, resa }) {
  const list = sideCount(event, faction);
  const benchList = sideBench(event, faction);
  const resas = resasDe(event, faction);
  const r = regleCote(event, faction);
  const { groups, reserve } = buildGroups(list.concat(resas), r);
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
      <div className={"pvp-groups" + (groups.length > 4 ? " many" : "")}>
        {groups.map((g, i) => {
          const heal = g.members.some((m) => m.role === "heal");
          const over = g.members.length > r.groupSize;
          const free = Math.max(0, r.groupSize - g.members.length);
          return (
            <div key={i} className={"pvp-group" + (over ? " over" : "")}>
              <div className="pvp-group-title">{groupWord} {i + 1}{over ? " · " + g.members.length + "/" + r.groupSize + " (trop de joueurs)" : ""}</div>
              {g.members.map((m) => <GroupMember key={m.id} s={m} edit={edit} max={groups.length} allowNew={r.unlimited} onMove={onMove} onStatus={onStatus} onLeader={onLeader ? (x) => onLeader(x, g.members) : null} resa={resa ? { ...resa, candidats: list.concat(benchList).filter((x) => !(x.group > 0)) } : null} />)}
              {!heal && free > 0 && <div className="pvp-slot heal">✚ soigneur</div>}
              {Array.from({ length: Math.max(0, free - (heal ? 0 : 1)) }, (_, k) => <div key={k} className="pvp-slot">⚔ DPS</div>)}
            </div>);
        })}
      </div>
      {reserve.length > 0 &&
      <div className="pvp-reserve"><span className="absent-label">Hors groupes</span>{reserve.map((s) => <GroupMember key={s.id} s={s} edit={edit} max={groups.length} allowNew={r.unlimited} onMove={onMove} onStatus={onStatus} />)}</div>
      }
      {benchList.length > 0 &&
      <div className="pvp-reserve bench"><span className="absent-label">Remplaçants</span>{benchList.map((s, i) => <GroupMember key={s.id} s={s} edit={edit} onStatus={onStatus} rank={i + 1} />)}</div>
      }
    </div>);
}

function PvpRoster({ event, canManage, groupActions }) {
  const [edit, setEdit] = useState(false);
  const r = window.pvpRule(event);
  const sides = pvpSides(event);
  const onStatus = groupActions ? groupActions.status : null;
  const compo = event.strict && r.groupSize >= 5 ? "1 soigneur et " + (r.groupSize - 1) + " DPS par groupe de " + r.groupSize : "1 soigneur par groupe de " + r.groupSize;
  const rule = r.mode === "arene" ? "Équipes de " + r.groupSize + " · factions mélangées · pas de tank · 1 soigneur max par équipe" :
  r.mode === "solo" ? "Entraînement contre l'IA · réservé à la faction " + (event.faction || "?") + " · " + r.perSide + " joueurs · pas de tank · " + compo :
  "Pas de tank · " + compo + " · " + (r.unlimited ? "nombre de joueurs illimité" : r.perSide + " joueurs par faction");
  return (
    <div className="roster">
      <div className="pvp-rule">{rule}</div>
      {canManage && groupActions &&
      <GroupToolbar edit={edit} setEdit={setEdit} busy={groupActions.busy} hasManual={aPlacementManuel(event)} onReset={() => groupActions.reset(event.id)}>
        <ManualAddButton event={event} actions={groupActions} />
        <LinkButton event={event} actions={groupActions} />
        {edit && <ReserveButton event={event} actions={groupActions} />}
      </GroupToolbar>}
      <div className={"pvp-sides" + (sides.length === 1 ? " single" : "")}>
        {sides.map((f) => <PvpSide key={f || "all"} event={event} faction={f} edit={edit && canManage} onMove={groupActions ? groupActions.move : null} onStatus={onStatus} onLeader={groupActions ? groupActions.leader : null} resa={groupActions ? { event, actions: groupActions } : null} />)}
      </div>
      <StatusBlocks event={event} edit={edit && canManage} onStatus={onStatus} showFaction={sides.length > 1 || sides[0] === null} />
      {canManage && <InvGroups blocks={invBlocksPvp(event)} />}
    </div>);
}

// ---- Invitations : un encadré par groupe et par faction ----
const FACTIONS_ORDRE = ["Alliance", "Horde"];
function parFaction(groupes) {
  const out = [];
  groupes.forEach((g) => {
    FACTIONS_ORDRE.forEach((f) => {
      const l = g.list.filter((s) => s.faction === f);
      if (l.length) out.push({ title: g.title + " · " + f, list: l, color: FACTION_COLORS[f] });
    });
    const autres = g.list.filter((s) => !FACTIONS_ORDRE.includes(s.faction));
    if (autres.length) out.push({ title: g.title, list: autres, color: "var(--gold)" });
  });
  return out;
}
function invBlocksPvp(event) {
  const groupes = [];
  pvpSides(event).forEach((f) => {
    const list = sideCount(event, f);
    const resas = resasDe(event, f);
    const r = regleCote(event, f);
    const { groups, reserve } = buildGroups(list.concat(resas), r);
    const mot = r.mode === "arene" ? "Équipe " : "Groupe ";
    groups.forEach((g, i) => groupes.push({ title: mot + (i + 1), list: sansResas(g.members) }));
    if (reserve.length) groupes.push({ title: "Hors groupes", list: reserve });
  });
  return parFaction(groupes);
}
function InvGroups({ blocks }) {
  if (!blocks.length) return null;
  return (
    <div className="inv-wrap">
      <div className="inv-wrap-title">Invitations <span className="gt-hint">un encadré par groupe et par faction</span></div>
      <div className="inv-grid">
        {blocks.map((b) => <InvBlock key={b.title} title={b.title} list={b.list} color={b.color} />)}
      </div>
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
function RosterColumn({ role, signups, edit, onStatus }) {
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
        {confirmed.map((s) => edit ? <GroupMember key={s.id} s={s} edit onStatus={onStatus} /> : <RosterMember key={s.id} s={s} />)}
        {tentative.length > 0 && <div className="rc-divider">Incertain</div>}
        {tentative.map((s) => edit ? <GroupMember key={s.id} s={s} edit onStatus={onStatus} /> : <RosterMember key={s.id} s={s} dim />)}
        {confirmed.length === 0 && tentative.length === 0 && <div className="rc-empty">—</div>}
      </div>
    </div>);

}

function RosterMember({ s, dim, rank, noPts }) {
  const c = window.CLASSES[s.cls];
  return (
    <div className={"rmember" + (dim ? " dim" : "") + (s.mine ? " mine" : "")} title={(s.level ? "Niveau " + s.level + " · " : "") + (s.race ? s.race + " · " : "") + s.cls + (s.realm ? " · " + s.realm : "") + (s.comment ? "\n« " + s.comment + " »" : "")}>
      {rank && <span className="rm-rank">{rank}</span>}
      <ClassDot cls={s.cls} />
      <span className="rm-name" style={{ color: c ? c.color : "#ccc" }}>{s.pseudo}</span>
      {s.level > 0 && <span className="rm-lvl" title={"Niveau " + s.level}>{s.level}</span>}
      {s.manual && (s.viaLink ?
      <span className="rm-manual" title="Inscrit via le lien unique (pas de compte sur le site)">🔗</span> :
      <span className="rm-manual" title="Ajouté à la main par l'organisateur (pas de compte sur le site)">✎</span>)}
      {s.comment && <span className="rm-comment" title={s.comment}>💬</span>}
      {!noPts && s.pointage && <PtsBadge p={s.pointage} />}
      {s.leader && <LeaderCrown />}
      <RoleIcon role={s.role} spec={s.spec} />
    </div>);

}

// ---- Donjon : groupes de 5 (1 tank, 1 soigneur, 3 DPS), ajoutés automatiquement ----
function DungeonRoster({ event, canManage, groupActions }) {
  const [edit, setEdit] = useState(false);
  const list = event.signups.filter((s) => s.status === "confirmed");
  const groups = buildDungeonGroups(list.concat(resasDe(event)));
  const resa = groupActions ? { event, actions: groupActions, candidats: list.filter((x) => !(x.group > 0)) } : null;
  const onStatus = groupActions ? groupActions.status : null;
  const slot = (role, k) => <div key={k} className="pvp-slot" style={{ color: window.ROLES[role].color }}>{window.ROLES[role].glyph} {window.ROLES[role].label}</div>;
  const onMove = groupActions ? groupActions.move : null;
  return (
    <div className="roster">
      <div className="pvp-rule">Groupes de 5 : 1 tank, 1 soigneur, 3 DPS · factions mélangées · un groupe est ajouté automatiquement quand le précédent est plein</div>
      {canManage && groupActions &&
      <GroupToolbar edit={edit} setEdit={setEdit} busy={groupActions.busy} hasManual={aPlacementManuel(event)} onReset={() => groupActions.reset(event.id)}>
        <ManualAddButton event={event} actions={groupActions} />
        <LinkButton event={event} actions={groupActions} />
        {edit && <ReserveButton event={event} actions={groupActions} />}
      </GroupToolbar>}
      <div className="dungeon-groups">
        {groups.map((g, i) => {
          const c = (role) => g.members.filter((m) => m.role === role).length;
          let free = Math.max(0, 5 - g.members.length);
          const needTank = c("tank") === 0 && free > 0;if (needTank) free--;
          const needHeal = c("heal") === 0 && free > 0;if (needHeal) free--;
          const complete = c("tank") >= 1 && c("heal") >= 1 && g.members.length === 5;
          const over = g.members.length > 5;
          return (
            <div key={i} className={"pvp-group" + (complete ? " complete" : "") + (over ? " over" : "")}>
              <div className="pvp-group-title">Groupe {i + 1}{complete ? " · complet" : ""}{over ? " · " + g.members.length + "/5 (trop de joueurs)" : ""}</div>
              {g.members.map((m) => <GroupMember key={m.id} s={m} edit={edit && canManage} max={groups.length} allowNew onMove={onMove} onStatus={onStatus} onLeader={groupActions ? (x) => groupActions.leader(x, g.members) : null} resa={resa} />)}
              {needTank && slot("tank", "t")}
              {needHeal && slot("heal", "h")}
              {Array.from({ length: free }, (_, k) => slot("dps", "d" + k))}
            </div>);
        })}
      </div>
      <StatusBlocks event={event} edit={edit && canManage} onStatus={onStatus} />
      {canManage && <InvGroups blocks={parFaction(groups.map((g, i) => ({ title: "Groupe " + (i + 1), list: sansResas(g.members) })))} />}
    </div>);
}

function RosterView(props) {
  const { event } = props;
  if (event.type === "pvp") return <PvpRoster key={event.id} {...props} />;
  if (event.type === "mythic") return <DungeonRoster key={event.id} {...props} />;
  return <RaidRoster key={event.id} {...props} />;
}

function RaidRoster({ event, canManage, groupActions }) {
  const [edit, setEdit] = useState(false);
  const onStatus = groupActions ? groupActions.status : null;
  const roles = ["tank", "heal", "dps"];
  const byRole = { tank: [], heal: [], dps: [] };
  const titulaires = event.signups.filter((s) => s.status !== "absent" && !s.bench);
  titulaires.forEach((s) => {if (byRole[s.role]) byRole[s.role].push(s);});
  const bench = event.signups.filter((s) => s.bench);
  const absents = event.signups.filter((s) => s.status === "absent");
  return (
    <div className="roster">
      {canManage && groupActions &&
      <GroupToolbar edit={edit} setEdit={setEdit} label="Modifier les présences" hint="Change la présence d'un joueur : Présent, Incertain ou Absent.">
        <ManualAddButton event={event} actions={groupActions} />
        <LinkButton event={event} actions={groupActions} />
      </GroupToolbar>}
      <div className="roster-grid">
        {roles.map((r) => <RosterColumn key={r} role={r} signups={byRole[r]} edit={edit && canManage} onStatus={onStatus} />)}
      </div>
      {edit && canManage && absents.length > 0 &&
      <div className="status-blocks"><div className="pvp-group status-group st-absent">
          <div className="pvp-group-title">Absents · {absents.length}</div>
          {absents.map((s) => <GroupMember key={s.id} s={s} edit onStatus={onStatus} />)}
        </div></div>
      }
      {!(edit && canManage) && absents.length > 0 &&
      <div className="absent-row">
          <span className="absent-label">Absents</span>
          {absents.map((s) => <span key={s.id} className={"absent-name" + (s.mine ? " mine" : "")}>{s.pseudo}</span>)}
        </div>
      }
      {bench.length > 0 &&
      <div className="bench-row">
          <span className="absent-label">Remplaçants</span>
          {bench.map((s, i) => <GroupMember key={s.id} s={s} edit={edit && canManage} onStatus={onStatus} rank={i + 1} />)}
        </div>
      }
      {canManage && <InvGroups blocks={parFaction([{ title: "Raid", list: titulaires }])} />}
    </div>);

}

// ---- Signup form : un compte peut inscrire plusieurs personnages ----
function SignupForm({ event, me, busy, onAuth, onSubmit, onWithdraw, closed }) {
  const [editId, setEditId] = useState(null);
  useEffect(() => {setEditId(null);}, [event.id]);
  if (closed) {
    const mine = me ? event.signups.filter((s) => s.mine) : [];
    return (
      <div className="signup-wrap">
        <div className="org-empty ended-note">⌛ Cet événement est terminé : les inscriptions sont fermées.</div>
        {mine.length > 0 &&
        <div className="my-signups">
            <div className="su-title" style={{ fontFamily: "\"Hanken Grotesk\"", marginBottom: 10 }}>Mes inscriptions ({mine.length})</div>
            {mine.map((s) =>
          <div key={s.id} className="my-signup">
                <div className="ms-main">
                  <div className="ms-line"><ClassDot cls={s.cls} /><strong style={{ color: window.CLASSES[s.cls] ? window.CLASSES[s.cls].color : "#ccc" }}>{s.pseudo}</strong>
                    <span className="ms-spec">{window.ROLES[s.role] ? window.ROLES[s.role].glyph : ""} {s.spec}</span></div>
                  <div className="ms-line ms-sub"><span>{(window.STATUSES[s.status] || {}).label || s.status}</span></div>
                </div>
              </div>
          )}
          </div>
        }
      </div>);
  }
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
                    {s.resa && <span className="ms-resa">🔒 place réservée · groupe {s.group}</span>}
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
  const [ilvl, setIlvl] = useState(editing && editing.ilvl ? String(editing.ilvl) : "");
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
        spe: curSpec, role, statut: status, commentaire: comment.trim(), ilvl: ilvl === "" ? "" : Number(ilvl) });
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
                <ClassDot cls={c.cls} /><span style={{ color: col }}>{c.name}</span>{c.level > 0 && <span className="cp-lvl">niv. {c.level}</span>}{taken && <span className="cp-tag">inscrit</span>}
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
      <label className="field">
        <span className="field-label">Niveau d'objet (ilvl, facultatif)</span>
        <input className="inp ilvl-inp" type="number" min="0" max="2000" value={ilvl} onChange={(e) => setIlvl(e.target.value)} placeholder="Ex : 680" />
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
  const r = regleCote(event, faction, 1);
  const vides = resasDe(event, faction);
  const heals = others.filter((s) => s.role === "heal").length;
  const healsFull = heals + vides.filter((x) => x.role === "heal").length >= r.heals;
  const complet = !r.unlimited && others.length + vides.length >= r.perSide;
  const resaRole = vides.some((x) => x.role ? x.role === role : !(role === "heal" && healsFull));
  const full = complet && !resaRole;
  const dps = others.filter((s) => s.role !== "heal").length + vides.filter((x) => x.role === "dps").length;
  const dpsFull = r.strict && !r.unlimited && !complet && role === "dps" && dps >= r.groups * r.maxDps;
  const resteResa = resaRole && (complet || role === "heal" && healsFull);
  if (mySignup && mySignup.bench) return null;
  return (
    <div className={"pvp-info" + (full || dpsFull || role === "heal" && healsFull ? " warn" : "")}>
      <strong style={{ color: faction ? FACTION_COLORS[faction] : "#C19BFF" }}>{faction || "Arène"}</strong> : {others.length}{r.unlimited ? "" : "/" + r.perSide} joueurs{mode === "arene" ? " · " + r.groups + " équipe" + (r.groups > 1 ? "s" : "") : ""} · soigneurs {heals}/{r.heals}
      {full && <div>Ce camp est complet : tu seras inscrit comme remplaçant.</div>}
      {resteResa && <div>Il ne reste que des places réservées pour ce rôle. Si ton personnage remplit les conditions, la place est pour lui ; sinon tu seras inscrit comme remplaçant.</div>}
      {dpsFull && <div>Toutes les places de DPS sont prises (4 par groupe de 5) : tu seras remplaçant, ou choisis une spé soigneur.</div>}
      {!full && !resteResa && role === "heal" && healsFull && <div>Toutes les places de soigneur sont prises : tu seras remplaçant, ou choisis une spé DPS.</div>}
    </div>);
}

// ---- Places réservées dans un groupe ----
function ReservedSlot({ s, edit, resa }) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const r = window.ROLES[s.role] || {};
  const impose = resa ? campImpose(resa.event) : false;
  const conds = condsResa(s, impose);
  const candidats = resa ? (resa.candidats || []).filter((x) => remplitResa(x, s)) : [];
  async function run(f) {setBusy(true);try {await f();} finally {setBusy(false);}}
  return (
    <div className="gm-row resa-row">
      <div className="resa-slot" title={"Place réservée" + (s.note ? " : " + s.note : "") + (conds.length ? "\nConditions : " + conds.join(", ") : "\nAttribuée par l'organisateur")}>
        <div className="resa-main">
          <span className="resa-lock" aria-hidden="true">🔒</span>
          {s.role && <span className="resa-role" style={{ color: r.color }}>{r.glyph} {r.label}</span>}
          <span className="resa-label">{s.note ? <strong>{s.note}</strong> : "Place réservée"}</span>
        </div>
        {conds.length > 0 && <div className="resa-conds">{conds.map((c) => <span key={c}>{c}</span>)}</div>}
      </div>
      {edit && resa &&
      <div className="gm-tools">
          <select className="group-pick resa-give" value="" disabled={busy || !candidats.length} title="Donner cette place à un joueur inscrit qui remplit les conditions"
        onChange={(e) => {const id = e.target.value;if (id) run(() => resa.actions.liberer(resa.event.id, s.id, id));}}>
            <option value="">{candidats.length ? "Attribuer à…" : conds.length ? "Aucun joueur ne convient" : "Aucun joueur à placer"}</option>
            {candidats.map((x) => <option key={x.id} value={x.id}>{x.pseudo}{x.bench ? " (remplaçant)" : ""}</option>)}
          </select>
          <button type="button" className="oi-btn resa-edit" disabled={busy} onClick={() => setOpen(true)} title="Modifier la place réservée et ses conditions">Modifier</button>
          <button type="button" className="oi-btn danger resa-free" disabled={busy} onClick={() => run(() => resa.actions.liberer(resa.event.id, s.id))} title="Supprimer la réservation">Libérer</button>
        </div>
      }
      {open && <ReserveModal event={resa.event} actions={resa.actions} resa={s} onClose={() => setOpen(false)} />}
    </div>);
}

// Cadenas à côté d'un joueur qui occupe une place réservée ; cliquable en mode « Modifier les groupes »
function ResaMark({ s, edit, resa }) {
  const [open, setOpen] = useState(false);
  const x = resa ? (resa.event.reservations || []).find((y) => y.id === s.resa) : null;
  if (!edit || !x) return <span className="resa-mark" title="Occupe une place réservée">🔒</span>;
  return (
    <>
      <button type="button" className="resa-mark btn" onClick={() => setOpen(true)} title={"Place réservée" + (x.assigned ? " attribuée par l'organisateur" : " : remplit les conditions") + " — modifier"} aria-label="Modifier la place réservée">🔒</button>
      {open && <ReserveModal event={resa.event} actions={resa.actions} resa={x} joueur={s} onClose={() => setOpen(false)} />}
    </>);
}

function ReserveButton({ event, actions }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="oi-btn reserve-btn" onClick={() => setOpen(true)}>🔒 Réserver une place</button>
      {open && <ReserveModal event={event} actions={actions} onClose={() => setOpen(false)} />}
    </>);
}

// Une condition : case à cocher, puis son réglage
function Condition({ nom, cle, on, setOn, children }) {
  return (
    <div className={"cond cond-" + cle + (on ? " on" : "")}>
      <label className="cond-head"><input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} /><span>{nom}</span></label>
      {on && <div className="cond-body">{children}</div>}
    </div>);
}
function CondChoix({ options, value, onChange, couleur }) {
  return (
    <div className="cond-choix">
      {options.map((o) =>
      <button key={o} type="button" className={"cond-opt" + (value.includes(o) ? " on" : "")} aria-pressed={value.includes(o)} style={couleur ? { color: couleur(o) } : undefined}
      onClick={() => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o])}>{o}</button>)}
    </div>);
}
function CondRoyaumes({ value, onChange, saisie, setSaisie }) {
  const [autre, setAutre] = useState(false);
  const ajouter = (r) => {const n = r.trim();if (n && !value.includes(n)) onChange([...value, n]);};
  return (
    <>
      {value.length > 0 && <div className="orga-chips">{value.map((r) => <span key={r} className="orga-chip">{r}<button type="button" title={"Retirer " + r} onClick={() => onChange(value.filter((x) => x !== r))}>×</button></span>)}</div>}
      <select className="inp cond-royaume" value={autre ? "__autre" : ""} onChange={(e) => {
        const v = e.target.value;
        if (v === "__autre") setAutre(true);else {setAutre(false);setSaisie("");ajouter(v);}
      }}>
        <option value="">— Ajouter un serveur —</option>
        {window.REALMS_FR.filter((r) => !value.includes(r)).map((r) => <option key={r} value={r}>{r}</option>)}
        <option value="__autre">Autre royaume…</option>
      </select>
      {autre && <div className="orga-add">
          <input className="inp cond-royaume-autre" value={saisie} maxLength={40} placeholder="Nom du royaume" onChange={(e) => setSaisie(e.target.value)} />
          <button type="button" className="oi-btn" disabled={!saisie.trim()} onClick={() => {ajouter(saisie);setSaisie("");setAutre(false);}}>Ajouter</button>
        </div>}
    </>);
}

function ReserveModal({ event, actions, resa, joueur, onClose }) {
  const pvp = event.type === "pvp";
  const r = pvp ? window.pvpRule(event) : null;
  const sides = pvp ? pvpSides(event) : [];
  const avecFaction = pvp && r.mode !== "arene" && r.mode !== "solo";
  const impose = campImpose(event);
  const c0 = resa && resa.conds || {};
  const [faction, setFaction] = useState(resa ? resa.faction || "Alliance" : event.faction || sides[0] || "Alliance");
  // nombre de groupes proposés : ceux qui existent + 1 nouveau (donjon, JcJ illimité)
  let nb;
  if (pvp) {
    const f = r.mode === "arene" ? null : r.mode === "solo" ? event.faction || "Alliance" : faction;
    const list = sideCount(event, f).concat(resasDe(event, f));
    const rr = regleCote(event, f);
    nb = buildGroups(list, rr).groups.length + (rr.unlimited ? 1 : 0);
  } else {
    nb = buildDungeonGroups(event.signups.filter((s) => s.status === "confirmed").concat(resasDe(event))).length + 1;
  }
  const roles = pvp ? ["", "heal", "dps"] : ["", "tank", "heal", "dps"]; // "" = tous les rôles
  const [groupe, setGroupe] = useState(resa ? resa.group : 1);
  const [role, setRole] = useState(resa ? resa.role : "");
  const [note, setNote] = useState(resa ? resa.note || "" : "");
  const [cFaction, setCFaction] = useState(!impose && !!(resa && resa.faction));
  const [cNiveau, setCNiveau] = useState(!!(c0.levelMin || c0.levelMax));
  const [cRace, setCRace] = useState(!!(c0.races || []).length);
  const [cClasse, setCClasse] = useState(!!(c0.classes || []).length);
  const [cRoyaume, setCRoyaume] = useState(!!(c0.realms || []).length);
  const [min, setMin] = useState(c0.levelMin ? String(c0.levelMin) : "");
  const [max, setMax] = useState(c0.levelMax ? String(c0.levelMax) : "");
  const [races, setRaces] = useState(c0.races || []);
  const [classes, setClasses] = useState(c0.classes || []);
  const [royaumes, setRoyaumes] = useState(c0.realms || []);
  const [saisie, setSaisie] = useState("");
  const [err, setErr] = useState("");
  // races et classes proposées selon la faction et le rôle de la place
  const fRace = impose ? r.mode === "solo" ? event.faction || "Alliance" : faction : cFaction ? faction : "";
  const optRaces = [...(fRace ? window.RACES[fRace] || [] : [...window.RACES.Alliance, ...window.RACES.Horde]), ...window.RACES.Neutre];
  const optClasses = Object.keys(window.CLASSES).filter((k) => window.CLASSES[k].specs.some((sp) => !role || sp.role === role));
  async function save() {
    setErr("");
    const niv = (v) => {const t = v.trim();return !t || /^\d{1,3}$/.test(t) && +t >= 1 && +t <= 100;};
    if (cNiveau && !min.trim() && !max.trim()) return setErr("Indique un niveau minimum ou maximum, ou décoche « Niveau ».");
    if (cNiveau && !(niv(min) && niv(max))) return setErr("Le niveau doit être un nombre entier entre 1 et 100.");
    if (cNiveau && min.trim() && max.trim() && +min > +max) return setErr("Le niveau minimum dépasse le niveau maximum.");
    const rs = races.filter((x) => optRaces.includes(x)), cs = classes.filter((x) => optClasses.includes(x));
    const ry = saisie.trim() && !royaumes.includes(saisie.trim()) ? [...royaumes, saisie.trim()] : royaumes;
    if (cRace && !rs.length) return setErr("Choisis au moins une race, ou décoche « Race ».");
    if (cClasse && !cs.length) return setErr("Choisis au moins une classe, ou décoche « Classe ».");
    if (cRoyaume && !ry.length) return setErr("Choisis au moins un serveur, ou décoche « Serveur ».");
    try {
      const d = await actions.reserver(event.id, { reservationId: resa ? resa.id : "", groupe, role, faction: avecFaction || !impose && cFaction ? faction : "", note,
        conds: { levelMin: cNiveau ? min.trim() : "", levelMax: cNiveau ? max.trim() : "", races: cRace ? rs : [], classes: cClasse ? cs : [], realms: cRoyaume ? ry : [] } });
      const ev = (d && d.events || []).find((x) => x.id === event.id);
      if (ev && (ev.reservations || []).some((x) => !x.conds)) return setErr("Place réservée, mais sans ses conditions : le serveur n'est pas encore à jour (Code.gs à remplacer sur le NAS).");
      onClose();
    } catch (ex) {setErr(ex.message);}
  }
  const segFaction = <div className="seg">{["Alliance", "Horde"].map((f) => <button key={f} type="button" className={"seg-btn" + (faction === f ? " on" : "")} onClick={() => setFaction(f)}>{f}</button>)}</div>;
  return (
    <window.Modal title={(resa ? "Modifier la place réservée" : "Réserver une place") + " — " + event.title} onClose={onClose}>
      <div className="orga-form reserve-form">
        {joueur &&
        <div className="resa-occupant">Place occupée par <strong>{joueur.pseudo}</strong>{resa.assigned ? ", choisi par l'organisateur." : ", qui remplit les conditions."}
            {resa.assigned && <button type="button" className="oi-btn" disabled={actions.busy} onClick={() => {actions.move(joueur.id, "");onClose();}}>Retirer l'attribution</button>}
          </div>
        }
        {avecFaction && <div className="field"><span className="field-label">Faction</span>{segFaction}</div>}
        <div className="field-row">
          <label className="field"><span className="field-label">{pvp && r.mode === "arene" ? "Équipe" : "Groupe"}</span>
            <select className="inp resa-groupe" value={groupe} onChange={(e) => setGroupe(Number(e.target.value))}>
              {Array.from({ length: Math.max(nb, groupe) }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{(pvp && r.mode === "arene" ? "Équipe " : "Groupe ") + n}</option>)}
            </select>
          </label>
          <div className="field"><span className="field-label">Rôle</span>
            <div className="seg">{roles.map((k) => <button key={k} type="button" className={"seg-btn resa-role-" + (k || "tous") + (role === k ? " on" : "")} onClick={() => setRole(k)}>{k ? window.ROLES[k].glyph + " " + window.ROLES[k].label : "Tous"}</button>)}</div>
          </div>
        </div>
        <div className="field">
          <span className="field-label">Conditions requises</span>
          <p className="admin-help cond-aide">Coche celles que tu veux imposer. Le premier inscrit « Présent » qui remplit toutes les conditions cochées (et le rôle, si tu en choisis un) prend la place automatiquement. Sans condition, c'est toi qui l'attribues.</p>
          <div className="conds">
            {!impose && <Condition nom="Faction" cle="faction" on={cFaction} setOn={setCFaction}>{segFaction}</Condition>}
            <Condition nom="Niveau" cle="niveau" on={cNiveau} setOn={setCNiveau}>
              <div className="cond-niv">
                <label>de <input className="inp level-input cond-min" inputMode="numeric" maxLength={3} value={min} placeholder="min" onChange={(e) => setMin(e.target.value)} /></label>
                <label>à <input className="inp level-input cond-max" inputMode="numeric" maxLength={3} value={max} placeholder="max" onChange={(e) => setMax(e.target.value)} /></label>
                <span className="muted-note">un seul des deux suffit</span>
              </div>
            </Condition>
            <Condition nom="Race" cle="race" on={cRace} setOn={setCRace}><CondChoix options={optRaces} value={races} onChange={setRaces} /></Condition>
            <Condition nom="Classe" cle="classe" on={cClasse} setOn={setCClasse}><CondChoix options={optClasses} value={classes} onChange={setClasses} couleur={(k) => window.CLASSES[k].color} /></Condition>
            <Condition nom="Serveur" cle="royaume" on={cRoyaume} setOn={setCRoyaume}><CondRoyaumes value={royaumes} onChange={setRoyaumes} saisie={saisie} setSaisie={setSaisie} /></Condition>
          </div>
        </div>
        <label className="field"><span className="field-label">Nom affiché sur la place (facultatif)</span>
          <input className="inp resa-note" maxLength={40} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex : Arthas, un invité, le soigneur de Lina…" />
        </label>
        {err && <div className="form-err">{err}</div>}
        <div className="modal-actions">
          {resa && <button type="button" className="oi-btn danger resa-suppr" disabled={actions.busy} onClick={() => {actions.liberer(event.id, resa.id);onClose();}}>Supprimer la réservation</button>}
          <button type="button" className="oi-btn" onClick={onClose}>Annuler</button>
          <button type="button" className="btn-primary" disabled={actions.busy} onClick={save}>{resa ? "Enregistrer" : "Réserver"}</button>
        </div>
      </div>
    </window.Modal>);
}

// ---- Organisateurs d'un événement : principal + co-organisateurs ----
function OrgaButton({ event, me, actions }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="oi-btn orga-btn" onClick={() => setOpen(true)}>Organisateurs…</button>
      {open && <OrgaModal event={event} me={me} actions={actions} onClose={() => setOpen(false)} />}
    </>);
}

function OrgaModal({ event, me, actions, onClose }) {
  const membres = window.MEMBRES || [];
  const nom = (id) => (membres.find((m) => m.id === id) || {}).nom || "?";
  const [principal, setPrincipal] = useState(event.organizerId || "");
  const [co, setCo] = useState(event.coOrgaIds || []);
  const [ajout, setAjout] = useState("");
  const [rester, setRester] = useState(true);
  const [err, setErr] = useState("");
  const moiPrincipal = me && event.organizerId === me.id;
  const transfert = moiPrincipal && principal && principal !== me.id;
  const dispo = membres.filter((m) => m.id !== principal && co.indexOf(m.id) < 0);
  function changerPrincipal(id) {
    // l'ancien principal (s'il n'est pas moi) reste co-organisateur, le nouveau quitte la liste
    setCo((l) => l.filter((x) => x !== id));
    setPrincipal(id);
  }
  async function save() {
    setErr("");
    let liste = co.filter((x) => x !== principal);
    if (transfert && rester && liste.indexOf(me.id) < 0) liste = [...liste, me.id];
    try {await actions.orgas(event.id, principal, liste);onClose();} catch (ex) {setErr(ex.message);}
  }
  return (
    <window.Modal title={"Organisateurs — " + event.title} onClose={onClose}>
      <div className="orga-form">
        <p className="admin-help">Les co-organisateurs peuvent tout gérer sur cet événement (modifier, placer les groupes, pointer, ajouter des joueurs…). Seul l'organisateur principal, les modérateurs et l'administrateur choisissent les organisateurs.</p>
        <label className="field">
          <span className="field-label">Organisateur principal</span>
          <select className="inp orga-principal" value={principal} onChange={(e) => changerPrincipal(e.target.value)}>
            {!principal && <option value="">— Choisir —</option>}
            {membres.map((m) => <option key={m.id} value={m.id}>{m.nom}{me && m.id === me.id ? " (moi)" : ""}</option>)}
          </select>
        </label>
        {transfert &&
        <label className="check-line">
            <input type="checkbox" checked={rester} onChange={(e) => setRester(e.target.checked)} />
            <span>Je reste co-organisateur (sinon je ne pourrai plus gérer cet événement)</span>
          </label>
        }
        <div className="field">
          <span className="field-label">Co-organisateurs</span>
          <div className="orga-chips">
            {co.filter((x) => x !== principal).length === 0 && <span className="muted-note">Aucun pour l'instant.</span>}
            {co.filter((x) => x !== principal).map((id) =>
            <span key={id} className="orga-chip">{nom(id)}
                <button type="button" title={"Retirer " + nom(id)} onClick={() => setCo((l) => l.filter((x) => x !== id))}>×</button>
              </span>
            )}
          </div>
          <div className="orga-add">
            <select className="inp orga-ajout" value={ajout} onChange={(e) => setAjout(e.target.value)}>
              <option value="">— Choisir un membre —</option>
              {dispo.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}
            </select>
            <button type="button" className="oi-btn" disabled={!ajout} onClick={() => {setCo((l) => [...l, ajout]);setAjout("");}}>Ajouter</button>
          </div>
        </div>
        {err && <div className="form-err">{err}</div>}
        <div className="modal-actions">
          <button type="button" className="oi-btn" onClick={onClose}>Annuler</button>
          <button type="button" className="btn-primary" disabled={actions.busy || !principal} onClick={save}>Enregistrer</button>
        </div>
      </div>
    </window.Modal>);
}

// ---- Joueurs sans compte, ajoutés à la main par l'organisateur ----
function emptyManual(event) {
  return { name: "", realm: "", faction: event.faction || "Alliance", cls: "", spec: "", status: "confirmed", comment: "", ilvl: "", level: "" };
}

function ManualPlayerModal({ event, initial, busy, onSave, onClose }) {
  return (
    <window.Modal title={initial.id ? "Modifier " + initial.name : "Ajouter un joueur manuellement"} onClose={onClose}>
      <ManualPlayerForm event={event} initial={initial} busy={busy} onCancel={onClose}
      onSave={async (v) => {await onSave(v);onClose();}}
      intro="Pour un joueur qui n'a pas de compte sur le site. Il apparaît dans le roster avec le signe ✎ ; toi seul (et les modérateurs) pouvez le modifier ou le retirer."
      submitLabel={initial.id ? "Enregistrer" : "Ajouter au roster"} />
    </window.Modal>);
}

// Formulaire « joueur sans compte » : utilisé par l'organisateur et par la page d'inscription via lien.
function ManualPlayerForm({ event, initial, busy, onSave, onCancel, intro, submitLabel, commentPlaceholder }) {
  const [v, setV] = useState(initial);
  const [err, setErr] = useState("");
  const set = (patch) => setV((x) => ({ ...x, ...patch }));
  const pvp = event.type === "pvp";
  const lockedFaction = event.faction || "";
  const specs = v.cls ? window.CLASSES[v.cls].specs.filter((sp) => !pvp || sp.role !== "tank") : [];
  async function submit(e) {
    e.preventDefault();
    if (v.name.trim().length < 2) return setErr("Indique le nom du personnage.");
    if (!v.cls) return setErr("Choisis une classe.");
    const sp = specs.find((x) => x.name === v.spec);
    if (!sp) return setErr("Choisis une spécialisation.");
    const lv = String(v.level || "").trim();
    if (lv && !(/^\d{1,3}$/.test(lv) && +lv >= 1 && +lv <= 100)) return setErr("Le niveau doit être un nombre entier entre 1 et 100.");
    setErr("");
    try {
      await onSave({ ...v, name: v.name.trim(), realm: (v.realm || "").trim(), role: sp.role });
    } catch (ex) {setErr(ex.message);}
  }
  return (
      <form onSubmit={submit} className="manual-form">
        {intro && <p className="admin-help">{intro}</p>}
        <div className="field-row">
          <label className="field">
            <span className="field-label">Nom du personnage</span>
            <input className="inp" value={v.name} onChange={(e) => set({ name: e.target.value })} placeholder="Nom en jeu" maxLength={24} autoFocus />
          </label>
          <window.RealmField value={v.realm || ""} onChange={(r) => set({ realm: r })} />
        </div>
        <div className="field">
          <span className="field-label">Faction</span>
          <div className="seg">
            {["Alliance", "Horde"].map((f) =>
            <button type="button" key={f} disabled={!!lockedFaction && f !== lockedFaction} className={"seg-btn" + (v.faction === f ? " on" : "")} onClick={() => set({ faction: f })}>{f}</button>
            )}
          </div>
        </div>
        <div className="field">
          <span className="field-label">Classe</span>
          <div className="class-grid">
            {Object.keys(window.CLASSES).map((c) =>
            <button type="button" key={c} className={"class-pill" + (v.cls === c ? " on" : "")}
            style={v.cls === c ? { borderColor: window.CLASSES[c].color, background: window.CLASSES[c].color + "22" } : {}}
            onClick={() => set({ cls: c, spec: "" })}>
                <ClassDot cls={c} /><span>{c}</span>
              </button>
            )}
          </div>
        </div>
        {v.cls &&
        <div className="field">
            <span className="field-label">Spécialisation{pvp ? " (pas de tank en JcJ)" : ""}</span>
            <window.SpecPicker cls={v.cls} value={v.spec} noTank={pvp} onChange={(sp) => set({ spec: sp })} />
          </div>
        }
        <div className="field">
          <span className="field-label">Statut</span>
          <div className="seg">
            {Object.entries(window.STATUSES).map(([k, st]) =>
            <button type="button" key={k} className={"seg-btn" + (v.status === k ? " on" : "")} onClick={() => set({ status: k })}>{st.label}</button>
            )}
          </div>
        </div>
        <label className="field">
          <span className="field-label">Commentaire (facultatif)</span>
          <input className="inp" value={v.comment} onChange={(e) => set({ comment: e.target.value })} maxLength={140} placeholder={commentPlaceholder || "Ex : vient via Discord, retard possible"} />
        </label>
        <div className="field-row">
          <label className="field">
            <span className="field-label">Niveau du personnage (facultatif)</span>
            <input className="inp level-input" inputMode="numeric" maxLength={3} value={v.level || ""} onChange={(e) => set({ level: e.target.value })} placeholder="Ex : 90" />
          </label>
          <label className="field">
            <span className="field-label">Niveau d'objet (ilvl, facultatif)</span>
            <input className="inp ilvl-inp" type="number" min="0" max="2000" value={v.ilvl || ""} onChange={(e) => set({ ilvl: e.target.value })} placeholder="Ex : 680" />
          </label>
        </div>
        {err && <div className="form-err">{err}</div>}
        <div className="modal-actions">
          {onCancel && <button type="button" className="oi-btn" onClick={onCancel}>Annuler</button>}
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? "Enregistrement…" : submitLabel}</button>
        </div>
      </form>);
}

function ManualAddButton({ event, actions }) {
  const [form, setForm] = useState(null);
  if (!actions || !actions.saveManual) return null;
  return (
    <>
      <button type="button" className="oi-btn" onClick={() => setForm(emptyManual(event))}>+ Ajouter un joueur manuellement</button>
      {form && <ManualPlayerModal event={event} initial={form} busy={actions.busy} onClose={() => setForm(null)}
      onSave={(v) => actions.saveManual(event.id, v)} />}
    </>);
}

// ---- Points de présence visibles par tous sur la fiche ----
function PtsBadge({ p }) {
  const n = window.ptPoints(p);
  return <span className={"rm-pts" + (n > 0 ? " pos" : n < 0 ? " neg" : "")} title={window.POINTAGE_LABELS[p] + " : " + window.fmtPoints(n)}>{n > 0 ? "+" + n : n < 0 ? "−" + Math.abs(n) : "0"}</span>;
}
function PointsFiche({ event }) {
  const list = event.signups.filter((s) => s.pointage).sort((a, b) => window.ptPoints(b.pointage) - window.ptPoints(a.pointage) || a.pseudo.localeCompare(b.pseudo));
  if (!list.length) return null;
  return (
    <div className="points-fiche">
      <div className="inv-wrap-title">Présence et points <span className="gt-hint">{list.length} participant{list.length > 1 ? "s" : ""} noté{list.length > 1 ? "s" : ""}</span></div>
      <div className="pf-list">
        {list.map((s) =>
        <div key={s.id} className="pf-row">
            <ClassDot cls={s.cls} />
            <span className="pf-name" style={{ color: window.CLASSES[s.cls] ? window.CLASSES[s.cls].color : "#ccc" }}>{s.pseudo}</span>
            <span className={"pf-label pt-" + ptClass(s.pointage)}>{window.POINTAGE_LABELS[s.pointage] || s.pointage}</span>
            <span className={"pt-score" + (window.ptPoints(s.pointage) > 0 ? " pos" : window.ptPoints(s.pointage) < 0 ? " neg" : "")}>{window.fmtPoints(window.ptPoints(s.pointage))}</span>
          </div>
        )}
      </div>
    </div>);
}

// ---- Pointage de la présence réelle (organisateur, à partir du jour de l'événement) ----
const POINTAGES = [["", "—"], ...window.POINTAGE_CODES.map((k) => [k, window.POINTAGE_LABELS[k]])];
const ptClass = (p) => !p ? "none" : window.ptAbsent(p) ? "absent" : window.ptRetard(p) ? "retard" : "present";

function PointagePanel({ event, actions }) {
  const [open, setOpen] = useState(false);
  const [fin, setFin] = useState(event.realEnd || "");
  const [err, setErr] = useState("");
  useEffect(() => {setFin(event.realEnd || "");}, [event.id, event.realEnd]);
  if (!actions || !actions.point || event.date > window.isoDate(new Date())) return null;
  const ordre = (s) => s.bench ? 1 : s.status === "absent" ? 2 : 0;
  const list = [...event.signups].sort((a, b) => ordre(a) - ordre(b) || a.pseudo.localeCompare(b.pseudo));
  const pointes = event.signups.filter((s) => s.pointage);
  const nP = pointes.filter((s) => s.pointage === "present").length;
  const nR = pointes.filter((s) => window.ptRetard(s.pointage)).length;
  const nA = pointes.filter((s) => window.ptAbsent(s.pointage)).length;
  const nN = event.signups.length - pointes.length;
  const pl = (k, mot) => k + " " + mot + (k > 1 ? "s" : "");
  const run = (p) => {setErr("");actions.point(event.id, p).catch((ex) => setErr(ex.message));};
  return (
    <div className="pointage-box">
      <button type="button" className={"oi-btn" + (open ? " on" : "")} onClick={() => setOpen(!open)}>
        {open ? "Fermer le pointage" : "Pointage de la présence"}
      </button>
      <span className="gt-hint">{pl(nP, "présent")} · {nR} en retard · {pl(nA, "absent")} · {pl(nN, "non pointé")}</span>
      {open &&
      <div className="pointage-list">
          <p className="admin-help">Indique qui était réellement là et note chaque participant. Barème : {window.POINTAGE_CODES.map((k) => window.POINTAGE_LABELS[k] + " " + window.fmtPoints(window.BAREME[k])).join(" · ")}. Sert aussi aux statistiques de présence.</p>
          {list.map((s) =>
        <div key={s.id} className="gm-row pointage-row">
              <RosterMember s={s} dim={s.status !== "confirmed" || s.bench} noPts />
              <span className="manual-status">{s.bench ? "remplaçant" : (window.STATUSES[s.status] || {}).label}</span>
              <select className={"status-pick pt-" + ptClass(s.pointage)} value={s.pointage || ""} disabled={actions.busy}
          onChange={(e) => run({ inscriptionId: s.id, pointage: e.target.value })}>
                {POINTAGES.map(([k, l]) => <option key={k} value={k}>{l}{k ? " (" + window.fmtPoints(window.BAREME[k]) + ")" : ""}</option>)}
              </select>
              <span className={"pt-score" + (!s.pointage ? " none" : window.ptPoints(s.pointage) > 0 ? " pos" : window.ptPoints(s.pointage) < 0 ? " neg" : "")}>{s.pointage ? window.fmtPoints(window.ptPoints(s.pointage)) : "—"}</span>
            </div>
        )}
          <label className="field pointage-fin">
            <span className="field-label">Heure de fin réelle{event.endTime ? " (prévue : " + event.endTime + ")" : ""}</span>
            <input className="inp" type="time" value={fin} onChange={(e) => setFin(e.target.value)}
          onBlur={() => {if (fin !== (event.realEnd || "")) run({ finReelle: fin });}} />
          </label>
        </div>
      }
      {err && <div className="form-err">{err}</div>}
    </div>);
}

function linkUrl(token) {
  return location.origin + location.pathname + "?inscription=" + token;
}

function LinkButton({ event, actions }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  if (!actions || !actions.genLink || !event.canEdit) return null;
  async function gen(desactiver) {
    setErr("");setMsg("");
    try {await actions.genLink(event.id, desactiver);if (!desactiver) setOpen(true);} catch (ex) {setErr(ex.message);}
  }
  function copy() {
    const url = linkUrl(event.link);
    const done = () => setMsg("Lien copié !");
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, () => setMsg("Sélectionne le lien et copie-le."));else
    setMsg("Sélectionne le lien et copie-le.");
  }
  return (
    <>
      {event.link ?
      <button type="button" className="oi-btn link-on" onClick={() => {setMsg("");setOpen(true);}}>🔗 Lien unique</button> :
      <button type="button" className="oi-btn" disabled={actions.busy} onClick={() => gen(false)}>Générer un lien unique</button>}
      {err && <span className="form-err inline">{err}</span>}
      {open && event.link &&
      <window.Modal title="Lien d'inscription sans compte" onClose={() => setOpen(false)}>
          <p className="admin-help">Toute personne qui a ce lien peut s'inscrire à « {event.title} » sans créer de compte. Elle ne voit que cet événement. Les inscrits par lien apparaissent dans le roster avec le signe 🔗 et tu peux les modifier ou les retirer comme les joueurs ajoutés à la main.</p>
          <div className="link-box">
            <input className="inp" readOnly value={linkUrl(event.link)} onFocus={(e) => e.target.select()} />
            <button type="button" className="btn-primary link-copy" onClick={copy}>Copier</button>
          </div>
          {msg && <div className="form-ok">{msg}</div>}
          <div className="modal-actions">
            <button type="button" className="oi-btn" disabled={actions.busy} onClick={() => {
            if (confirm("Créer un nouveau lien ? L'ancien ne fonctionnera plus (les inscriptions déjà faites sont conservées).")) gen(false);
          }}>Nouveau lien</button>
            <button type="button" className="oi-btn danger" disabled={actions.busy} onClick={() => {
            if (confirm("Désactiver le lien ? Plus personne ne pourra s'inscrire avec (les inscriptions déjà faites sont conservées).")) {gen(true);setOpen(false);}
          }}>Désactiver le lien</button>
          </div>
        </window.Modal>
      }
    </>);
}

function ManualPlayers({ event, actions }) {
  const [form, setForm] = useState(null);
  const [err, setErr] = useState("");
  const list = event.signups.filter((s) => s.manual);
  if (list.length === 0) return null;
  const edit = (s) => setForm({ id: s.id, name: s.pseudo, realm: s.realm, faction: s.faction, cls: s.cls, spec: s.spec, status: s.status, comment: s.comment || "", ilvl: s.ilvl ? String(s.ilvl) : "", level: s.level ? String(s.level) : "" });
  return (
    <div className="manual-box">
      <div className="manual-head">
        <span className="absent-label">Joueurs sans compte ({list.length})</span>
      </div>
      {
      <div className="manual-list">
          {list.map((s) =>
        <div key={s.id} className="manual-item">
              <RosterMember s={s} dim={s.status !== "confirmed"} />
              <span className="manual-status">{(window.STATUSES[s.status] || {}).label}{s.bench ? " · remplaçant" : ""}</span>
              <button type="button" className="oi-btn" onClick={() => edit(s)}>Modifier</button>
              <button type="button" className="oi-btn danger" disabled={actions.busy} onClick={() => {
            if (confirm("Retirer " + s.pseudo + " de l'événement ?")) actions.removeManual(s.id).catch((ex) => setErr(ex.message));
          }}>Retirer</button>
            </div>
        )}
        </div>
      }
      {err && <div className="form-err">{err}</div>}
      {form && <ManualPlayerModal event={event} initial={form} busy={actions.busy} onClose={() => setForm(null)}
      onSave={(v) => actions.saveManual(event.id, v)} />}
    </div>);
}

// Groupes calculés d'un événement (JcJ : par camp ; donjon) — utilisé par les statistiques
function eventGroups(event) {
  if (event.type === "pvp") {
    const out = [];
    pvpSides(event).forEach((f) => {
      const list = sideCount(event, f);
      const resas = resasDe(event, f);
      buildGroups(list.concat(resas), regleCote(event, f)).groups.forEach((g) => out.push({ members: sansResas(g.members), faction: f }));
    });
    return out;
  }
  if (event.type === "mythic") return buildDungeonGroups(event.signups.filter((s) => s.status === "confirmed").concat(resasDe(event))).map((g) => ({ members: sansResas(g.members) }));
  return [];
}

// ---- Journal détaillé (organisateur / modération) ----
function JournalButton({ event, loadJournal }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [onglet, setOnglet] = useState("journal");
  if (!event.canEdit || !loadJournal) return null;
  async function ouvrir() {
    setOpen(true);setData(null);setErr("");
    try {setData(await loadJournal(event.id));} catch (ex) {setErr(ex.message);}
  }
  const fd = (iso) => {const t = Date.parse(iso || "");if (isNaN(t)) return iso || "—";const d = new Date(t);return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }) + " " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });};
  return (
    <>
      <button type="button" className="oi-btn" onClick={ouvrir}>Journal de l'événement</button>
      {open &&
      <window.Modal title={"Journal — " + event.title} onClose={() => setOpen(false)}>
          <div className="seg" style={{ marginBottom: 12 }}>
            <button type="button" className={"seg-btn" + (onglet === "journal" ? " on" : "")} onClick={() => setOnglet("journal")}>Historique</button>
            <button type="button" className={"seg-btn" + (onglet === "inscrits" ? " on" : "")} onClick={() => setOnglet("inscrits")}>Dates d'inscription</button>
          </div>
          {err && <div className="form-err">{err}</div>}
          {!data && !err && <div className="loading">Chargement…</div>}
          {data && onglet === "journal" && (data.journal.length ?
        <div className="journal-list">
              {data.journal.map((j, i) =>
          <div key={i} className={"journal-item" + (j.action.indexOf("erreur:") === 0 ? " erreur" : "")}>
                  <span className="journal-quand">{fd(j.quand)}</span>
                  <span className="journal-texte">{j.texte}</span>
                </div>
          )}
            </div> : <div className="org-empty">Rien n'a encore été enregistré pour cet événement.</div>)}
          {data && onglet === "inscrits" && (data.inscrits.length ?
        <div className="sb-table-wrap"><table className="sb-table">
              <thead><tr><th>Personnage</th><th>Inscrit le</th><th>Dernière modif.</th><th>Statut</th><th>Origine</th></tr></thead>
              <tbody>{data.inscrits.map((x, i) => <tr key={i}><td>{x.perso}</td><td>{fd(x.creeLe)}</td><td>{fd(x.majLe)}</td><td>{(window.STATUSES[x.statut] || {}).label}</td><td>{x.origine}</td></tr>)}</tbody>
            </table></div> : <div className="org-empty">Aucun inscrit.</div>)}
          <p className="admin-help" style={{ marginTop: 12 }}>Visible uniquement par l'organisateur de l'événement, les modérateurs et l'administrateur.</p>
        </window.Modal>
      }
    </>);
}

// ---- Petit fil d'activité public sous l'événement ----
function ActivityFeed({ event, loadActivity }) {
  const [list, setList] = useState(null);
  const [tout, setTout] = useState(false);
  const signature = event.id + "|" + event.date + event.time + (event.cancelled ? "x" : "") + "|" + event.signups.map((s) => s.id + s.status + s.faction + (s.bench ? "b" : "") + s.pseudo).join(",");
  useEffect(() => {
    let vivant = true;
    if (!loadActivity) return;
    loadActivity(event.id).then((d) => {if (vivant) setList(d.activite || []);}).catch(() => {if (vivant) setList([]);});
    return () => {vivant = false;};
  }, [signature]);
  if (!loadActivity || !list || !list.length) return null;
  const fd = (iso) => {const t = Date.parse(iso || "");if (isNaN(t)) return "";const d = new Date(t);return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) + " · " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });};
  const visibles = tout ? list : list.slice(0, 6);
  return (
    <div className="activity">
      <div className="activity-title">Activité récente</div>
      {visibles.map((a, i) =>
      <div key={i} className="activity-item"><span className="activity-quand">{fd(a.quand)}</span><span>{a.texte}</span></div>
      )}
      {list.length > 6 && <button type="button" className="link-btn" onClick={() => setTout(!tout)}>{tout ? "Voir moins" : "Voir tout (" + list.length + ")"}</button>}
    </div>);
}

// ---- Événement terminé (membres / organisateurs) ----
function EndedNotice({ event }) {
  return (
    <div className="ended-notice">
      <div className="ended-icon">⌛</div>
      <h2 className="ended-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>Cet événement est terminé</h2>
      <p>« {event.title} » s'est terminé le {fmtLong(lastDay(event), multiJours(event))}{event.endTime ? " à " + event.endTime : ""}. Il n'est plus consultable.</p>
      <p>Si tu as des questions à son sujet, rapproche-toi de l'équipe de modération ou de l'administrateur.</p>
    </div>);
}

// ---- Encart « Événement global » dans l'en-tête : diaporama ----
function fmtGlobal(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  return d.getDate() + " " + MOIS_COURTS[d.getMonth()] + " " + iso.slice(11, 16);
}
function GlobalBanner({ items, onOpen }) {
  const [i, setI] = useState(0);
  const [pause, setPause] = useState(false);
  const n = items.length;
  useEffect(() => {
    if (n < 2 || pause) return;
    const id = setInterval(() => setI((x) => (x + 1) % n), 6000);
    return () => clearInterval(id);
  }, [n, pause]);
  if (!n) return null;
  const g = items[i % n];
  const quand = g.current ? "Jusqu'au " + fmtGlobal(g.end) : "Du " + fmtGlobal(g.start) + " au " + fmtGlobal(g.end);
  const ouvrir = () => {if (onOpen) onOpen(g);else if (g.url) window.open(g.url, "_blank", "noopener");};
  return (
    <div className="global-banner cliquable" onMouseEnter={() => setPause(true)} onMouseLeave={() => setPause(false)}
    role="link" tabIndex={0} onKeyDown={(e) => {if (e.key === "Enter") ouvrir();}}
    title={g.title + " — lire l'article"}>
      <div className="gb-slide" key={g.id} onClick={ouvrir}>
        {g.image ? <img className="gb-img" src={g.image} alt="" /> : <span className="gb-img gb-noimg">★</span>}
        <span className="gb-text">
          <span className="gb-title">{g.title}</span>
          <span className="gb-when">{quand}</span>
        </span>
      </div>
      {n > 1 &&
      <span className="gb-dots">
          {items.map((x, k) => <button key={x.id} type="button" className={"gb-dot" + (k === i % n ? " on" : "")} aria-label={"Afficher " + x.title} onClick={(e) => {e.stopPropagation();setI(k);}}></button>)}
        </span>
      }
    </div>);
}

// Article complet d'un événement global
function texteArticle(t) {
  const paras = String(t || "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const liens = (ligne, k) => ligne.split(/(https?:\/\/[^\s<]+)/g).map((m, i) =>
  /^https?:\/\//.test(m) ? <a key={k + "-" + i} href={m} target="_blank" rel="noopener noreferrer">{m}</a> : m);
  return paras.map((p, i) =>
  <p key={i}>{p.split("\n").map((l, j) => <React.Fragment key={j}>{j > 0 && <br />}{liens(l, i + "-" + j)}</React.Fragment>)}</p>);
}
function ArticleView({ article, onBack, backLabel = "← Retour au planning" }) {
  if (!article) return (
    <div className="article">
      <button className="oi-btn" onClick={onBack}>{backLabel}</button>
      <div className="org-empty" style={{ marginTop: 16 }}>Cet article n'est plus disponible (l'événement est terminé).</div>
    </div>);
  const g = article;
  return (
    <article className="article">
      <button className="oi-btn" onClick={onBack}>{backLabel}</button>
      {g.image && <img className="article-img" src={g.image} alt="" />}
      <div className="gb-tag article-tag">Événement global</div>
      <h1 className="article-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>{g.title}</h1>
      <div className="article-when">Du {fmtGlobal(g.start)} au {fmtGlobal(g.end)}{g.current && <span className="cat-badge en-cours">en cours</span>}</div>
      <div className="article-body">{g.text ? texteArticle(g.text) : <p className="article-empty">Pas de texte pour cet article.</p>}</div>
      {g.url && <a className="btn-primary article-src" href={g.url} target="_blank" rel="noopener noreferrer">Lire la source ↗</a>}
    </article>);
}

// ---- « S'inscrire à un événement » : liste de tous les événements ouverts aux inscriptions ----
function EventListing({ events, onOpen, mode, onMode }) {
  const [type, setType] = useState("tous");
  const [nonInscrit, setNonInscrit] = useState(false);
  const ouverts = events.filter((e) => !e.ended && !e.hidden && !e.cancelled).
  sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const types = Object.keys(window.EVENT_TYPES).filter((k) => ouverts.some((e) => e.type === k));
  const liste = ouverts.filter((e) => (type === "tous" || e.type === type) && (!nonInscrit || !e.signups.some((s) => s.mine)));
  const parMois = [];
  liste.forEach((e) => {
    const d = parseISO(e.date);
    const cle = d.getFullYear() + "-" + d.getMonth();
    let g = parMois.find((x) => x.cle === cle);
    if (!g) parMois.push(g = { cle, titre: MONTHS_FR[d.getMonth()] + " " + d.getFullYear(), items: [] });
    g.items.push(e);
  });
  return (
    <div className="listing">
      <div className="listing-head">
        <div>
          <h2 className="panel-title" style={{ margin: 0, fontFamily: "\"Hanken Grotesk\"" }}>Événements ouverts aux inscriptions</h2>
          <div className="listing-sub">{ouverts.length} événement{ouverts.length > 1 ? "s" : ""} à venir · clique sur un événement pour voir le roster et t'inscrire</div>
        </div>
        <ModeSwitch mode={mode} onMode={onMode} />
      </div>
      <div className="listing-filters">
        <div className="seg listing-types">
          <button type="button" className={"seg-btn" + (type === "tous" ? " on" : "")} onClick={() => setType("tous")}>Tous</button>
          {types.map((k) => <button key={k} type="button" className={"seg-btn" + (type === k ? " on" : "")} onClick={() => setType(k)}>{window.EVENT_TYPES[k].label}</button>)}
        </div>
        <label className="check-line listing-check"><input type="checkbox" checked={nonInscrit} onChange={(e) => setNonInscrit(e.target.checked)} /><span>Seulement ceux où je ne suis pas inscrit</span></label>
      </div>
      {liste.length === 0 &&
      <div className="org-empty listing-empty">{ouverts.length === 0 ? "Aucun événement ouvert aux inscriptions pour le moment." : "Aucun événement ne correspond à ces filtres."}</div>}
      {parMois.map((g) =>
      <section key={g.cle} className="listing-month">
          <h3 className="listing-month-title">{g.titre}</h3>
          <div className="listing-items">
            {g.items.map((e) => <ListingRow key={e.id} event={e} onOpen={() => onOpen(e)} />)}
          </div>
        </section>
      )}
    </div>);
}

function ModeSwitch({ mode, onMode }) {
  return (
    <div className="seg mode-switch" role="group" aria-label="Affichage des événements">
      <button type="button" className={"seg-btn" + (mode !== "calendrier" ? " on" : "")} onClick={() => onMode("liste")}>Liste</button>
      <button type="button" className={"seg-btn" + (mode === "calendrier" ? " on" : "")} onClick={() => onMode("calendrier")}>Calendrier</button>
    </div>);
}

function DateCarre({ iso, an, fin }) {
  const d = parseISO(iso);
  return (
    <span className={"lr-date" + (fin ? " fin" : "")} title={fmtLong(iso, true)}>
      <span className="lr-day">{JOURS_COURTS[d.getDay()]}</span>
      <span className="lr-num">{d.getDate()}</span>
      <span className="lr-month">{MOIS_COURTS[d.getMonth()]}</span>
      {an && <span className="lr-year">{d.getFullYear()}</span>}
    </span>);
}

function ListingRow({ event, onOpen }) {
  const t = window.EVENT_TYPES[event.type] || { color: "#888" };
  const { total, bench } = rosterCounts(event);
  const mine = event.signups.filter((s) => s.mine);
  const multi = multiJours(event);
  const complet = event.cap > 0 && total >= event.cap;
  const pct = event.cap > 0 ? Math.min(100, Math.round(total / event.cap * 100)) : 0;
  return (
    <div className="listing-row" role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => {if (e.key === "Enter" || e.key === " ") {e.preventDefault();onOpen();}}}>
      <div className="er-spine" style={{ background: t.color }}></div>
      <div className="lr-dates">
        <DateCarre iso={event.date} an={multi} />
        {multi && <><span className="lr-arrow" aria-hidden="true">→</span><DateCarre iso={lastDay(event)} an fin /></>}
      </div>
      <div className="lr-main">
        <div className="lr-l1"><TypeTag type={event.type} small /><span className="lr-title">{event.title}</span>
          {event.faction && <span className="lr-faction" style={{ color: FACTION_COLORS[event.faction] || "inherit" }}>{event.faction}</span>}
        </div>
        <div className="lr-l2">{fmtPeriode(event)}</div>
        <div className="lr-l3">Organisateur : <span className="lr-orga">{event.organizer || "—"}</span></div>
      </div>
      <div className="lr-places">
        <span className="lr-count">{total}{event.cap ? " / " + event.cap : ""}<span className="lr-count-label"> inscrit{total > 1 ? "s" : ""}</span></span>
        {event.cap > 0 && <span className="lr-bar"><span style={{ width: pct + "%", background: complet ? "var(--bad)" : t.color }}></span></span>}
        {bench > 0 && <span className="lr-bench">+{bench} remplaçant{bench > 1 ? "s" : ""}</span>}
      </div>
      <div className="lr-action">
        {mine.length ?
        <span className="lr-status" title={mine.map((s) => s.pseudo + " : " + (window.STATUSES[s.status] ? window.STATUSES[s.status].label : s.status)).join("\n")}>
            ✔ Inscrit{mine.length > 1 ? " (" + mine.length + ")" : ""}
            <span className="lr-status-sub">{mine.map((s) => s.bench ? "remplaçant" : window.STATUSES[s.status] ? window.STATUSES[s.status].label : s.status).join(", ")}</span>
          </span> :
        <span className="btn-primary lr-cta">{complet ? "Liste d'attente" : "S'inscrire"}</span>}
      </div>
    </div>);
}

Object.assign(window, {
  GlobalBanner, fmtGlobal, ArticleView, EventListing, ModeSwitch,
  fmtHours, eventGroups, covers, lastDay, JournalButton, ActivityFeed, EndedNotice,
  OrgaButton, ManualPlayers, ManualAddButton, ManualPlayerForm, LinkButton, PointagePanel,
  CalendarView, EventRow, RosterView, PointsFiche, multiJours, fmtPeriode, RoleIcon, SignupForm, TypeTag, RoleChip, ClassDot, CapBar,
  rosterCounts, invLine, fmtLong, fmtShort, parseISO, MONTHS_FR, todayISO
});