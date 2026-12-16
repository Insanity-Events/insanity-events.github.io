// data.jsx — WoW Retail (The War Within) reference data + seed content
// Exported to window at end of file.

// Official-ish class colors
const CLASSES = {
  "Chevalier de la mort": {
    color: "#C41E3A",
    short: "DK",
    specs: [
      { name: "Sang", role: "tank" },
      { name: "Givre", role: "dps" },
      { name: "Impie", role: "dps" },
    ],
  },
  "Chasseur de démons": {
    color: "#A330C9",
    short: "DH",
    specs: [
      { name: "Dévastation", role: "dps" },
      { name: "Vengeance", role: "tank" },
    ],
  },
  "Druide": {
    color: "#FF7C0A",
    short: "Dru",
    specs: [
      { name: "Équilibre", role: "dps" },
      { name: "Farouche", role: "dps" },
      { name: "Gardien", role: "tank" },
      { name: "Restauration", role: "heal" },
    ],
  },
  "Évocateur": {
    color: "#33937F",
    short: "Évo",
    specs: [
      { name: "Dévastation", role: "dps" },
      { name: "Préservation", role: "heal" },
      { name: "Augmentation", role: "dps" },
    ],
  },
  "Chasseur": {
    color: "#AAD372",
    short: "Cha",
    specs: [
      { name: "Maîtrise des bêtes", role: "dps" },
      { name: "Précision", role: "dps" },
      { name: "Survie", role: "dps" },
    ],
  },
  "Mage": {
    color: "#3FC7EB",
    short: "Mag",
    specs: [
      { name: "Arcane", role: "dps" },
      { name: "Feu", role: "dps" },
      { name: "Givre", role: "dps" },
    ],
  },
  "Moine": {
    color: "#00FF98",
    short: "Moi",
    specs: [
      { name: "Maître brasseur", role: "tank" },
      { name: "Tisse-brume", role: "heal" },
      { name: "Marche-vent", role: "dps" },
    ],
  },
  "Paladin": {
    color: "#F48CBA",
    short: "Pal",
    specs: [
      { name: "Sacré", role: "heal" },
      { name: "Protection", role: "tank" },
      { name: "Vindicte", role: "dps" },
    ],
  },
  "Prêtre": {
    color: "#FFFFFF",
    short: "Prê",
    specs: [
      { name: "Discipline", role: "heal" },
      { name: "Sacré", role: "heal" },
      { name: "Ombre", role: "dps" },
    ],
  },
  "Voleur": {
    color: "#FFF468",
    short: "Vol",
    specs: [
      { name: "Assassinat", role: "dps" },
      { name: "Hors-la-loi", role: "dps" },
      { name: "Finesse", role: "dps" },
    ],
  },
  "Chaman": {
    color: "#0070DD",
    short: "Chm",
    specs: [
      { name: "Élémentaire", role: "dps" },
      { name: "Amélioration", role: "dps" },
      { name: "Restauration", role: "heal" },
    ],
  },
  "Démoniste": {
    color: "#8788EE",
    short: "Dém",
    specs: [
      { name: "Affliction", role: "dps" },
      { name: "Démonologie", role: "dps" },
      { name: "Destruction", role: "dps" },
    ],
  },
  "Guerrier": {
    color: "#C69B6D",
    short: "Gue",
    specs: [
      { name: "Armes", role: "dps" },
      { name: "Fureur", role: "dps" },
      { name: "Protection", role: "tank" },
    ],
  },
};

const RACES = {
  Alliance: ["Humain", "Nain", "Elfe de la nuit", "Gnome", "Draeneï", "Worgen", "Nain sombrefer", "Elfe du Vide", "Draeneï sancforge", "Kultirassien", "Mécagnome"],
  Horde: ["Orc", "Mort-vivant", "Tauren", "Troll", "Elfe de sang", "Gobelin", "Sacrenuit", "Tauren de Haut-Roc", "Orc Mag'har", "Troll zandalari", "Vulpérin"],
  Neutre: ["Pandaren", "Haranir"],
};

const ROLES = {
  tank: { label: "Tank", color: "#5B8DEF", glyph: "🛡" },
  heal: { label: "Soigneur", color: "#3FB950", glyph: "✚" },
  dps: { label: "DPS", color: "#E5484D", glyph: "⚔" },
};

