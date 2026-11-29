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
  Alliance: ["Humain", "Nain", "Elfe de la nuit", "Gnome", "Draeneï", "Worgen", "Nain sombrefer", "Elfe du Vide", "Draeneï sancforge", "Kul Tiran", "Mécagnome"],
  Horde: ["Orc", "Mort-vivant", "Tauren", "Troll", "Elfe de sang", "Gobelin", "Sacrenuit", "Tauren de Haut-Roc", "Orc Mag'har", "Troll zandalari", "Vulpérin"],
  Neutre: ["Pandaren"],
};

const ROLES = {
  tank: { label: "Tank", color: "#5B8DEF", glyph: "🛡" },
  heal: { label: "Soigneur", color: "#3FB950", glyph: "✚" },
  dps: { label: "DPS", color: "#E5484D", glyph: "⚔" },
};

const EVENT_TYPES = {
  raid: { label: "Raid", color: "#C9A227", accent: "#E7C44D" },
  mythic: { label: "Donjon M+", color: "#A371F7", accent: "#C19BFF" },
  pvp: { label: "JcJ", color: "#E5484D", accent: "#FF6B6F" },
  social: { label: "Social / RP", color: "#3FB6A8", accent: "#5FD6C8" },
};

const STATUSES = {
  confirmed: { label: "Présent", color: "#3FB950" },
  tentative: { label: "Incertain", color: "#D9A406" },
  absent: { label: "Absent", color: "#8B8B95" },
};

// Zones JcJ : joueurs par faction, taille des groupes (1 soigneur par groupe, pas de tank)
const PVP_ZONE_GROUPS = [
  { perSide: 10, groupSize: 5, zones: ["Goulet des Chanteguerres", "La Bataille de Gilnéas", "Mines d'Éclargent", "Pics-Jumeaux", "Ravin d'Abondabîme", "Rivage Bouillonnant", "Temple de Kotmogu"] },
  { perSide: 15, groupSize: 5, zones: ["Bassin d'Arathi", "Gorge des Vents Caverneux", "Œil du Cyclone", "Rivage des Anciens"] },
  { perSide: 25, groupSize: 5, zones: ["Ashran"] },
  { perSide: 40, groupSize: 5, zones: ["Colline Meurtrière", "Île des Conquérants", "Joug d'Hiver", "Vallée d'Altérac"] },
  { perSide: 3, groupSize: 3, zones: ["Exploration des îles"] },
  { perSide: 0, groupSize: 5, zones: ["JcJ libre"] }, // 0 = illimité
];
const PVP_ZONES = {};
PVP_ZONE_GROUPS.forEach((g) => g.zones.forEach((z) => {PVP_ZONES[z] = { perSide: g.perSide, groupSize: g.groupSize };}));

// Règle JcJ d'un événement : places par faction (0 = illimité), nb de groupes, soigneurs max par faction.
// sideTotal : nombre de joueurs du camp (sert seulement en illimité).
function pvpRule(ev, sideTotal) {
  const z = PVP_ZONES[ev.zone];
  const perSide = z ? z.perSide : Math.ceil((ev.cap || 0) / 2);
  const groupSize = z ? z.groupSize : Math.min(5, perSide || 5);
  const groups = perSide ? Math.ceil(perSide / groupSize) : Math.max(1, Math.ceil((sideTotal || 0) / groupSize));
  return { perSide, groupSize, groups, heals: groups, unlimited: !perSide };
}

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
  CLASSES, RACES, ROLES, EVENT_TYPES, STATUSES, SEED_EVENTS, PVP_ZONE_GROUPS, PVP_ZONES, pvpRule,
  makeSignup, isoDate,
});
