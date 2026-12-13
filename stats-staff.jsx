// stats-staff.jsx — Statistiques détaillées, réservées à l'administrateur et aux modérateurs.
// Les données brutes viennent de l'action « statistiques » ; tous les calculs sont faits ici.

// ───────────── Référentiels ─────────────
const DPS_TYPE = {
  "Chevalier de la mort": { Givre: "melee", Impie: "melee" },
  "Chasseur de démons": { "Dévastation": "melee" },
  Druide: { "Équilibre": "caster", Farouche: "melee" },
  "Évocateur": { "Dévastation": "caster", Augmentation: "caster" },
  Chasseur: { "Maîtrise des bêtes": "distance", "Précision": "distance", Survie: "melee" },
  Mage: { Arcane: "caster", Feu: "caster", Givre: "caster" },
  Moine: { "Marche-vent": "melee" },
  Paladin: { Vindicte: "melee" },
  "Prêtre": { Ombre: "caster" },
  Voleur: { Assassinat: "melee", "Hors-la-loi": "melee", Finesse: "melee" },
  Chaman: { "Élémentaire": "caster", "Amélioration": "melee" },
  "Démoniste": { Affliction: "caster", "Démonologie": "caster", Destruction: "caster" },
  Guerrier: { Armes: "melee", Fureur: "melee" }
};
const DPS_TYPE_LABEL = { melee: "Mêlée", distance: "Distance (physique)", caster: "Lanceur de sorts" };

// Buffs et utilitaires de raid apportés par chaque classe
const BUFFS = [
  { nom: "Héroïsme / Furie sanguinaire", classes: ["Chaman", "Mage", "Chasseur", "Évocateur"] },
  { nom: "Résurrection en combat", classes: ["Druide", "Chevalier de la mort", "Démoniste", "Paladin"] },
  { nom: "Intelligence des Arcanes", classes: ["Mage"] },
  { nom: "Robustesse (endurance)", classes: ["Prêtre"] },
  { nom: "Cri de guerre (puissance d'attaque)", classes: ["Guerrier"] },
  { nom: "Marque du fauve (polyvalence)", classes: ["Druide"] },
  { nom: "Toucher mystique (dégâts physiques)", classes: ["Moine"] },
  { nom: "Marque du chaos (dégâts magiques)", classes: ["Chasseur de démons"] },
  { nom: "Furie-du-ciel", classes: ["Chaman"] },
  { nom: "Bénédiction du bronze", classes: ["Évocateur"] },
  { nom: "Marque du chasseur", classes: ["Chasseur"] },
  { nom: "Rugissement de masse (vitesse)", classes: ["Druide"] },
  { nom: "Portail démoniaque / pierre de soins", classes: ["Démoniste"] }
];

const JOURS_FR = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const ACTION_LABELS = {
  creerCompte: "Création de compte", connexion: "Connexion", sauverPerso: "Personnage enregistré", supprimerPerso: "Personnage supprimé",
  inscrire: "Inscription", desinscrire: "Désinscription", ajouterJoueurManuel: "Ajout manuel", inscrireParLien: "Inscription via lien",
  desinscrireParLien: "Désinscription via lien", genererLien: "Lien unique", creerEvenement: "Création d'événement",
  modifierEvenement: "Modification d'événement", supprimerEvenement: "Suppression d'événement", annulerEvenement: "Annulation / rétablissement",
  modifierInscription: "Présence / retrait (orga)", placerGroupe: "Déplacement de groupe", reinitialiserGroupes: "Groupes remis en auto",
  pointer: "Pointage", changerCodeInvitation: "Code d'invitation", changerRole: "Changement de rôle", changerMotDePasse: "Mot de passe changé",
  reinitialiserMotDePasse: "Mot de passe réinitialisé", supprimerCompte: "Compte supprimé", sauverCategorie: "Catégorie enregistrée",
  supprimerCategorie: "Catégorie supprimée", deplacerCategorie: "Catégorie déplacée", sauverParametres: "Paramètres du site", sauverBareme: "Barème des points", exporterBase: "Copie de la base téléchargée",
  changerEffectif: "Effectif de la guilde", promu: "Remplaçant → titulaire", mis_remplacant: "Passé remplaçant", deconnexion: "Déconnexion",
  place_liberee: "Place libérée", sauverGlobal: "Événement global enregistré", supprimerGlobal: "Événement global supprimé",
  sauverPreferences: "Préférences d'affichage", supprimerMonCompte: "Compte supprimé (par son titulaire)",
  signalerProbleme: "Problème signalé", traiterSignalement: "Signalement traité"
};
const actionLabel = (a) => a.indexOf("erreur:") === 0 ? "Erreur — " + (ACTION_LABELS[a.slice(7)] || a.slice(7)) : ACTION_LABELS[a] || a;