const EVENT_TYPES = {
  raid: { label: "Raid", color: "#C9A227", accent: "#E7C44D" },
  mythic: { label: "Donjon", color: "#A371F7", accent: "#C19BFF" },
  pvp: { label: "JcJ", color: "#E5484D", accent: "#FF6B6F" },
  social: { label: "Autre événement", color: "#3FB6A8", accent: "#5FD6C8" },
};

const STATUSES = {
  confirmed: { label: "Présent", color: "#3FB950" },
  tentative: { label: "Incertain", color: "#D9A406" },
  absent: { label: "Absent", color: "#8B8B95" },
};

// Zones JcJ, regroupées pour la liste déroulante de l'organisateur.
//   mode "bg"    : Horde contre Alliance, perSide joueurs par faction (0 = illimité)
//   mode "solo"  : terrain d'entraînement contre l'IA, une seule faction (choisie à la création)
//   mode "arene" : équipes de groupSize joueurs, factions mélangées, nombre d'équipes illimité
const PVP_ZONE_GROUPS = [
  { label: "Champs de bataille — 20 joueurs (10 par faction)", mode: "bg", perSide: 10, groupSize: 5, zones: ["Goulet des Chanteguerres", "La Bataille de Gilnéas", "Mines d'Éclargent", "Pics-Jumeaux", "Ravin d'Abondabîme", "Rivage Bouillonnant", "Temple de Kotmogu"] },
  { label: "Champs de bataille — 30 joueurs (15 par faction)", mode: "bg", perSide: 15, groupSize: 5, zones: ["Bassin d'Arathi", "Gorge des Vents Caverneux", "Œil du Cyclone", "Rivage des Anciens"] },
  { label: "Champ de bataille — 50 joueurs (25 par faction)", mode: "bg", perSide: 25, groupSize: 5, zones: ["Ashran"] },
  { label: "Champs de bataille — 80 joueurs (40 par faction)", mode: "bg", perSide: 40, groupSize: 5, zones: ["Colline Meurtrière", "Île des Conquérants", "Joug d'Hiver", "Vallée d'Altérac"] },
  { label: "Exploration des îles — 6 joueurs (3 par faction)", mode: "bg", perSide: 3, groupSize: 3, zones: ["Exploration des îles"] },
  { label: "JcJ libre — illimité", mode: "bg", perSide: 0, groupSize: 5, zones: ["JcJ libre"] },
  { label: "Terrain d'entraînement — une seule faction", mode: "solo", perSide: 10, groupSize: 5, zones: ["Bassin d'Arathi (entraînement)", "Mines d'Éclargent (entraînement)", "La Bataille de Gilnéas (entraînement)"] },
  { label: "Terrain d'entraînement — arène, une seule faction", mode: "solo", perSide: 3, groupSize: 3, zones: ["Arène 3c3 (entraînement)"] },
  { label: "Arènes — équipes illimitées", mode: "arene", perSide: 0, groupSize: 2, zones: ["Arène 2c2"] },
  { label: "", mode: "arene", perSide: 0, groupSize: 3, zones: ["Arène 3c3"] },
  { label: "", mode: "arene", perSide: 0, groupSize: 5, zones: ["Arène 5c5"] },
];
const PVP_ZONES = {};
PVP_ZONE_GROUPS.forEach((g) => g.zones.forEach((z) => {PVP_ZONES[z] = { mode: g.mode, perSide: g.perSide, groupSize: g.groupSize };}));

// Règle JcJ : count = nombre de joueurs concernés (sert pour les modes illimités).
function pvpRule(ev, count) {
  const z = window.PVP_ZONES[ev.zone];
  const mode = z ? z.mode : "bg";
  const perSide = z ? z.perSide : Math.ceil((ev.cap || 0) / 2);
  const groupSize = z ? z.groupSize : Math.min(5, perSide || 5);
  const groups = perSide ? Math.ceil(perSide / groupSize) : Math.max(1, Math.ceil((count || 0) / groupSize));
  return { mode, perSide, groupSize, groups, heals: groups, unlimited: !perSide };
}

// Raids et donjons (Midnight). « Autre » dans le formulaire permet de saisir un nom libre.
const RAID_GROUPS = [
  { label: "Midnight — saison 1", items: ["La flèche du Vide", "La faille du Rêve", "La marche sur Quel'Danas"] },
  { label: "Midnight — saison 2", items: ["L'abîme Venimeux", "Le Déliement de Kith'ix"] },
];
const DUNGEON_GROUPS = [
  { label: "Midnight", items: ["L'Autel des crochets", "La flèche de Coursevent", "La terrasse des Magistères", "L'Allée du meurtre", "L'antre de Nalorakk", "Les cavernes de Maisara", "Le val Aveuglant", "Le point-nexus Xenas", "L'arène de la Cicatrice du Vide"] },
  { label: "Rotation mythique + (anciennes extensions)", items: ["Académie d'Algeth'ar", "Bassins de l'Essence rubis", "Fosse de Saron", "Orée-du-Ciel", "Repos des rois", "Siège du triumvirat", "Temple de Sephraliss"] },
];
const DIFFICULTIES = {
  raid: ["Outil Raids", "Normal", "Héroïque", "Mythique"],
  mythic: ["Normal", "Héroïque", "Mythique"],
};

// Remplace les listes par défaut par le catalogue administrable (renvoyé par le serveur).
// Les éléments masqués restent connus (règles JcJ des événements existants) mais ne sont plus proposés.
function applyCatalogue(cat) {
  if (!Array.isArray(cat) || !cat.length) return;
  const groupsOf = (type) => {
    const out = [];
    cat.filter((c) => c.type === type && c.active).sort((a, b) => a.order - b.order).forEach((c) => {
      let g = out.find((x) => x.label === (c.group || ""));
      if (!g) {g = { label: c.group || "", items: [] };out.push(g);}
      g.items.push(c.name);
    });
    return out;
  };
  window.CATALOGUE = cat;
  window.RAID_GROUPS = groupsOf("raid");
  window.DUNGEON_GROUPS = groupsOf("mythic");
  window.SOCIAL_GROUPS = groupsOf("social");
  window.PVP_ZONE_GROUPS = groupsOf("pvp").map((g) => ({ label: g.label || "Autres", zones: g.items }));
  const zones = {};
  cat.filter((c) => c.type === "pvp").forEach((c) => {zones[c.name] = { mode: c.mode || "bg", perSide: c.perSide || 0, groupSize: c.groupSize || 5 };});
  window.PVP_ZONES = zones;
}

// Royaumes francophones (Europe). « Autre » permet d'en saisir un autre.
const REALMS_FR = ["Arak-arahm", "Arathi", "Archimonde", "Chants éternels", "Cho'gall", "Confrérie du Thorium", "Conseil des Ombres",
"Culte de la Rive noire", "Dalaran", "Drek'Thar", "Eitrigg", "Eldre'Thalas", "Elune", "Garona", "Hyjal", "Illidan", "Kael'thas",
"Khaz Modan", "Kirin Tor", "Krasus", "La Croisade écarlate", "Les Clairvoyants", "Les Sentinelles", "Marécage de Zangar", "Medivh",
"Naxxramas", "Ner'zhul", "Rashgarroth", "Sargeras", "Sinstralis", "Suramar", "Temple noir", "Throk'Feroth", "Uldaman",
"Varimathras", "Vol'jin", "Ysondre"];

// helpers -------------------------------------------------
function isoDate(d) {
  // date locale (et non UTC) pour éviter le décalage d'un jour en France
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function dateOffset(days, hour = 20, min = 30) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, min, 0, 0);
  return { date: isoDate(d), time: `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}` };
}

function makeSignup(pseudo, cls, race, specName, status = "confirmed") {
  const c = CLASSES[cls];
  const spec = c.specs.find((s) => s.name === specName) || c.specs[0];
  return {
    id: "su_" + Math.random().toString(36).slice(2, 9),
    pseudo,
    cls,
    race,
    spec: spec.name,
    role: spec.role,
    status,
    ts: Date.now(),
  };
}

const e1 = dateOffset(2, 21, 0);
const e2 = dateOffset(4, 20, 30);
const e3 = dateOffset(6, 22, 0);
const e4 = dateOffset(9, 21, 0);
const e5 = dateOffset(12, 20, 0);