// ───────────── Outils ─────────────
const H = 3600000, J = 86400000;
const tsOf = (iso) => {const t = Date.parse(iso || "");return isNaN(t) ? null : t;};
const debutEv = (e) => new Date(e.date + "T" + (e.time || "00:00") + ":00").getTime();
const moy = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const mediane = (a) => {if (!a.length) return null;const b = [...a].sort((x, y) => x - y);const m = Math.floor(b.length / 2);return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2;};
const pc = (n, d) => d ? Math.round(n / d * 100) : null;
const f1 = (x, d = 1) => x == null || isNaN(x) ? "—" : Number(x).toFixed(d).replace(".", ",");
const fPct = (x) => x == null ? "—" : x + " %";
const fDuree = (ms) => {
  if (ms == null || isNaN(ms)) return "—";
  const a = Math.abs(ms);
  if (a < H) return Math.round(a / 60000) + " min";
  if (a < 2 * J) return f1(a / H) + " h";
  return f1(a / J) + " j";
};
const fDate = (iso) => {const t = tsOf(iso);if (t == null) return iso || "—";const d = new Date(t);return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit" }) + " " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });};
const fJour = (iso) => window.fmtShort ? window.fmtShort(iso) : iso;
const minutes = (hhmm) => {if (!/^\d{2}:\d{2}$/.test(hhmm || "")) return null;const [h, m] = hhmm.split(":").map(Number);return h * 60 + m;};
const compter = (arr, keyFn) => {const m = {};arr.forEach((x) => {const k = keyFn(x);if (k == null || k === "") return;m[k] = (m[k] || 0) + 1;});return m;};
const trierObj = (m) => Object.entries(m).sort((a, b) => b[1] - a[1]);
const moisDe = (iso) => String(iso || "").slice(0, 7);
const semaineDe = (dateIso) => {const d = new Date(dateIso + "T12:00:00");const j = (d.getDay() + 6) % 7;d.setDate(d.getDate() - j);return window.isoDate(d);};
const actif = (s) => s.status !== "absent" && !s.bench;
const cleJoueur = (s) => s.compteId || "m:" + s.charId;

// ───────────── Petits composants d'affichage ─────────────
function Tuile({ label, value, sub, warn }) {
  return (
    <div className={"stat-tile" + (warn ? " warn" : "")}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {sub && <span className="stat-sub">{sub}</span>}
    </div>);
}
function Tuiles({ children }) {return <div className="stat-grid">{children}</div>;}
function Bloc({ titre, note, children, wide }) {
  return (
    <section className={"sb-bloc" + (wide ? " wide" : "")}>
      <h3 className="sb-titre">{titre}</h3>
      {note && <p className="sb-note">{note}</p>}
      {children}
    </section>);
}
function Vide({ children }) {return <div className="sb-vide">{children || "Pas encore de données."}</div>;}
function Barres({ items, max, fmt, colorFn, limit }) {
  const list = limit ? items.slice(0, limit) : items;
  if (!list.length) return <Vide />;
  const m = max || Math.max(...list.map((x) => x[1]), 1);
  return (
    <div className="sb-bars">
      {list.map(([label, v, extra], i) =>
      <div key={label + i} className="sb-bar-row">
          <span className="sb-bar-label" title={label}>{label}</span>
          <span className="sb-bar-track"><span className="sb-bar-fill" style={{ width: Math.max(2, v / m * 100) + "%", background: colorFn ? colorFn(label) : undefined }}></span></span>
          <span className="sb-bar-val">{fmt ? fmt(v, extra) : v}</span>
        </div>
      )}
    </div>);
}
function Histo({ points, fmt, hauteur }) {
  if (!points.length || points.every((p) => !p[1])) return <Vide />;
  const m = Math.max(...points.map((p) => p[1]), 1);
  return (
    <div className="sb-histo" style={{ height: hauteur || 120 }}>
      {points.map(([label, v], i) =>
      <div key={label + i} className="sb-col" title={label + " : " + (fmt ? fmt(v) : v)}>
          <span className="sb-col-val">{v ? fmt ? fmt(v) : v : ""}</span>
          <span className="sb-col-fill" style={{ height: v / m * 100 + "%" }}></span>
          <span className="sb-col-label">{label}</span>
        </div>
      )}
    </div>);
}
function Tableau({ cols, rows, vide, limit }) {
  if (!rows.length) return <Vide>{vide}</Vide>;
  const list = limit ? rows.slice(0, limit) : rows;
  return (
    <div className="sb-table-wrap">
      <table className="sb-table">
        <thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>{list.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
      </table>
      {limit && rows.length > limit && <div className="sb-note">… et {rows.length - limit} de plus.</div>}
    </div>);
}
const couleurClasse = (c) => window.CLASSES[c] ? window.CLASSES[c].color : undefined;
const couleurRole = (r) => ({ Tank: "#5B8DEF", Soigneur: "#3FB950", DPS: "#D8434A" })[r];
const ROLE_FR = { tank: "Tank", heal: "Soigneur", dps: "DPS" };

// ───────────── Préparation des données ─────────────
function preparer(stats, periode) {
  const now = Date.now();
  const depuis = periode === "tout" ? 0 : now - Number(periode) * J;
  const todayIso = window.todayISO();
  const tous = stats.events.map((e) => ({ ...e, start: debutEv(e) }));
  const evs = tous.filter((e) => e.start >= depuis || periode === "tout").sort((a, b) => a.start - b.start);
  const actifsEv = evs.filter((e) => !e.cancelled);
  const passes = actifsEv.filter((e) => e.date < todayIso);
  const signups = [];
  actifsEv.forEach((e) => e.signups.forEach((s) => signups.push({ ...s, ev: e })));
  const journal = stats.journal.filter((j) => (tsOf(j.quand) || 0) >= depuis);
  const comptesById = {};
  stats.comptes.forEach((c) => {comptesById[c.id] = c;});
  const evById = {};
  tous.forEach((e) => {evById[e.id] = e;});
  const debutJournal = stats.journal.length ? stats.journal[0].quand : null;
  return { tous, evs, actifsEv, passes, signups, journal, comptesById, evById, debutJournal, todayIso, depuis, now };
}

// ───────────── Sections ─────────────
function SecInscriptions({ D, stats }) {
  const { signups, actifsEv, journal } = D;
  const persos = new Set(signups.map((s) => s.charId)).size;
  const comptes = new Set(signups.filter((s) => s.compteId).map((s) => s.compteId)).size;
  const avec = signups.filter((s) => !s.manual).length;
  const manuel = signups.filter((s) => s.manual && !s.viaLink).length;
  const lien = signups.filter((s) => s.viaLink).length;
  const retraits = journal.filter((j) => j.action === "desinscrire" || j.action === "desinscrireParLien" || j.action === "modifierInscription" && j.d.retirer).length;
  const modifs = journal.filter((j) => (j.action === "inscrire" || j.action === "ajouterJoueurManuel" || j.action === "inscrireParLien") && j.d.nouvelle === false).length;
  const nouvelles = journal.filter((j) => (j.action === "inscrire" || j.action === "ajouterJoueurManuel" || j.action === "inscrireParLien") && j.d.nouvelle === true).length;
  const avecCap = actifsEv.filter((e) => e.cap > 0);
  const remplissage = avecCap.map((e) => [e.title + " (" + fJour(e.date) + ")", Math.min(100, pc(window.rosterCounts(e).total, e.cap))]);
  const benchs = actifsEv.map((e) => window.rosterCounts(e).bench);
  const promus = journal.filter((j) => j.action === "promu");
  const attentes = promus.map((j) => {
    const s = signups.find((x) => x.id === j.insId);
    const t0 = s ? tsOf(s.creeLe) : null;
    return t0 ? tsOf(j.quand) - t0 : null;
  }).filter((x) => x != null);
  // courbes
  const parJour = {};
  const parHeure = Array(24).fill(0);
  signups.forEach((s) => {
    const t = tsOf(s.creeLe);if (t == null) return;
    const d = new Date(t);
    parJour[window.isoDate(d)] = (parJour[window.isoDate(d)] || 0) + 1;
    parHeure[d.getHours()]++;
  });
  const jours = [];
  for (let i = 59; i >= 0; i--) {const d = window.isoDate(new Date(Date.now() - i * J));jours.push([d.slice(8) + "/" + d.slice(5, 7), parJour[d] || 0]);}
  // vitesse de remplissage : temps entre création de l'événement et la n-ième inscription (n = capacité)
  const vitesses = avecCap.map((e) => {
    const t0 = tsOf(e.creeLe);
    const ts = e.signups.filter((s) => s.status !== "absent").map((s) => tsOf(s.creeLe)).filter((x) => x != null).sort((a, b) => a - b);
    if (t0 == null || ts.length < e.cap) return null;
    return { e, plein: ts[e.cap - 1] - t0, moitie: ts[Math.ceil(e.cap / 2) - 1] - t0 };
  }).filter(Boolean);
  const delaisOuv = signups.map((s) => {const a = tsOf(s.ev.creeLe), b = tsOf(s.creeLe);return a != null && b != null ? b - a : null;}).filter((x) => x != null && x >= 0);
  const delaisAvant = signups.map((s) => {const b = tsOf(s.creeLe);return b != null ? s.ev.start - b : null;}).filter((x) => x != null);
  const refusCode = journal.filter((j) => j.action === "erreur:creerCompte" && /code/i.test(j.d.message || "")).length;
  return (
    <>
      <Tuiles>
        <Tuile label="Inscriptions" value={signups.length} sub={actifsEv.length ? f1(signups.length / actifsEv.length) + " par événement" : null} />
        <Tuile label="Personnages distincts" value={persos} />
        <Tuile label="Comptes distincts" value={comptes} />
        <Tuile label="Avec compte" value={fPct(pc(avec, signups.length))} sub={avec + " inscriptions"} />
        <Tuile label="Sans compte" value={manuel + lien} sub={manuel + " ajout manuel · " + lien + " via lien"} />
        <Tuile label="Liste d'attente moyenne" value={f1(moy(benchs) || 0)} sub={"remplaçants par événement"} />
      </Tuiles>
      <div className="sb-grid">
        <Bloc titre="Avec ou sans compte" note="Le code Discord sert à créer un compte : une inscription « avec compte » est donc validée par le code ; « sans compte » = ajout manuel par l'organisateur ou inscription via le lien unique.">
          <Barres items={[["Avec compte", avec], ["Ajout manuel", manuel], ["Via le lien unique", lien]]} fmt={(v) => v + " (" + fPct(pc(v, signups.length)) + ")"} />
        </Bloc>
        <Bloc titre="Annulées et modifiées" note="Depuis la mise en place du journal.">
          <Tuiles>
            <Tuile label="Nouvelles (journal)" value={nouvelles} />
            <Tuile label="Modifiées" value={modifs} sub={fPct(pc(modifs, nouvelles)) + " des nouvelles"} />
            <Tuile label="Retirées" value={retraits} sub={fPct(pc(retraits, nouvelles)) + " des nouvelles"} />
            <Tuile label="Refus (code invalide)" value={refusCode} sub="à la création de compte" />
          </Tuiles>
        </Bloc>
        <Bloc titre="Taux de remplissage" note={"Moyenne : " + fPct(Math.round(moy(remplissage.map((r) => r[1])) || 0)) + " sur " + avecCap.length + " événements limités en places."}>
          <Barres items={remplissage.sort((a, b) => b[1] - a[1])} max={100} fmt={(v) => v + " %"} limit={12} />
        </Bloc>
        <Bloc titre="Liste d'attente" note="Remplaçants actuels et passages remplaçant → titulaire enregistrés dans le journal.">
          <Tuiles>
            <Tuile label="Remplaçants actuels" value={benchs.reduce((a, b) => a + b, 0)} />
            <Tuile label="Promus titulaires" value={promus.length} />
            <Tuile label="Attente moyenne" value={fDuree(moy(attentes))} sub="avant de passer titulaire" />
          </Tuiles>
        </Bloc>
        <Bloc titre="Inscriptions par jour (60 derniers jours)" wide>
          <Histo points={jours} />
        </Bloc>
        <Bloc titre="Heure des inscriptions">
          <Histo points={parHeure.map((v, h) => [h + "h", v])} />
        </Bloc>
        <Bloc titre="Vitesse de remplissage" note="Temps entre la création de l'événement et le moment où il est à moitié plein, puis plein.">
          <Tuiles>
            <Tuile label="Moitié des places" value={fDuree(moy(vitesses.map((v) => v.moitie)))} />
            <Tuile label="Complet" value={fDuree(moy(vitesses.map((v) => v.plein)))} sub={vitesses.length + " événement(s) complet(s)"} />
          </Tuiles>
        </Bloc>
        <Bloc titre="Délais">
          <Tuiles>
            <Tuile label="Création → inscription" value={fDuree(moy(delaisOuv))} sub={"médiane " + fDuree(mediane(delaisOuv))} />
            <Tuile label="Inscription → événement" value={fDuree(moy(delaisAvant))} sub={"médiane " + fDuree(mediane(delaisAvant))} />
          </Tuiles>
        </Bloc>
      </div>
    </>);
}

function composition(list) {
  const actifs = list.filter(actif);
  const roles = compter(actifs, (s) => ROLE_FR[s.role]);
  const classes = compter(actifs, (s) => s.cls);
  const specs = compter(actifs, (s) => s.spec + " " + s.cls);
  const races = compter(actifs.filter((s) => s.race), (s) => s.race);
  const factions = compter(actifs, (s) => s.faction);
  const dps = compter(actifs.filter((s) => s.role === "dps"), (s) => DPS_TYPE_LABEL[(DPS_TYPE[s.cls] || {})[s.spec]] || "Autre");
  const royaumes = compter(actifs.filter((s) => s.realm), (s) => s.realm);
  const ilvls = actifs.map((s) => s.ilvl).filter((x) => x > 0);
  return { actifs, roles, classes, specs, races, factions, dps, royaumes, ilvls };
}
function couverture(list) {
  const cls = new Set(list.filter(actif).map((s) => s.cls));
  return BUFFS.map((b) => [b.nom, b.classes.filter((c) => cls.has(c)).length > 0]);
}

function SecComposition({ D }) {
  const [type, setType] = React.useState("raid");
  const evs = D.actifsEv.filter((e) => type === "tout" || e.type === type);
  const list = [];
  evs.forEach((e) => e.signups.forEach((s) => list.push({ ...s, ev: e })));
  const C = composition(list);
  const n = C.actifs.length;
  // couverture des buffs : % des événements qui ont chaque buff
  const cov = BUFFS.map((b) => {
    const ok = evs.filter((e) => e.signups.some((s) => actif(s) && b.classes.includes(s.cls))).length;
    return [b.nom, pc(ok, evs.length) || 0];
  });
  // manquants / surnombre (par rapport à une répartition équilibrée des 13 classes)
  const parEv = evs.map((e) => {
    const a = e.signups.filter(actif);
    const c = compter(a, (s) => s.cls);
    const attendu = a.length / 13;
    return {
      e,
      manquantes: Object.keys(window.CLASSES).filter((k) => !c[k]),
      surnombre: Object.entries(c).filter(([, v]) => v >= 3 && v > attendu * 2).map(([k, v]) => k + " ×" + v)
    };
  });
  // équilibre des groupes
  const grp = [];
  evs.filter((e) => e.type === "pvp" || e.type === "mythic").forEach((e) => {
    window.eventGroups(e).forEach((g, i) => {
      if (!g.members.length) return;
      const il = g.members.map((m) => m.ilvl).filter((x) => x > 0);
      grp.push([e.title + " · " + fJour(e.date), (g.faction ? g.faction + " " : "") + "G" + (i + 1), g.members.length,
      ["tank", "heal", "dps"].map((r) => g.members.filter((m) => m.role === r).length).join(" / "), il.length ? Math.round(moy(il)) : "—"]);
    });
  });
  const il = C.ilvls;
  return (
    <>
      <div className="sb-filtres">
        <span className="field-label">Type d'événement</span>
        <div className="seg">
          {[["raid", "Raids"], ["mythic", "Donjons"], ["pvp", "JcJ"], ["social", "Autres"], ["tout", "Tous"]].map(([k, l]) =>
          <button key={k} type="button" className={"seg-btn" + (type === k ? " on" : "")} onClick={() => setType(k)}>{l}</button>)}
        </div>
        <span className="sb-note">{evs.length} événement(s), {n} participations (titulaires présents ou incertains).</span>
      </div>
      <div className="sb-grid">
        <Bloc titre="Tank / Soigneur / DPS">
          <Barres items={trierObj(C.roles)} fmt={(v) => v + " (" + fPct(pc(v, n)) + ")"} colorFn={couleurRole} />
        </Bloc>
        <Bloc titre="DPS : mêlée / distance / lanceurs">
          <Barres items={trierObj(C.dps)} fmt={(v) => v + " (" + fPct(pc(v, Object.values(C.dps).reduce((a, b) => a + b, 0))) + ")"} />
        </Bloc>
        <Bloc titre="Classes">
          <Barres items={trierObj(C.classes)} colorFn={couleurClasse} fmt={(v) => v + " (" + fPct(pc(v, n)) + ")"} />
        </Bloc>
        <Bloc titre="Spécialisations">
          <Barres items={trierObj(C.specs)} limit={15} fmt={(v) => v + " (" + fPct(pc(v, n)) + ")"} />
        </Bloc>
        <Bloc titre="Races">
          <Barres items={trierObj(C.races)} limit={12} />
        </Bloc>
        <Bloc titre="Factions et royaumes">
          <Barres items={trierObj(C.factions)} colorFn={(f) => f === "Horde" ? "#D8434A" : "#4A8FE7"} />
          <div style={{ height: 12 }}></div>
          <Barres items={trierObj(C.royaumes)} limit={10} />
        </Bloc>
        <Bloc titre="Couverture des buffs et utilitaires" note="Part des événements où au moins une classe apporte le buff.">
          <Barres items={cov} max={100} fmt={(v) => v + " %"} colorFn={() => undefined} />
        </Bloc>
        <Bloc titre="Niveau d'objet (ilvl déclaré)" note="Renseigné à l'inscription (facultatif). Le niveau des personnages n'est pas suivi : ils sont tous au niveau maximum.">
          <Tuiles>
            <Tuile label="Moyen" value={il.length ? Math.round(moy(il)) : "—"} sub={il.length + " déclaration(s)"} />
            <Tuile label="Médian" value={il.length ? Math.round(mediane(il)) : "—"} />
            <Tuile label="Min / max" value={il.length ? Math.min(...il) + " / " + Math.max(...il) : "—"} />
          </Tuiles>
        </Bloc>
        <Bloc titre="Classes manquantes ou en surnombre" wide note="Par événement, comparé à une répartition équilibrée des 13 classes.">
          <Tableau cols={["Événement", "Inscrits", "Classes manquantes", "En surnombre"]} limit={12}
          rows={parEv.slice().reverse().map((x) => [x.e.title + " · " + fJour(x.e.date), x.e.signups.filter(actif).length, x.manquantes.length ? x.manquantes.join(", ") : "aucune", x.surnombre.join(", ") || "—"])} />
        </Bloc>
        <Bloc titre="Équilibre des groupes (JcJ et donjons)" wide>
          <Tableau cols={["Événement", "Groupe", "Joueurs", "Tank / Heal / DPS", "ilvl moyen"]} rows={grp.reverse()} limit={20} vide="Aucun groupe sur la période." />
        </Bloc>
      </div>
    </>);
}

function participationsParCompte(D) {
  // participations = titulaires (présents/incertains) sur les événements passés, dans l'ordre chronologique
  const parCompte = {};
  D.passes.forEach((e, idx) => {
    const vus = new Set();
    e.signups.forEach((s) => {
      if (!s.compteId) return;
      const p = parCompte[s.compteId] || (parCompte[s.compteId] = { inscrit: 0, present: 0, evIdx: [], persos: [], specs: [] });
      if (!vus.has(s.compteId)) {p.inscrit++;vus.add(s.compteId);}
      if (actif(s) && !p.evIdx.includes(idx)) {p.present++;p.evIdx.push(idx);}
      p.persos.push([idx, s.pseudo, s.spec]);
    });
  });
  return parCompte;
}

function SecJoueurs({ D, stats, onEffectif, busy }) {
  const [eff, setEff] = React.useState(String(stats.effectif || ""));
  const persosParCompte = compter(stats.persos, (p) => p.compteId);
  const nbs = Object.values(persosParCompte);
  const multi = nbs.filter((n) => n > 1).length;
  const avecCompte = D.signups.filter((s) => s.compteId);
  const mains = avecCompte.filter((s) => s.principal).length;
  const persosTop = trierObj(compter(D.signups.filter(actif), (s) => s.pseudo + (s.realm ? "-" + s.realm : ""))).slice(0, 12);
  const P = participationsParCompte(D);
  const nom = (id) => D.comptesById[id] ? D.comptesById[id].nom : "?";
  // séries consécutives (sur la suite chronologique de tous les événements passés)
  const series = Object.entries(P).map(([id, p]) => {
    const idx = [...p.evIdx].sort((a, b) => a - b);
    let best = 0, cur = 0, prev = -2;
    idx.forEach((i) => {cur = i === prev + 1 ? cur + 1 : 1;best = Math.max(best, cur);prev = i;});
    return { id, nom: nom(id), present: p.present, inscrit: p.inscrit, best, taux: pc(p.present, D.passes.length) };
  }).sort((a, b) => b.present - a.present || b.best - a.best);
  // changements de perso / spé entre deux événements consécutifs du même compte
  const changements = Object.entries(P).map(([id, p]) => {
    const parEv = {};
    p.persos.forEach(([i, pseudo, spec]) => {(parEv[i] || (parEv[i] = [])).push(pseudo + " (" + spec + ")");});
    const seq = Object.keys(parEv).map(Number).sort((a, b) => a - b).map((i) => parEv[i].sort().join(" + "));
    let n = 0;
    for (let k = 1; k < seq.length; k++) if (seq[k] !== seq[k - 1]) n++;
    return [nom(id), n, seq.length];
  }).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
  // nouveaux / récurrents et rétention d'un événement au suivant
  const dejaVus = new Set();
  const nr = D.passes.map((e, i) => {
    const joueurs = new Set(e.signups.filter(actif).map(cleJoueur));
    let nouveaux = 0;
    joueurs.forEach((k) => {if (!dejaVus.has(k)) nouveaux++;});
    joueurs.forEach((k) => dejaVus.add(k));
    const suivant = D.passes[i + 1];
    const ret = suivant ? pc([...joueurs].filter((k) => suivant.signups.some((s) => actif(s) && cleJoueur(s) === k)).length, joueurs.size) : null;
    return { e, total: joueurs.size, nouveaux, ret };
  });
  const retMoy = moy(nr.filter((x) => x.ret != null).map((x) => x.ret));
  const actifs90 = new Set(D.signups.filter((s) => s.compteId && s.ev.start > Date.now() - 90 * J).map((s) => s.compteId)).size;
  return (
    <>
      <Tuiles>
        <Tuile label="Personnages par compte" value={f1(moy(nbs) || 0)} sub={stats.persos.length + " personnages · " + Object.keys(persosParCompte).length + " comptes"} />
        <Tuile label="Comptes multi-personnages" value={multi} sub={fPct(pc(multi, nbs.length)) + " des comptes"} />
        <Tuile label="Inscriptions avec le main" value={fPct(pc(mains, avecCompte.length))} sub={"rerolls : " + fPct(pc(avecCompte.length - mains, avecCompte.length))} />
        <Tuile label="Rétention" value={fPct(retMoy == null ? null : Math.round(retMoy))} sub="joueurs revenus à l'événement suivant" />
        <Tuile label="Comptes actifs (90 j)" value={actifs90} sub={stats.effectif ? fPct(pc(actifs90, stats.effectif)) + " de l'effectif" : "effectif non renseigné"} />
      </Tuiles>
      <div className="sb-grid">
        <Bloc titre="Effectif de la guilde / du Discord" note="Sert à calculer le taux d'inscription par rapport aux membres.">
          <div className="sb-inline">
            <input className="inp" type="number" min="0" value={eff} onChange={(e) => setEff(e.target.value)} style={{ maxWidth: 140 }} />
            <button type="button" className="btn-primary sb-btn" disabled={busy} onClick={() => onEffectif(eff)}>Enregistrer</button>
          </div>
        </Bloc>
        <Bloc titre="Personnages les plus inscrits">
          <Barres items={persosTop} />
        </Bloc>
        <Bloc titre="Fidélité : les plus assidus" wide note="Participations comme titulaire aux événements passés de la période ; série = événements consécutifs sans en manquer un.">
          <Tableau cols={["Compte", "Participations", "Inscrit à", "Taux de présence", "Meilleure série"]} limit={20}
          rows={series.map((x) => [x.nom, x.present, x.inscrit + " év.", fPct(x.taux), x.best])} />
        </Bloc>
        <Bloc titre="Nouveaux et récurrents par événement" wide>
          <Tableau cols={["Événement", "Joueurs", "Nouveaux", "Récurrents", "Revenus au suivant"]} limit={15}
          rows={nr.slice().reverse().map((x) => [x.e.title + " · " + fJour(x.e.date), x.total, x.nouveaux, x.total - x.nouveaux, fPct(x.ret)])} />
        </Bloc>
        <Bloc titre="Changements de personnage ou de spé" note="Nombre de fois où le compte change de personnage ou de spécialisation d'un événement à l'autre.">
          <Tableau cols={["Compte", "Changements", "Événements"]} rows={changements} limit={12} vide="Aucun changement." />
        </Bloc>
      </div>
    </>);
}

function SecPresence({ D }) {
  const pointes = D.passes.filter((e) => e.signups.some((s) => s.pointage));
  const list = [];
  pointes.forEach((e) => e.signups.forEach((s) => list.push({ ...s, ev: e })));
  const avecP = list.filter((s) => s.pointage);
  const n = (f) => avecP.filter((s) => f(s.pointage)).length;
  const attendus = avecP.filter((s) => s.status === "confirmed" && !s.bench);
  const noShow = attendus.filter((s) => s.pointage === "absent").length;
  const benchPointes = avecP.filter((s) => s.bench);
  const appeles = benchPointes.filter((s) => window.ptPresent(s.pointage)).length;
  // par joueur
  const parJ = {};
  avecP.forEach((s) => {
    const k = s.compteId ? D.comptesById[s.compteId] ? D.comptesById[s.compteId].nom : "?" : s.pseudo + " (sans compte)";
    const p = parJ[k] || (parJ[k] = { n: 0, ok: 0, retard: 0, abs: 0, pts: 0, seq: [] });
    p.n++;if (window.ptPresent(s.pointage)) p.ok++;if (window.ptRetard(s.pointage)) p.retard++;if (window.ptAbsent(s.pointage)) p.abs++;
    p.pts += window.ptPoints(s.pointage);
    p.seq.push([s.ev.start, s.pointage]);
  });
  const retours = Object.entries(parJ).filter(([, p]) => {
    const seq = p.seq.sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    let abs = 0;
    for (const x of seq) {if (window.ptAbsent(x)) abs++;else {if (abs >= 2) return true;abs = 0;}}
    return false;
  }).map(([k]) => k);
  const parMois = {};
  avecP.forEach((s) => {const m = moisDe(s.ev.date);const p = parMois[m] || (parMois[m] = [0, 0]);p[0]++;if (window.ptPresent(s.pointage)) p[1]++;});
  // annulations tardives (moins de 24 h avant)
  const tardives = D.journal.filter((j) => {
    const ev = D.evById[j.evId];
    if (!ev) return false;
    const retrait = j.action === "desinscrire" || j.action === "desinscrireParLien" || j.action === "modifierInscription" && (j.d.retirer || j.d.statut === "absent") || j.action === "inscrire" && j.d.statut === "absent";
    const t = tsOf(j.quand);
    return retrait && t != null && t <= ev.start && ev.start - t < 24 * H;
  });
  return (
    <>
      {!avecP.length && <div className="sb-info">Le pointage se fait par l'organisateur après l'événement (bouton « Pointage de la présence » sous le roster). Les statistiques de présence apparaîtront dès les premiers pointages.</div>}
      <Tuiles>
        <Tuile label="Événements pointés" value={pointes.length} sub={"sur " + D.passes.length + " passés"} />
        <Tuile label="Présents à l'heure" value={n((p) => p === "present")} sub={fPct(pc(n((p) => p === "present"), avecP.length))} />
        <Tuile label="En retard" value={n(window.ptRetard)} sub={n((p) => p === "retard_np") + " non prévenu(s)"} />
        <Tuile label="Absents" value={n(window.ptAbsent)} sub={n((p) => p === "absent") + " non prévenu(s)"} />
        <Tuile label="No-show" value={fPct(pc(noShow, attendus.length))} sub={noShow + " titulaires « Présent » non venus"} warn={pc(noShow, attendus.length) > 20} />
        <Tuile label="Remplaçants appelés" value={appeles} sub={"taux " + fPct(pc(appeles, benchPointes.length))} />
        <Tuile label="Annulations tardives" value={tardives.length} sub="moins de 24 h avant" />
      </Tuiles>
      <div className="sb-grid">
        <Bloc titre="Points et présence par joueur" wide note={"Barème : " + window.POINTAGE_CODES.map((k) => window.POINTAGE_LABELS[k] + " " + window.fmtPoints(window.BAREME[k])).join(" · ")}>
          <Tableau cols={["Joueur", "Points", "Pointé", "Présence", "Retards", "Absences"]} limit={25}
          rows={Object.entries(parJ).sort((a, b) => b[1].pts - a[1].pts || b[1].n - a[1].n).map(([k, p]) => [k, (p.pts > 0 ? "+" : "") + p.pts, p.n, fPct(pc(p.ok, p.n)), p.retard, p.abs])} />
        </Bloc>
        <Bloc titre="Présence par événement" wide>
          <Tableau cols={["Événement", "Pointés", "Présents", "Retards", "Absents", "Taux"]} limit={15}
          rows={pointes.slice().reverse().map((e) => {
            const p = e.signups.filter((s) => s.pointage);
            const c = (f) => p.filter((s) => f(s.pointage)).length;
            return [e.title + " · " + fJour(e.date), p.length, c((x) => x === "present"), c(window.ptRetard), c(window.ptAbsent), fPct(pc(c(window.ptPresent), p.length))];
          })} />
        </Bloc>
        <Bloc titre="Présence dans le temps (par mois)">
          <Histo points={Object.entries(parMois).sort().map(([m, [t, ok]]) => [m.slice(5) + "/" + m.slice(2, 4), pc(ok, t)])} fmt={(v) => v + " %"} />
        </Bloc>
        <Bloc titre="Reviennent après plusieurs absences" note="Au moins 2 absences pointées d'affilée, puis de nouveau présent.">
          {retours.length ? <div className="sb-chips">{retours.map((k) => <span key={k} className="dh-badge">{k}</span>)}</div> : <Vide />}
        </Bloc>
        <Bloc titre="Annulations tardives" wide>
          <Tableau cols={["Quand", "Qui", "Événement", "Avant le début"]} limit={15}
          rows={tardives.slice().reverse().map((j) => [fDate(j.quand), j.acteur || "—", D.evById[j.evId].title, fDuree(D.evById[j.evId].start - tsOf(j.quand))])} />
        </Bloc>
      </div>
    </>);
}

function SecGroupes({ D }) {
  const evs = D.actifsEv.filter((e) => e.type === "pvp" || e.type === "mythic");
  const tailles = [];
  const nbGroupes = [];
  const sigs = {};
  const paires = {};
  evs.forEach((e) => {
    const gs = window.eventGroups(e).filter((g) => g.members.length);
    nbGroupes.push(gs.length);
    const vusEnsemble = new Set();
    gs.forEach((g) => {
      tailles.push(g.members.length);
      const sig = ["tank", "heal", "dps"].map((r) => g.members.filter((m) => m.role === r).length);
      const k = (e.type === "pvp" ? "JcJ " : "Donjon ") + sig[0] + "T " + sig[1] + "H " + sig[2] + "D";
      sigs[k] = (sigs[k] || 0) + 1;
      const noms = g.members.map((m) => m.pseudo).sort();
      for (let a = 0; a < noms.length; a++) for (let b = a + 1; b < noms.length; b++) {
        const k2 = noms[a] + " & " + noms[b];
        (paires[k2] || (paires[k2] = { ens: 0, sep: 0 })).ens++;
        vusEnsemble.add(k2);
      }
    });
    const tous = gs.flatMap((g) => g.members.map((m) => m.pseudo)).sort();
    for (let a = 0; a < tous.length; a++) for (let b = a + 1; b < tous.length; b++) {
      const k2 = tous[a] + " & " + tous[b];
      if (!vusEnsemble.has(k2) && paires[k2]) paires[k2].sep++;
      else if (!vusEnsemble.has(k2)) paires[k2] = { ens: 0, sep: 1 };
    }
  });
  const score = (k) => {
    const m = k.match(/(\d+)T (\d+)H (\d+)D/);if (!m) return 0;
    const [t, h, d] = m.slice(1).map(Number);
    const ideal = k.indexOf("Donjon") === 0 ? [1, 1, 3] : [0, 1, Math.max(1, t + h + d - 1)];
    const ecart = Math.abs(t - ideal[0]) + Math.abs(h - ideal[1]) + Math.abs(d - ideal[2]);
    return Math.max(0, 100 - ecart * 25);
  };
  const deplacements = D.journal.filter((j) => j.action === "placerGroupe");
  const deplaces = new Set(deplacements.map((j) => j.insId)).size;
  const totalGroupes = evs.reduce((a, e) => a + e.signups.length, 0);
  const avantDebut = evs.map((e) => {
    const t = deplacements.filter((j) => j.evId === e.id).map((j) => tsOf(j.quand)).filter((x) => x != null);
    return t.length ? e.start - Math.max(...t) : null;
  }).filter((x) => x != null);
  const ensemble = Object.entries(paires).filter(([, v]) => v.ens >= 2).sort((a, b) => b[1].ens - a[1].ens);
  const separes = Object.entries(paires).filter(([, v]) => v.sep >= 2 && v.ens === 0).sort((a, b) => b[1].sep - a[1].sep);
  return (
    <>
      <Tuiles>
        <Tuile label="Événements à groupes" value={evs.length} />
        <Tuile label="Groupes par événement" value={f1(moy(nbGroupes) || 0)} />
        <Tuile label="Taille moyenne" value={f1(moy(tailles) || 0)} />
        <Tuile label="Déplacements manuels" value={deplacements.length} sub="depuis le journal" />
        <Tuile label="Joueurs déplacés" value={fPct(pc(deplaces, totalGroupes))} sub="par rapport au placement automatique" />
        <Tuile label="Dernier ajustement" value={fDuree(moy(avantDebut))} sub="avant le début (moyenne)" />
      </Tuiles>
      <div className="sb-grid">
        <Bloc titre="Compositions les plus fréquentes" note="Score d'équilibre : 100 = 1 tank / 1 soigneur / 3 DPS en donjon, 1 soigneur par groupe en JcJ.">
          <Tableau cols={["Composition", "Fois", "Équilibre"]} rows={trierObj(sigs).map(([k, v]) => [k, v, score(k) + " / 100"])} limit={12} />
        </Bloc>
        <Bloc titre="Souvent placés ensemble">
          <Tableau cols={["Joueurs", "Ensemble", "Séparés"]} rows={ensemble.map(([k, v]) => [k, v.ens, v.sep])} limit={12} vide="Pas encore de paire récurrente." />
        </Bloc>
        <Bloc titre="Toujours séparés" note="Au même événement au moins 2 fois, jamais dans le même groupe.">
          <Tableau cols={["Joueurs", "Séparés"]} rows={separes.map(([k, v]) => [k, v.sep])} limit={12} vide="Aucun." />
        </Bloc>
      </div>
    </>);
}

function SecEvenements({ D, stats }) {
  const [pas, setPas] = React.useState("mois");
  const types = window.EVENT_TYPES;
  const cle = (e) => pas === "mois" ? moisDe(e.date) : semaineDe(e.date);
  const parPeriode = {};
  D.evs.forEach((e) => {const k = cle(e);const p = parPeriode[k] || (parPeriode[k] = { n: 0, inscrits: 0 });p.n++;p.inscrits += window.rosterCounts(e).total;});
  const periodes = Object.keys(parPeriode).sort();
  const lab = (k) => pas === "mois" ? k.slice(5) + "/" + k.slice(2, 4) : k.slice(8) + "/" + k.slice(5, 7);
  const parType = trierObj(compter(D.evs, (e) => (types[e.type] || {}).label || e.type));
  const jours = Array(7).fill(0).map(() => [0, 0]);
  const heures = {};
  D.passes.forEach((e) => {
    const d = new Date(e.start).getDay();
    const t = window.rosterCounts(e).total;
    jours[d][0]++;jours[d][1] += t;
    const h = (e.time || "").slice(0, 2) + "h";
    const p = heures[h] || (heures[h] = [0, 0]);p[0]++;p[1] += t;
  });
  const annules = D.evs.filter((e) => e.cancelled);
  const reportes = D.journal.filter((j) => j.action === "modifierEvenement" && j.d.reporte);
  const durees = D.passes.filter((e) => e.realEnd).map((e) => {
    const deb = minutes(e.time), prev = minutes(e.endTime), reel = minutes(e.realEnd);
    const norm = (x) => x < deb ? x + 1440 : x;
    return { e, prevue: prev == null ? null : norm(prev) - deb, reelle: norm(reel) - deb };
  });
  const avecPrevue = durees.filter((d) => d.prevue != null);
  const comp = Object.keys(types).map((t) => {
    const l = D.passes.filter((e) => e.type === t);
    if (!l.length) return null;
    const rempl = l.filter((e) => e.cap).map((e) => pc(window.rosterCounts(e).total, e.cap));
    const vit = l.filter((e) => e.cap).map((e) => {
      const ts = e.signups.map((s) => tsOf(s.creeLe)).filter((x) => x != null).sort((a, b) => a - b);
      const t0 = tsOf(e.creeLe);
      return t0 != null && ts.length >= e.cap ? ts[e.cap - 1] - t0 : null;
    }).filter((x) => x != null);
    return [types[t].label, l.length, f1(moy(l.map((e) => window.rosterCounts(e).total))), fPct(rempl.length ? Math.round(moy(rempl)) : null), fDuree(moy(vit))];
  }).filter(Boolean);
  const orgas = trierObj(compter(D.evs, (e) => e.organizer || "?"));
  return (
    <>
      <Tuiles>
        <Tuile label="Événements" value={D.evs.length} sub={D.passes.length + " passés"} />
        <Tuile label="Taille moyenne" value={f1(moy(D.passes.map((e) => window.rosterCounts(e).total)) || 0)} sub="inscrits par événement passé" />
        <Tuile label="Annulés" value={annules.length} />
        <Tuile label="Reportés" value={reportes.length} sub="date ou heure modifiée" />
        <Tuile label="Durée réelle" value={durees.length ? fDuree(moy(durees.map((d) => d.reelle)) * 60000) : "—"}
        sub={avecPrevue.length ? "prévue " + fDuree(moy(avecPrevue.map((d) => d.prevue)) * 60000) : durees.length ? "moyenne" : "à saisir au pointage"} />
      </Tuiles>
      <div className="sb-grid">
        <Bloc titre="Événements par période" wide>
          <div className="seg sb-seg">
            {[["semaine", "Par semaine"], ["mois", "Par mois"]].map(([k, l]) => <button key={k} type="button" className={"seg-btn" + (pas === k ? " on" : "")} onClick={() => setPas(k)}>{l}</button>)}
          </div>
          <Histo points={periodes.map((k) => [lab(k), parPeriode[k].n])} />
        </Bloc>
        <Bloc titre="Taille moyenne dans le temps">
          <Histo points={periodes.map((k) => [lab(k), Math.round(parPeriode[k].inscrits / parPeriode[k].n)])} />
        </Bloc>
        <Bloc titre="Par type">
          <Barres items={parType} colorFn={(l) => (Object.values(types).find((t) => t.label === l) || {}).color} />
        </Bloc>
        <Bloc titre="Jours les plus populaires" note="Nombre d'événements et inscrits moyens.">
          <Barres items={[1, 2, 3, 4, 5, 6, 0].map((d) => [JOURS_FR[d], jours[d][0] ? Math.round(jours[d][1] / jours[d][0]) : 0, jours[d][0]])} fmt={(v, n) => v + " inscrits · " + n + " év."} />
        </Bloc>
        <Bloc titre="Créneaux horaires">
          <Barres items={Object.entries(heures).sort().map(([h, [n, t]]) => [h, Math.round(t / n), n])} fmt={(v, n) => v + " inscrits · " + n + " év."} />
        </Bloc>
        <Bloc titre="Comparaison par type" wide>
          <Tableau cols={["Type", "Événements", "Inscrits moyens", "Remplissage", "Temps pour être complet"]} rows={comp} />
        </Bloc>
        <Bloc titre="Organisateurs les plus actifs">
          <Barres items={orgas} limit={10} />
        </Bloc>
        <Bloc titre="Durée prévue / réelle">
          <Tableau cols={["Événement", "Prévue", "Réelle", "Écart"]} limit={10}
          rows={durees.slice().reverse().map((d) => [d.e.title + " · " + fJour(d.e.date), d.prevue == null ? "—" : fDuree(d.prevue * 60000), fDuree(d.reelle * 60000), d.prevue == null ? "—" : (d.reelle >= d.prevue ? "+" : "−") + fDuree((d.reelle - d.prevue) * 60000)])} />
        </Bloc>
        <Bloc titre="Annulés et reportés">
          <Tableau cols={["Événement", "Quoi"]} limit={12}
          rows={[...annules.map((e) => [e.title + " · " + fJour(e.date), "Annulé"]), ...reportes.map((j) => [(D.evById[j.evId] || {}).title || "?", "Reporté : " + j.d.avant + " → " + j.d.apres])]} />
        </Bloc>
      </div>
    </>);
}

function SecCode({ D, stats }) {
  const j = D.journal;
  const ok = j.filter((x) => x.action === "creerCompte" && x.d.codeOk);
  const ko = j.filter((x) => x.action === "erreur:creerCompte" && /code/i.test(x.d.message || ""));
  const changements = j.filter((x) => x.action === "changerCodeInvitation");
  const codes = new Set(ok.map((x) => String(x.d.code || "").toLowerCase()).filter(Boolean));
  // abandons : échecs (par session, à défaut par nom) jamais suivis d'une réussite
  const cleDe = (x) => x.sid || "nom:" + String(x.d.nom || "").toLowerCase();
  const reussis = new Set(ok.map(cleDe));
  const echecsPar = {};
  ko.forEach((x) => {const k = cleDe(x);(echecsPar[k] || (echecsPar[k] = [])).push(x);});
  const abandons = Object.keys(echecsPar).filter((k) => !reussis.has(k));
  const suspects = Object.entries(echecsPar).filter(([, l]) => l.length >= 3);
  // rafales de créations (≥ 5 comptes en moins d'une heure) : code possiblement partagé hors Discord
  const ts = ok.map((x) => tsOf(x.quand)).sort((a, b) => a - b);
  const rafales = [];
  for (let i = 0; i + 4 < ts.length; i++) if (ts[i + 4] - ts[i] < H) rafales.push(ts[i]);
  return (
    <>
      <div className="sb-info">Sur ce site, le code Discord est demandé <strong>une seule fois, à la création du compte</strong> (pas à chaque inscription). Le délai « inscription → validation » n'existe donc pas : la validation est immédiate.</div>
      <Tuiles>
        <Tuile label="Codes acceptés" value={ok.length} sub="comptes créés" />
        <Tuile label="Codes refusés" value={ko.length} />
        <Tuile label="Taux de réussite" value={fPct(pc(ok.length, ok.length + ko.length))} />
        <Tuile label="Changements de code" value={changements.length} />
        <Tuile label="Codes différents utilisés" value={codes.size} />
        <Tuile label="Abandons" value={abandons.length} sub="refusés sans réussite ensuite" warn={abandons.length > 3} />
      </Tuiles>
      <div className="sb-grid">
        <Bloc titre="Changements de code" wide>
          <Tableau cols={["Quand", "Par", "Ancien", "Nouveau"]} rows={changements.slice().reverse().map((x) => [fDate(x.quand), x.acteur, x.d.ancien || "—", x.d.nouveau || "—"])} vide="Aucun changement depuis la mise en place du journal." />
        </Bloc>
        <Bloc titre="Anomalies" note="Au moins 3 essais ratés depuis la même session (ou le même nom), et rafales de 5 créations de comptes en moins d'une heure.">
          <Tableau cols={["Session / nom", "Essais ratés", "Dernier essai", "Codes tentés"]}
          rows={suspects.map(([k, l]) => [k.indexOf("nom:") === 0 ? k.slice(4) : "session " + k.slice(0, 6) + "… (" + (l[0].d.nom || "?") + ")", l.length, fDate(l[l.length - 1].quand), [...new Set(l.map((x) => x.d.code))].join(", ")])}
          vide="Rien de suspect." />
          {rafales.length > 0 && <div className="sb-info warn">⚠ {rafales.length} rafale(s) de créations de comptes, la première le {fDate(new Date(rafales[0]).toISOString())}.</div>}
        </Bloc>
        <Bloc titre="Dernières tentatives refusées">
          <Tableau cols={["Quand", "Nom tenté", "Code tenté"]} rows={ko.slice().reverse().map((x) => [fDate(x.quand), x.d.nom || "—", x.d.code || "(vide)"])} limit={15} />
        </Bloc>
      </div>
    </>);
}

function SecRoles({ D, stats }) {
  const [fAction, setFAction] = React.useState("");
  const [fActeur, setFActeur] = React.useState("");
  const [q, setQ] = React.useState("");
  const [page, setPage] = React.useState(0);
  const roles = compter(stats.comptes, (c) => c.role);
  const L = window.ROLE_LABELS || {};
  const roleDe = (id) => D.comptesById[id] ? D.comptesById[id].role : id ? "?" : "";
  const staff = D.journal.filter((j) => ["moderateur", "admin"].includes(roleDe(j.compteId)));
  const parRole = trierObj(compter(D.journal.filter((j) => j.compteId), (j) => L[roleDe(j.compteId)] || roleDe(j.compteId)));
  const droits = D.journal.filter((j) => j.action === "changerRole");
  const actions = [...new Set(D.journal.map((j) => j.action))].sort();
  const acteurs = [...new Set(D.journal.map((j) => j.acteur).filter(Boolean))].sort();
  const filtre = D.journal.filter((j) => (!fAction || j.action === fAction) && (!fActeur || j.acteur === fActeur) &&
  (!q || JSON.stringify(j.d).toLowerCase().includes(q.toLowerCase()) || ((D.evById[j.evId] || {}).title || "").toLowerCase().includes(q.toLowerCase()))).reverse();
  const parPage = 50;
  const details = (j) => {
    const e = D.evById[j.evId];
    const d = Object.entries(j.d).filter(([k]) => !["persoId", "cibleId"].includes(k)).map(([k, v]) => k + " : " + (typeof v === "object" ? JSON.stringify(v) : v)).join(" · ");
    return (e ? "« " + e.title + " » " : "") + d;
  };
  return (
    <>
      <Tuiles>
        {["admin", "moderateur", "membre"].map((r) => <Tuile key={r} label={L[r] || r} value={roles[r] || 0} />)}
        <Tuile label="Actions journalisées" value={D.journal.length} sub={D.debutJournal ? "depuis le " + fDate(D.debutJournal) : "journal vide"} />
      </Tuiles>
      <div className="sb-grid">
        <Bloc titre="Actions de l'administration et des modérateurs">
          <Barres items={trierObj(compter(staff, (j) => actionLabel(j.action)))} limit={12} />
        </Bloc>
        <Bloc titre="Activité par rôle">
          <Barres items={parRole} />
        </Bloc>
        <Bloc titre="Droits attribués ou retirés" wide>
          <Tableau cols={["Quand", "Par", "Compte", "Avant", "Après"]} rows={droits.slice().reverse().map((j) => [fDate(j.quand), j.acteur, j.d.cible || "?", L[j.d.avant] || j.d.avant, L[j.d.role] || j.d.role])} vide="Aucun changement de rôle depuis la mise en place du journal." />
        </Bloc>
        <Bloc titre="Journal d'audit" wide note="Qui a fait quoi, quand.">
          <div className="sb-filtres">
            <select className="inp" value={fAction} onChange={(e) => {setFAction(e.target.value);setPage(0);}}>
              <option value="">Toutes les actions</option>
              {actions.map((a) => <option key={a} value={a}>{actionLabel(a)}</option>)}
            </select>
            <select className="inp" value={fActeur} onChange={(e) => {setFActeur(e.target.value);setPage(0);}}>
              <option value="">Tout le monde</option>
              {acteurs.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
            <input className="inp" placeholder="Rechercher (événement, perso, code…)" value={q} onChange={(e) => {setQ(e.target.value);setPage(0);}} />
          </div>
          <Tableau cols={["Quand", "Qui", "Action", "Détails"]} rows={filtre.slice(page * parPage, page * parPage + parPage).map((j) => [fDate(j.quand), j.acteur || "—", actionLabel(j.action), details(j)])} />
          {filtre.length > parPage &&
          <div className="sb-pages">
              <button type="button" className="oi-btn" disabled={page === 0} onClick={() => setPage(page - 1)}>← Plus récent</button>
              <span>{page * parPage + 1}–{Math.min(filtre.length, page * parPage + parPage)} sur {filtre.length}</span>
              <button type="button" className="oi-btn" disabled={(page + 1) * parPage >= filtre.length} onClick={() => setPage(page + 1)}>Plus ancien →</button>
            </div>
          }
        </Bloc>
      </div>
    </>);
}

function SecFrequentation({ D, stats }) {
  const v = stats.visites.filter((x) => (tsOf(x[0] + ":00Z") || 0) >= D.depuis - J);
  const sessions = new Set(v.map((x) => x[1]));
  const parJour = {};
  v.forEach((x) => {const d = x[0].slice(0, 10);const p = parJour[d] || (parJour[d] = { vues: 0, s: new Set() });p.vues++;p.s.add(x[1]);});
  const jours = [];
  for (let i = 29; i >= 0; i--) {const d = window.isoDate(new Date(Date.now() - i * J));jours.push([d.slice(8) + "/" + d.slice(5, 7), parJour[d] ? parJour[d].s.size : 0]);}
  const appareilParSession = {};
  v.forEach((x) => {appareilParSession[x[1]] = x[3] ? "Mobile" : "Ordinateur";});
  const pages = compter(v, (x) => ({ member: "S'inscrire à un événement", organizer: "Organiser un événement", stats: "Statistiques", admin: "Administration", lien: "Lien unique" })[x[2]] || x[2]);
  const connectes = new Set(v.filter((x) => x[4]).map((x) => x[1])).size;
  const inscritsSid = new Set(D.journal.filter((j) => j.sid && (j.action === "inscrire" || j.action === "inscrireParLien") && j.d.nouvelle).map((j) => j.sid));
  const conv = [...sessions].filter((s) => inscritsSid.has(s)).length;
  const comptesInscrits = new Set(D.journal.filter((j) => j.action === "inscrire" && j.compteId).map((j) => j.compteId));
  const comptesModif = new Set(D.journal.filter((j) => j.action === "inscrire" && j.d.nouvelle === false && j.compteId).map((j) => j.compteId));
  const erreurs = D.journal.filter((j) => j.action.indexOf("erreur:") === 0);
  return (
    <>
      <div className="sb-info">Compteur intégré au site (pas d'outil externe ni de cookie publicitaire) : une session = un onglet ouvert, un appareil = mobile ou ordinateur selon l'écran.</div>
      <Tuiles>
        <Tuile label="Visiteurs (sessions)" value={sessions.size} sub={connectes + " connectés à un compte"} />
        <Tuile label="Pages vues" value={v.length} sub={sessions.size ? f1(v.length / sessions.size) + " par session" : null} />
        <Tuile label="Conversion" value={fPct(pc(conv, sessions.size))} sub={conv + " session(s) avec une nouvelle inscription"} />
        <Tuile label="Reviennent modifier" value={fPct(pc(comptesModif.size, comptesInscrits.size))} sub="des comptes qui s'inscrivent" />
        <Tuile label="Erreurs" value={erreurs.length} sub="formulaires refusés et erreurs serveur" warn={erreurs.some((e) => e.d.type === "exception")} />
      </Tuiles>
      <div className="sb-grid">
        <Bloc titre="Visiteurs par jour (30 jours)" wide>
          <Histo points={jours} />
        </Bloc>
        <Bloc titre="Appareils">
          <Barres items={trierObj(compter(Object.values(appareilParSession), (x) => x))} fmt={(n) => n + " (" + fPct(pc(n, sessions.size)) + ")"} />
        </Bloc>
        <Bloc titre="Pages vues">
          <Barres items={trierObj(pages)} />
        </Bloc>
        <Bloc titre="Erreurs par action">
          <Barres items={trierObj(compter(erreurs, (e) => (ACTION_LABELS[e.action.slice(7)] || e.action.slice(7)) + (e.d.type === "exception" ? " (serveur)" : "")))} limit={12} />
        </Bloc>
        <Bloc titre="Dernières erreurs" wide>
          <Tableau cols={["Quand", "Qui", "Action", "Message"]} rows={erreurs.slice().reverse().map((e) => [fDate(e.quand), e.acteur || e.d.nom || "—", ACTION_LABELS[e.action.slice(7)] || e.action.slice(7), e.d.message || ""])} limit={20} />
        </Bloc>
      </div>
    </>);
}

function SecTechnique({ D, stats }) {
  // doublons : même nom + royaume inscrit deux fois au même événement
  const doublons = [];
  D.actifsEv.forEach((e) => {
    const c = compter(e.signups, (s) => (s.pseudo + "-" + (s.realm || "")).toLowerCase());
    Object.entries(c).filter(([, n]) => n > 1).forEach(([k, n]) => doublons.push([e.title + " · " + fJour(e.date), k, n]));
  });
  const nomsPersos = {};
  stats.persos.forEach((p) => {const k = (p.nom + "-" + p.realm).toLowerCase();(nomsPersos[k] || (nomsPersos[k] = new Set())).add(p.compteId);});
  const multiComptes = Object.entries(nomsPersos).filter(([, s]) => s.size > 1);
  const incomplets = [
  ...stats.persos.filter((p) => !p.realm || !p.race || !p.spec).map((p) => ["Personnage", p.nom, (D.comptesById[p.compteId] || {}).nom || "?", [!p.realm && "royaume", !p.race && "race", !p.spec && "spé"].filter(Boolean).join(", ")]),
  ...D.signups.filter((s) => s.manual && !s.realm).map((s) => ["Inscription sans compte", s.pseudo, s.ev.title, "royaume"])];
  const tech = stats.tech.slice(-30);
  const tot = tech.reduce((a, t) => a + t.n, 0);
  const ms = tech.reduce((a, t) => a + t.ms, 0);
  const actions = {};
  tech.forEach((t) => Object.entries(t.a || {}).forEach(([k, n]) => {actions[k] = (actions[k] || 0) + n;}));
  const cellules = stats.tailles.reduce((a, t) => a + t.cellules, 0);
  return (
    <>
      <Tuiles>
        <Tuile label="Doublons possibles" value={doublons.length + multiComptes.length} warn={doublons.length > 0} />
        <Tuile label="Données incomplètes" value={incomplets.length} />
        <Tuile label="Requêtes (30 j)" value={tot} sub={tech.length ? f1(tot / tech.length, 0) + " par jour" : null} />
        <Tuile label="Temps de réponse moyen" value={tot ? Math.round(ms / tot) + " ms" : "—"} sub={tech.length ? "max " + Math.max(...tech.map((t) => t.max)) + " ms" : null} />
        <Tuile label="Remplissage du Google Sheet" value={fPct(Math.max(1, pc(cellules, 10000000)))} sub={cellules.toLocaleString("fr-FR") + " cellules sur 10 millions"} />
      </Tuiles>
      <div className="sb-grid">
        <Bloc titre="Requêtes par jour">
          <Histo points={tech.map((t) => [t.jour.slice(8) + "/" + t.jour.slice(5, 7), t.n])} />
        </Bloc>
        <Bloc titre="Temps de réponse moyen par jour (ms)">
          <Histo points={tech.map((t) => [t.jour.slice(8) + "/" + t.jour.slice(5, 7), t.n ? Math.round(t.ms / t.n) : 0])} />
        </Bloc>
        <Bloc titre="Quotas Apps Script" note="Limites d'un compte Google gratuit : 6 minutes par exécution, 30 exécutions simultanées, 20 000 appels d'URL externes par jour (le site n'en fait aucun). Les requêtes du site durent en général moins d'une seconde.">
          <Tableau cols={["Jour", "Requêtes", "Erreurs", "Plus longue"]} rows={tech.slice().reverse().map((t) => [fJour(t.jour), t.n, t.err, t.max + " ms"])} limit={10} />
        </Bloc>
        <Bloc titre="Actions les plus appelées">
          <Barres items={trierObj(actions).map(([k, n]) => [ACTION_LABELS[k] || k, n])} limit={12} />
        </Bloc>
        <Bloc titre="Volume du Google Sheet">
          <Tableau cols={["Onglet", "Lignes", "Colonnes"]} rows={stats.tailles.map((t) => [t.table, t.lignes, t.colonnes])} />
        </Bloc>
        <Bloc titre="Doublons possibles" wide>
          <Tableau cols={["Où", "Personnage", "Nombre"]} rows={[...doublons, ...multiComptes.map(([k, s]) => ["Personnages de comptes différents", k, s.size + " comptes"])]} vide="Aucun doublon." />
        </Bloc>
        <Bloc titre="Données incomplètes" wide>
          <Tableau cols={["Type", "Nom", "Compte / événement", "Manque"]} rows={incomplets} limit={20} vide="Tout est complet." />
        </Bloc>
      </div>
    </>);
}

function SecApercu({ D, stats, go }) {
  const C = composition(D.signups);
  const pointes = D.signups.filter((s) => s.pointage && s.ev.date < D.todayIso);
  const presence = pc(pointes.filter((s) => window.ptPresent(s.pointage)).length, pointes.length);
  const aVenir = D.actifsEv.filter((e) => e.date >= D.todayIso);
  const prochains = aVenir.slice(0, 5);
  return (
    <>
      {D.debutJournal ?
      <div className="sb-info">Le journal des actions est actif depuis le <strong>{fDate(D.debutJournal)}</strong> : les statistiques d'historique (modifications, annulations, code, temps d'attente, fréquentation…) se remplissent à partir de cette date.</div> :
      <div className="sb-info">Le journal des actions vient d'être activé : les statistiques d'historique se rempliront au fil des prochaines actions.</div>}
      <Tuiles>
        <Tuile label="Événements" value={D.evs.length} sub={D.passes.length + " passés · " + aVenir.length + " à venir"} />
        <Tuile label="Inscriptions" value={D.signups.length} sub={f1(D.actifsEv.length ? D.signups.length / D.actifsEv.length : 0) + " par événement"} />
        <Tuile label="Comptes" value={stats.comptes.length} sub={stats.persos.length + " personnages"} />
        <Tuile label="Présence réelle" value={fPct(presence)} sub={pointes.length ? pointes.length + " pointages" : "pas encore de pointage"} />
        <Tuile label="Tank / Heal / DPS" value={(C.roles.Tank || 0) + " / " + (C.roles.Soigneur || 0) + " / " + (C.roles.DPS || 0)} />
        <Tuile label="Visiteurs (30 j)" value={new Set(stats.visites.filter((x) => (tsOf(x[0] + ":00Z") || 0) > Date.now() - 30 * J).map((x) => x[1])).size} />
      </Tuiles>
      <div className="sb-grid">
        <Bloc titre="Prochains événements">
          <Tableau cols={["Événement", "Date", "Inscrits", "Remplaçants"]} rows={prochains.map((e) => {const c = window.rosterCounts(e);return [<a className="sb-lien" onClick={() => go("fiche-ev", e.id)}>{e.title}</a>, fJour(e.date), c.total + (e.cap ? " / " + e.cap : ""), c.bench];})} />
        </Bloc>
        <Bloc titre="Classes les plus jouées">
          <Barres items={trierObj(C.classes)} limit={8} colorFn={couleurClasse} />
        </Bloc>
        <Bloc titre="Dernières actions">
          <Tableau cols={["Quand", "Qui", "Action"]} rows={D.journal.slice(-10).reverse().map((j) => [fDate(j.quand), j.acteur || "—", actionLabel(j.action)])} vide="Journal vide pour l'instant." />
        </Bloc>
      </div>
    </>);
}

// Fiche d'un événement
function FicheEvenement({ D, evId, setEvId }) {
  const liste = D.tous.slice().sort((a, b) => b.start - a.start);
  const e = D.evById[evId] || liste[0];
  if (!e) return <Vide>Aucun événement.</Vide>;
  const C = composition(e.signups);
  const c = window.rosterCounts(e);
  const cov = couverture(e.signups);
  const ts = e.signups.map((s) => tsOf(s.creeLe)).filter((x) => x != null).sort((a, b) => a - b);
  const courbe = {};
  ts.forEach((t, i) => {courbe[window.isoDate(new Date(t))] = i + 1;});
  const journal = D.journal.filter((j) => j.evId === e.id).reverse();
  const p = e.signups.filter((s) => s.pointage);
  return (
    <>
      <div className="sb-filtres">
        <select className="inp" value={e.id} onChange={(x) => setEvId(x.target.value)}>
          {liste.map((x) => <option key={x.id} value={x.id}>{fJour(x.date)} — {x.title}{x.cancelled ? " (annulé)" : ""}</option>)}
        </select>
      </div>
      <Tuiles>
        <Tuile label="Inscrits" value={c.total + (e.cap ? " / " + e.cap : "")} sub={e.cap ? "remplissage " + fPct(pc(c.total, e.cap)) : null} />
        <Tuile label="Remplaçants" value={c.bench} />
        <Tuile label="Tank / Heal / DPS" value={(C.roles.Tank || 0) + " / " + (C.roles.Soigneur || 0) + " / " + (C.roles.DPS || 0)} />
        <Tuile label="ilvl moyen" value={C.ilvls.length ? Math.round(moy(C.ilvls)) : "—"} />
        <Tuile label="Présence réelle" value={p.length ? fPct(pc(p.filter((s) => window.ptPresent(s.pointage)).length, p.length)) : "—"} sub={p.length ? p.length + " pointés" : "non pointé"} />
        <Tuile label="Durée" value={e.realEnd ? e.time + " – " + e.realEnd : window.fmtHours(e)} sub={e.realEnd ? "réelle" : "prévue"} />
      </Tuiles>
      <div className="sb-grid">
        <Bloc titre="Classes"><Barres items={trierObj(C.classes)} colorFn={couleurClasse} /></Bloc>
        <Bloc titre="Buffs et utilitaires">
          <div className="sb-chips">{cov.map(([n, ok]) => <span key={n} className={"dh-badge " + (ok ? "ok" : "ko")}>{ok ? "✓" : "✗"} {n}</span>)}</div>
        </Bloc>
        <Bloc titre="Inscriptions dans le temps (cumul)">
          <Histo points={Object.entries(courbe).map(([d, n]) => [d.slice(8) + "/" + d.slice(5, 7), n])} />
        </Bloc>
        <Bloc titre="Historique de l'événement" wide>
          <Tableau cols={["Quand", "Qui", "Action", "Détails"]} limit={30}
          rows={journal.map((j) => [fDate(j.quand), j.acteur || "—", actionLabel(j.action), Object.entries(j.d).filter(([k]) => k !== "persoId").map(([k, v]) => k + " : " + v).join(" · ")])} vide="Aucune action journalisée pour cet événement." />
        </Bloc>
      </div>
    </>);
}

// Fiche d'un joueur (compte)
function FicheJoueur({ D, stats, compteId, setCompteId }) {
  const comptes = stats.comptes.slice().sort((a, b) => a.nom.localeCompare(b.nom));
  const c = D.comptesById[compteId] || comptes[0];
  if (!c) return <Vide>Aucun compte.</Vide>;
  const persos = stats.persos.filter((p) => p.compteId === c.id);
  const ins = D.signups.filter((s) => s.compteId === c.id).sort((a, b) => b.ev.start - a.ev.start);
  const passes = ins.filter((s) => s.ev.date < D.todayIso);
  const evPasses = new Set(passes.map((s) => s.ev.id));
  const presentEv = new Set(passes.filter(actif).map((s) => s.ev.id));
  const pointes = ins.filter((s) => s.pointage);
  const parType = trierObj(compter([...presentEv].map((id) => D.evById[id]), (e) => window.EVENT_TYPES[e.type].label));
  const journal = D.journal.filter((j) => j.compteId === c.id).reverse();
  return (
    <>
      <div className="sb-filtres">
        <select className="inp" value={c.id} onChange={(x) => setCompteId(x.target.value)}>
          {comptes.map((x) => <option key={x.id} value={x.id}>{x.nom} ({(window.ROLE_LABELS || {})[x.role] || x.role})</option>)}
        </select>
      </div>
      <Tuiles>
        <Tuile label="Rôle" value={(window.ROLE_LABELS || {})[c.role] || c.role} sub={"compte créé le " + fDate(c.creeLe)} />
        <Tuile label="Personnages" value={persos.length} />
        <Tuile label="Participations" value={presentEv.size} sub={"sur " + evPasses.size + " événements passés inscrits"} />
        <Tuile label="Taux de participation" value={fPct(pc(presentEv.size, D.passes.length))} sub={"des " + D.passes.length + " événements passés"} />
        <Tuile label="Présence réelle" value={pointes.length ? fPct(pc(pointes.filter((s) => window.ptPresent(s.pointage)).length, pointes.length)) : "—"} sub={pointes.filter((s) => window.ptRetard(s.pointage)).length + " retard(s) · " + pointes.filter((s) => window.ptAbsent(s.pointage)).length + " absence(s) · " + window.fmtPoints(pointes.reduce((t, s) => t + window.ptPoints(s.pointage), 0))} />
      </Tuiles>
      <div className="sb-grid">
        <Bloc titre="Personnages">
          <Tableau cols={["Nom", "Classe / spé", "Royaume", "Inscriptions"]} rows={persos.map((p) => [p.nom + (p.principal ? " ★" : ""), p.cls + " · " + p.spec, p.realm || "—", ins.filter((s) => s.persoId === p.id).length])} />
        </Bloc>
        <Bloc titre="Participations par type"><Barres items={parType} /></Bloc>
        <Bloc titre="Événements" wide>
          <Tableau cols={["Date", "Événement", "Personnage", "Statut", "Pointage"]} limit={25}
          rows={ins.map((s) => [fJour(s.ev.date), s.ev.title, s.pseudo + " (" + s.spec + ")", s.bench ? "remplaçant" : (window.STATUSES[s.status] || {}).label, (window.POINTAGE_LABELS[s.pointage] ? window.POINTAGE_LABELS[s.pointage] + " (" + window.fmtPoints(window.ptPoints(s.pointage)) + ")" : "—")])} />
        </Bloc>
        <Bloc titre="Activité" wide>
          <Tableau cols={["Quand", "Action", "Événement"]} limit={25} rows={journal.map((j) => [fDate(j.quand), actionLabel(j.action), (D.evById[j.evId] || {}).title || "—"])} vide="Aucune action journalisée." />
        </Bloc>
      </div>
    </>);
}

// ───────────── Page ─────────────
const STAFF_TABS = [
["apercu", "Vue d'ensemble"], ["inscriptions", "Inscriptions"], ["composition", "Composition"], ["joueurs", "Joueurs"],
["presence", "Présence"], ["groupes", "Groupes"], ["evenements", "Événements"], ["code", "Code Discord"],
["roles", "Rôles et journal"], ["frequentation", "Fréquentation"], ["technique", "Qualité et technique"],
["fiche-ev", "Fiche événement"], ["fiche-joueur", "Fiche joueur"], ["classements", "Classements"]];

const STAFF_LABEL = Object.fromEntries(STAFF_TABS);
// 5 rubriques (menu de gauche), les pages en onglets à l'intérieur
const STAFF_GROUPS = [
["Vue d'ensemble", "Chiffres clés, classements", ["apercu", "classements"]],
["Activité", "Inscriptions, présence, fréquentation", ["inscriptions", "presence", "evenements", "frequentation"]],
["Joueurs", "Composition, joueurs, groupes", ["composition", "joueurs", "groupes"]],
["Fiches", "Un événement ou un joueur", ["fiche-ev", "fiche-joueur"]],
["Suivi", "Code, rôles, technique", ["code", "roles", "technique"]]];

function StaffStats({ api, events, comptes }) {
  const [stats, setStats] = React.useState(null);
  const [err, setErr] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [tab, setTab] = React.useState("apercu");
  const [periode, setPeriode] = React.useState("tout");
  const [evId, setEvId] = React.useState("");
  const [compteId, setCompteId] = React.useState("");
  async function charger() {
    setBusy(true);
    try {const d = await api("statistiques");setStats(d.stats);setErr("");} catch (e) {setErr(e.message);} finally {setBusy(false);}
  }
  React.useEffect(() => {charger();}, []);
  const D = React.useMemo(() => stats ? preparer(stats, periode) : null, [stats, periode]);
  const go = (t, id) => {if (t === "fiche-ev") setEvId(id);setTab(t);};
  async function onEffectif(v) {
    setBusy(true);
    try {const d = await api("changerEffectif", { effectif: v });setStats(d.stats);} catch (e) {setErr(e.message);} finally {setBusy(false);}
  }
  return (
    <div className="stats staff-stats">
      <div className="stats-head">
        <h2 className="panel-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>Statistiques</h2>
        <span className="sb-note">Réservé à l'administration et aux modérateurs{stats ? " · calculé le " + fDate(stats.genere) : ""}</span>
        <div className="sb-head-right">
          <select className="inp" value={periode} onChange={(e) => setPeriode(e.target.value)} title="Période">
            <option value="tout">Depuis le début</option>
            <option value="365">12 derniers mois</option>
            <option value="90">3 derniers mois</option>
            <option value="30">30 derniers jours</option>
          </select>
          <button type="button" className="oi-btn" disabled={busy} onClick={charger}>{busy ? "Calcul…" : "Actualiser"}</button>
        </div>
      </div>
      <div className="sb-layout">
      <nav className="sb-side admin-nav" aria-label="Rubriques des statistiques">
        {STAFF_GROUPS.map(([g, d, keys]) =>
        <button key={g} type="button" className={"admin-rub" + (keys.includes(tab) ? " on" : "")} aria-current={keys.includes(tab) ? "page" : undefined} onClick={() => setTab(keys[0])}>
            <span className="admin-rub-text"><span className="admin-rub-label">{g}</span><span className="admin-rub-desc">{d}</span></span>
          </button>
        )}
      </nav>
      <div className="sb-main">
      {(() => {
        const keys = (STAFF_GROUPS.find(([, , k]) => k.includes(tab)) || STAFF_GROUPS[0])[2];
        return keys.length > 1 &&
        <div className="admin-subtabs sb-subtabs" role="tablist">
            {keys.map((k) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={"admin-subtab sb-tab" + (tab === k ? " on" : "")} onClick={() => setTab(k)}>{STAFF_LABEL[k]}</button>)}
          </div>;
      })()}
      {err && <div className="form-err">{err}</div>}
      {!D ? <div className="loading">{busy ? "Calcul des statistiques…" : ""}</div> :
      <div className="sb-body">
          {tab === "apercu" && <SecApercu D={D} stats={stats} go={go} />}
          {tab === "inscriptions" && <SecInscriptions D={D} stats={stats} />}
          {tab === "composition" && <SecComposition D={D} />}
          {tab === "joueurs" && <SecJoueurs D={D} stats={stats} onEffectif={onEffectif} busy={busy} />}
          {tab === "presence" && <SecPresence D={D} />}
          {tab === "groupes" && <SecGroupes D={D} />}
          {tab === "evenements" && <SecEvenements D={D} stats={stats} />}
          {tab === "code" && <SecCode D={D} stats={stats} />}
          {tab === "roles" && <SecRoles D={D} stats={stats} />}
          {tab === "frequentation" && <SecFrequentation D={D} stats={stats} />}
          {tab === "technique" && <SecTechnique D={D} stats={stats} />}
          {tab === "fiche-ev" && <FicheEvenement D={D} evId={evId} setEvId={setEvId} />}
          {tab === "fiche-joueur" && <FicheJoueur D={D} stats={stats} compteId={compteId} setCompteId={setCompteId} />}
          {tab === "classements" && <window.StatsPanel events={events} comptes={comptes} />}
        </div>
      }
      </div>
      </div>
    </div>);
}

Object.assign(window, { StaffStats });