const SEED_EVENTS = [
  {
    id: "ev_nerubar",
    title: "Palais Nerub'ar — Héroïque",
    type: "raid",
    date: e1.date,
    time: e1.time,
    cap: 20,
    ilvl: 619,
    desc: "Progression sur les 8 boss en héroïque. Flacons et nourriture fournis par la guilde. Soyez prêts 15 min avant le pull.",
    signups: [
      makeSignup("Galdarion", "Paladin", "Draeneï", "Protection"),
      makeSignup("Mistweave", "Moine", "Pandaren", "Tisse-brume"),
      makeSignup("Shadowclap", "Prêtre", "Elfe du Vide", "Ombre"),
      makeSignup("Frostbyte", "Mage", "Gnome", "Givre"),
      makeSignup("Verdania", "Druide", "Elfe de la nuit", "Restauration"),
      makeSignup("Rendgore", "Guerrier", "Orc", "Fureur", "tentative"),
      makeSignup("Hexabolt", "Chaman", "Tauren", "Élémentaire"),
    ],
  },
  {
    id: "ev_mplus",
    title: "Soirée Clé Mythique +",
    type: "mythic",
    date: e2.date,
    time: e2.time,
    cap: 5,
    ilvl: 600,
    desc: "Montée de clés en groupe guilde. Niveau visé : +8 à +12. Apportez vos crochetages et pierres curatives.",
    signups: [
      makeSignup("Pyreclaw", "Chasseur de démons", "Elfe de sang", "Vengeance"),
      makeSignup("Lightbringr", "Paladin", "Humain", "Sacré"),
      makeSignup("Stormfury", "Chaman", "Draeneï", "Amélioration"),
      makeSignup("Nightdagger", "Voleur", "Worgen", "Assassinat", "tentative"),
    ],
  },
  {
    id: "ev_arena",
    title: "Tournoi d'Arène 3v3 interne",
    type: "pvp",
    date: e3.date,
    time: e3.time,
    cap: 12,
    ilvl: 0,
    desc: "Bracket interne 3v3. Composez vos équipes à l'avance. Récompenses cosmétiques pour les vainqueurs.",
    signups: [
      makeSignup("Bladewhisper", "Voleur", "Elfe de sang", "Finesse"),
      makeSignup("Emberlock", "Démoniste", "Mort-vivant", "Destruction"),
      makeSignup("Holysmite", "Prêtre", "Humain", "Discipline"),
    ],
  },
  {
    id: "ev_social",
    title: "Soirée transmogrification & lore",
    type: "social",
    date: e4.date,
    time: e4.time,
    cap: 40,
    ilvl: 0,
    desc: "Défilé de transmog', concours du plus beau set et discussions autour du lore de Khaz Algar. Ambiance détendue, débutants bienvenus.",
    signups: [
      makeSignup("Verdania", "Druide", "Elfe de la nuit", "Équilibre"),
      makeSignup("Tinkerfizz", "Évocateur", "Pandaren", "Préservation"),
    ],
  },
  {
    id: "ev_raid2",
    title: "Palais Nerub'ar — Mythique (palier 1)",
    type: "raid",
    date: e5.date,
    time: e5.time,
    cap: 20,
    ilvl: 626,
    desc: "Premier palier mythique. Roster fermé prioritaire, suppléants bienvenus. Vocal obligatoire.",
    signups: [
      makeSignup("Galdarion", "Paladin", "Draeneï", "Protection"),
      makeSignup("Ironhide", "Chevalier de la mort", "Nain sombrefer", "Sang"),
    ],
  },
];

Object.assign(window, {
  CLASSES, RACES, ROLES, EVENT_TYPES, STATUSES, SEED_EVENTS, PVP_ZONE_GROUPS, PVP_ZONES, pvpRule, REALMS_FR, RAID_GROUPS, DUNGEON_GROUPS, DIFFICULTIES, applyCatalogue, SOCIAL_GROUPS: [],
  makeSignup, isoDate,
});


// ───────── Accessibilité : palettes pour daltoniens (Okabe-Ito) ─────────
const PALETTES = {
  aucun: null,
  protanopie: { ok: "#0072B2", warn: "#E69F00", bad: "#D55E00", types: { raid: "#E69F00", mythic: "#CC79A7", pvp: "#D55E00", social: "#56B4E9" }, factions: { Alliance: "#0072B2", Horde: "#D55E00" } },
  deuteranopie: { ok: "#0072B2", warn: "#E69F00", bad: "#D55E00", types: { raid: "#E69F00", mythic: "#CC79A7", pvp: "#D55E00", social: "#56B4E9" }, factions: { Alliance: "#0072B2", Horde: "#D55E00" } },
  tritanopie: { ok: "#009E73", warn: "#CC79A7", bad: "#D55E00", types: { raid: "#CC79A7", mythic: "#0072B2", pvp: "#D55E00", social: "#009E73" }, factions: { Alliance: "#0072B2", Horde: "#D55E00" } }
};
const PALETTE_ORIGINALE = {
  types: JSON.parse(JSON.stringify(EVENT_TYPES)),
  statuts: JSON.parse(JSON.stringify(STATUSES))
};
function eclaircir(hex) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.min(255, Math.round(v + (255 - v) * 0.28));
  return "#" + [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => c(v).toString(16).padStart(2, "0")).join("");
}
// Mode clair : fonce une couleur jusqu'à ce qu'elle reste lisible sur fond blanc ou gris clair.
function lumiere(r, g, b) {
  const f = (v) => {v /= 255;return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);};
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
const _encre = {};
function encre(hex, cible) {
  if (!/^#[0-9a-f]{6}$/i.test(hex || "")) return hex;
  const k = hex + (cible || 5.2);
  if (_encre[k]) return _encre[k];
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
  for (let i = 0; i < 60 && 1.05 / (lumiere(r, g, b) + 0.05) < (cible || 5.2); i++) {
    r = Math.round(r * 0.94);g = Math.round(g * 0.94);b = Math.round(b * 0.94);
  }
  return _encre[k] = "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
}
window.encre = encre;
const COULEURS_ORIGINE = {
  classes: Object.fromEntries(Object.keys(CLASSES).map((k) => [k, CLASSES[k].color])),
  roles: Object.fromEntries(Object.keys(ROLES).map((k) => [k, ROLES[k].color]))
};
// Modifie les couleurs utilisées partout (types d'événements, statuts, factions, classes, rôles).
// Renvoie les variables CSS --ok/--warn/--bad. En mode clair, toutes ces couleurs sont foncées pour rester lisibles.
function applyPalette(mode, clair) {
  const p = PALETTES[mode] || null;
  const f = (c) => clair ? encre(c) : c;
  Object.keys(EVENT_TYPES).forEach((k) => {
    EVENT_TYPES[k].color = f(p ? p.types[k] : PALETTE_ORIGINALE.types[k].color);
    EVENT_TYPES[k].accent = f(p ? eclaircir(p.types[k]) : PALETTE_ORIGINALE.types[k].accent);
  });
  STATUSES.confirmed.color = f(p ? p.ok : PALETTE_ORIGINALE.statuts.confirmed.color);
  STATUSES.tentative.color = f(p ? p.warn : PALETTE_ORIGINALE.statuts.tentative.color);
  Object.keys(STATUSES).forEach((k) => {if (k !== "confirmed" && k !== "tentative") STATUSES[k].color = f(PALETTE_ORIGINALE.statuts[k].color);});
  Object.keys(CLASSES).forEach((k) => {CLASSES[k].color = f(COULEURS_ORIGINE.classes[k]);});
  Object.keys(ROLES).forEach((k) => {ROLES[k].color = f(COULEURS_ORIGINE.roles[k]);});
  if (window.FACTION_COLORS) {
    window.FACTION_COLORS.Alliance = f(p ? p.factions.Alliance : "#4A8FE7");
    window.FACTION_COLORS.Horde = f(p ? p.factions.Horde : "#D8434A");
  }
  const v = p ? { ok: p.ok, warn: p.warn, bad: p.bad } : { ok: "#3FB950", warn: "#D9A406", bad: "#D8434A" };
  return p || clair ? { "--ok": f(v.ok), "--warn": f(v.warn), "--bad": f(v.bad) } : {};
}
window.applyPalette = applyPalette;

// ---- Pointage de la présence et barème de points (le barème vient des paramètres du site) ----
const POINTAGE_LABELS = {
  present: "Présent à l'heure",
  retard: "En retard (prévenu)",
  retard_np: "En retard, non prévenu",
  excuse: "Absent (prévenu)",
  absent: "Absent, non prévenu",
};
window.POINTAGE_LABELS = POINTAGE_LABELS;
window.POINTAGE_CODES = Object.keys(POINTAGE_LABELS);
window.BAREME = { present: 1, retard: 0, retard_np: -1, excuse: 0, absent: -2 };
// présent (à l'heure ou en retard) / absent (prévenu ou non)
window.ptPresent = (p) => p === "present" || p === "retard" || p === "retard_np";
window.ptRetard = (p) => p === "retard" || p === "retard_np";
window.ptAbsent = (p) => p === "absent" || p === "excuse";
window.ptPoints = (p) => p && window.BAREME[p] != null ? window.BAREME[p] : 0;
window.fmtPoints = (n) => (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n) + " pt" + (Math.abs(n) > 1 ? "s" : "");
