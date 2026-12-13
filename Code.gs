/** @OnlyCurrentDoc */
/**
 * WoW Event Registration — backend Google Apps Script
 * ----------------------------------------------------
 * Ce script est lié au Google Sheet qui sert de base de données.
 * Il crée lui-même les onglets nécessaires au premier appel :
 *   Comptes, Sessions, Personnages, Evenements, Inscriptions, Parametres
 *
 * Rôles possibles (colonne "role" de l'onglet Comptes) — rôle par défaut : membre
 *   membre       → s'inscrire aux événements et organiser les siens
 *   moderateur   → gère tous les événements, les comptes non staff, les statistiques
 *   admin        → tout, + rôles, catégories, paramètres
 * (L'ancien rôle « organisateur » a été fusionné dans « membre » : il est converti à la lecture.)
 * Le tout premier compte créé devient automatiquement admin.
 *
 * Déploiement : Déployer → Nouveau déploiement → Application Web
 *   Exécuter en tant que : Moi
 *   Qui a accès : Tout le monde
 */

const TABLES = {
  Comptes: ['id', 'nom', 'nom_cle', 'sel', 'empreinte', 'role', 'cree_le', 'preferences'],
  Sessions: ['jeton', 'compte_id', 'cree_le'],
  Personnages: ['id', 'compte_id', 'nom', 'faction', 'race', 'classe', 'spe', 'cree_le', 'royaume', 'principal'],
  Evenements: ['id', 'titre', 'type', 'date', 'heure', 'places', 'ilvl', 'description', 'cree_par', 'cree_le', 'zone', 'faction', 'difficulte', 'heure_fin', 'lien', 'statut', 'fin_reelle', 'date_fin'],
  Inscriptions: ['id', 'evenement_id', 'compte_id', 'perso_id', 'spe', 'role', 'statut', 'maj_le', 'inscrit_le', 'commentaire', 'groupe', 'joueur_manuel', 'cree_le', 'pointage', 'ilvl'],
  Parametres: ['cle', 'valeur'],
  Categories: ['id', 'type', 'groupe', 'nom', 'mode', 'par_faction', 'taille', 'ordre', 'actif'],
  // Journal d'audit : une ligne par action (et par erreur) — sert aux statistiques
  Journal: ['id', 'quand', 'sid', 'compte_id', 'acteur', 'action', 'evenement_id', 'inscription_id', 'details'],
  // Fréquentation : une ligne par page vue
  Visites: ['quand', 'sid', 'page', 'appareil', 'compte_id'],
  // Événements globaux (bandeau défilant en haut du site) : Twitch Drops, annonces…
  Globaux: ['id', 'titre', 'debut', 'fin', 'url', 'image', 'cree_par', 'cree_le', 'texte'],
  Signalements: ['id', 'quand', 'compte_id', 'auteur', 'categorie', 'message', 'contexte', 'statut', 'traite_le'],
};

const PARAMETRES_DEFAUT = {
  nom_site: 'Communauté Insanity',
  sous_titre: 'Planning des événements de la communauté',
};

const ROLES_COMPTE = ['membre', 'moderateur', 'admin'];
const ROLES_ORGA = ['membre', 'moderateur', 'admin'];   // peuvent créer des événements (tout le monde)
const ROLES_STAFF = ['moderateur', 'admin'];                  // gèrent tous les événements et le code d'invitation
const TYPES_EVENEMENT = ['raid', 'mythic', 'pvp', 'social'];
const ROLES_JEU = ['tank', 'heal', 'dps'];
const STATUTS = ['confirmed', 'tentative', 'absent'];
const FACTIONS = ['Alliance', 'Horde'];
const DIFFICULTES = {
  raid: ['Outil Raids', 'Normal', 'Héroïque', 'Mythique'],
  mythic: ['Normal', 'Héroïque', 'Mythique'],
};

// Catalogue des catégories (onglet « Categories », administrable depuis le site).
// Pour le JcJ, chaque zone a un mode :
//   'bg'    : deux factions face à face, par_faction joueurs chacune (0 = illimité)
//   'solo'  : terrain d'entraînement, une seule faction choisie à la création
//   'arene' : équipes de `taille` joueurs, factions mélangées, nombre d'équipes illimité
// Règle de rôles en JcJ : pas de tank, 1 soigneur par groupe (ou par équipe).
const MODES_JCJ = ['bg', 'solo', 'arene'];
const CATALOGUE_DEFAUT = [
  // [type, groupe, [noms], mode, par_faction, taille]
  ['raid', 'Midnight — saison 1', ['La flèche du Vide', 'La faille du Rêve', "La marche sur Quel'Danas"]],
  ['raid', 'Midnight — saison 2', ["L'abîme Venimeux", "Le Déliement de Kith'ix"]],
  ['mythic', 'Midnight', ["L'Autel des crochets", 'La flèche de Coursevent', 'La terrasse des Magistères', "L'Allée du meurtre", "L'antre de Nalorakk", 'Les cavernes de Maisara', 'Le val Aveuglant', 'Le point-nexus Xenas', "L'arène de la Cicatrice du Vide"]],
  ['mythic', 'Rotation mythique + (anciennes extensions)', ["Académie d'Algeth'ar", "Bassins de l'Essence rubis", 'Fosse de Saron', 'Orée-du-Ciel', 'Repos des rois', 'Siège du triumvirat', 'Temple de Sephraliss']],
  ['pvp', 'Champs de bataille — 20 joueurs (10 par faction)', ['Goulet des Chanteguerres', 'La Bataille de Gilnéas', "Mines d'Éclargent", 'Pics-Jumeaux', "Ravin d'Abondabîme", 'Rivage Bouillonnant', 'Temple de Kotmogu'], 'bg', 10, 5],
  ['pvp', 'Champs de bataille — 30 joueurs (15 par faction)', ["Bassin d'Arathi", 'Gorge des Vents Caverneux', 'Œil du Cyclone', 'Rivage des Anciens'], 'bg', 15, 5],
  ['pvp', 'Champ de bataille — 50 joueurs (25 par faction)', ['Ashran'], 'bg', 25, 5],
  ['pvp', 'Champs de bataille — 80 joueurs (40 par faction)', ['Colline Meurtrière', 'Île des Conquérants', "Joug d'Hiver", "Vallée d'Altérac"], 'bg', 40, 5],
  ['pvp', 'Exploration des îles — 6 joueurs (3 par faction)', ['Exploration des îles'], 'bg', 3, 3],
  ['pvp', 'JcJ libre — illimité', ['JcJ libre'], 'bg', 0, 5],
  ['pvp', "Terrain d'entraînement — une seule faction", ["Bassin d'Arathi (entraînement)", "Mines d'Éclargent (entraînement)", 'La Bataille de Gilnéas (entraînement)'], 'solo', 10, 5],
  ['pvp', "Terrain d'entraînement — arène, une seule faction", ['Arène 3c3 (entraînement)'], 'solo', 3, 3],
  ['pvp', 'Arènes — équipes illimitées', ['Arène 2c2'], 'arene', 0, 2],
  ['pvp', 'Arènes — équipes illimitées', ['Arène 3c3'], 'arene', 0, 3],
  ['pvp', 'Arènes — équipes illimitées', ['Arène 5c5'], 'arene', 0, 5],
];

// Remplit l'onglet Categories au premier usage, en une seule écriture.
function catalogue_() {
  let lignes = rows_('Categories');
  if (!lignes.length) {
    const nouvelles = [];
    CATALOGUE_DEFAUT.forEach(([type, groupe, noms, mode, parFaction, taille]) => noms.forEach((nom) => {
      nouvelles.push({ id: newId_('k_'), type: type, groupe: groupe, nom: nom, mode: mode || '',
        par_faction: parFaction == null ? '' : String(parFaction), taille: taille == null ? '' : String(taille),
        ordre: String(nouvelles.length + 1), actif: '1' });
    }));
    insertMany_('Categories', nouvelles);
    lignes = rows_('Categories');
  }
  return lignes.sort((a, b) => Number(a.ordre) - Number(b.ordre));
}

// Zones JcJ (y compris masquées, pour que les événements existants gardent leurs règles)
function zonesJcj_() {
  if (MEMO._zones) return MEMO._zones;
  const z = {};
  catalogue_().filter((c) => c.type === 'pvp').forEach((c) => {
    z[c.nom] = { mode: MODES_JCJ.includes(c.mode) ? c.mode : 'bg', parFaction: Number(c.par_faction) || 0, taille: Number(c.taille) || 5 };
  });
  MEMO._zones = z;
  return z;
}

function categoriePublique_(c) {
  return { id: c.id, type: c.type, group: c.groupe, name: c.nom, mode: c.mode || '', perSide: Number(c.par_faction) || 0,
    groupSize: Number(c.taille) || 0, order: Number(c.ordre) || 0, active: c.actif !== '0' };
}

// effectif : nombre de joueurs concernés (sert pour les modes illimités)
function regleJcj_(ev, effectif) {
  const z = zonesJcj_()[ev.zone];
  const mode = z ? z.mode : 'bg';
  const parFaction = z ? z.parFaction : Math.ceil((Number(ev.places) || 0) / 2);
  const taille = z ? z.taille : Math.min(5, parFaction || 5);
  const groupes = parFaction ? Math.ceil(parFaction / taille) : Math.max(1, Math.ceil((effectif || 0) / taille));
  return { mode: mode, parFaction: parFaction, taille: taille, soigneurs: groupes };
}

function placerCamp_(liste, r) {
  let titulaires = 0;
  let soigneurs = 0;
  liste.forEach((s) => {
    if ((r.parFaction && titulaires >= r.parFaction) || (s.role === 'heal' && soigneurs >= r.soigneurs)) {
      s.bench = true;
    } else {
      titulaires++;
      if (s.role === 'heal') soigneurs++;
    }
  });
}

// Titulaires / remplaçants : premier inscrit, premier servi (les « Absent » ne prennent pas de place).
// Donjon : groupes ajoutés automatiquement, jamais de remplaçant.
function marquerRemplacants_(ev, signups) {
  // En JcJ, seuls les « Présent » prennent une place ; les « Incertain » sont listés à part.
  const actifs = signups.filter((s) => ev.type === 'pvp' ? s.status === 'confirmed' : s.status !== 'absent')
    .sort((a, b) => a.ordre.localeCompare(b.ordre));
  if (ev.type === 'pvp') {
    const mode = (zonesJcj_()[ev.zone] || { mode: 'bg' }).mode;
    if (mode === 'arene') {
      placerCamp_(actifs, regleJcj_(ev, actifs.length));
    } else {
      const camps = mode === 'solo' ? [ev.faction] : ['Alliance', 'Horde'];
      camps.forEach((f) => {
        const camp = actifs.filter((s) => s.faction === f);
        placerCamp_(camp, regleJcj_(ev, camp.length));
      });
    }
  } else if (ev.type !== 'mythic' && ev.cap) {
    actifs.forEach((s, i) => { if (i >= ev.cap) s.bench = true; });
  }
  signups.forEach((s) => { delete s.ordre; });
  return signups;
}

// Sécurité des mots de passe
const ITERATIONS_HACHAGE = 2000;   // hachage SHA-256 répété (ralentit les attaques par force brute)
const ESSAIS_MAX = 5;              // essais ratés avant verrouillage temporaire
const DUREE_VERROU_S = 15 * 60;    // durée du verrouillage, en secondes

// ───────────────────────── Entrées HTTP ─────────────────────────

function doGet(e) {
  const p = (e && e.parameter) || {};
  return handle_({ action: 'etat', jeton: p.jeton || '' });
}

function doPost(e) {
  let req;
  try {
    req = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, erreur: 'Requête invalide.' });
  }
  return handle_(req);
}

/** À lancer une fois depuis l'éditeur pour créer les onglets (facultatif). */
function initialiser() {
  Object.keys(TABLES).forEach(table_);
}

// Actions en lecture seule : ni verrou, ni journal
const LECTURES = ['etat', 'statistiques', 'evenementParLien', 'journalEvenement', 'activiteEvenement'];
// Actions qui peuvent faire passer quelqu'un titulaire / remplaçant
const ACTIONS_REMPLACANTS = ['inscrire', 'desinscrire', 'modifierInscription', 'ajouterJoueurManuel', 'inscrireParLien', 'desinscrireParLien', 'modifierEvenement'];
let JOURNAL = null;
// Simulation de rôle par l'administrateur (lecture seule)
let SIMULATION = null;
const ROLES_SIMULABLES = ['membre', 'moderateur'];

function handle_(req) {
  MEMO = {};
  SS = null;
  FEUILLES = {};
  JOURNAL = { details: {} };
  SIMULATION = null;
  const t0 = Date.now();
  const nom = req && req.action;
  const action = ACTIONS[nom];
  if (!action) return json_({ ok: false, erreur: 'Action inconnue.' });
  if (req.simuler) {
    try {
      if (ROLES_SIMULABLES.indexOf(req.simuler) < 0) return json_({ ok: false, erreur: 'Rôle de simulation invalide.' });
      const vrai = auth_(req.jeton);
      if (!vrai || vrai.role !== 'admin') return json_({ ok: false, erreur: 'Seul l\'administrateur peut simuler un autre rôle.' });
      if (LECTURES.indexOf(nom) < 0 && nom !== 'visite') return json_({ ok: false, erreur: 'Mode simulation : lecture seule. Quitte la simulation pour faire des modifications.' });
      if (nom === 'visite') return json_({ ok: true });
      SIMULATION = req.simuler;
      MEMO = {};
    } catch (e) { return json_({ ok: false, erreur: 'Erreur serveur : ' + e.message }); }
  }
  const lock = LockService.getScriptLock();
  const ecriture = LECTURES.indexOf(nom) < 0;
  const journalise = ecriture && nom !== 'visite';
  let erreur = false;
  try {
    if (ecriture) lock.waitLock(20000);
    if (ecriture) { try { purgerGlobaux_(); migrerRoles_(); } catch (e) { /* rien */ } }
    let avant = null;
    if (ACTIONS_REMPLACANTS.indexOf(nom) >= 0) { try { avant = etatRemplacants_(evenementVise_(req)); } catch (e) { avant = null; } }
    const res = action(req);
    if (journalise && !JOURNAL.ignorer) {
      try {
        journaliser_(req, nom, null);
        if (avant) journaliserRemplacants_(req, avant);
      } catch (e) { /* le journal ne doit jamais faire échouer l'action */ }
    }
    return json_(Object.assign({ ok: true }, res));
  } catch (err) {
    erreur = true;
    const msg = err && err.utilisateur ? err.message : 'Erreur serveur : ' + (err && err.message);
    if (journalise && nom !== 'supprimerMonCompte') {
      try { journaliser_(req, nom, { message: msg, type: err && err.utilisateur ? 'validation' : 'exception' }); } catch (e) { /* rien */ }
    }
    return json_({ ok: false, erreur: msg });
  } finally {
    if (ecriture) {
      try { lock.releaseLock(); } catch (e) { /* rien */ }
    }
    try { mesurer_(nom, Date.now() - t0, erreur); } catch (e) { /* rien */ }
  }
}

// ───────────────────────── Journal ─────────────────────────

const CHAMPS_JOURNAL = ['statut', 'role', 'spe', 'groupe', 'sens', 'desactiver', 'retirer', 'pointage', 'finReelle', 'annule', 'generer'];

function journaliser_(req, nom, erreur) {
  const moi = JOURNAL.compte || auth_(req.jeton);
  const lien = nom === 'inscrireParLien' || nom === 'desinscrireParLien';
  const d = {};
  CHAMPS_JOURNAL.forEach((k) => { if (req[k] !== undefined && req[k] !== '') d[k] = req[k]; });
  Object.assign(d, JOURNAL.details);
  if (erreur) Object.assign(d, erreur);
  if (nom === 'creerCompte' || nom === 'connexion') d.nom = String(req.nom || '').slice(0, 24);
  if (nom === 'creerCompte') d.code = String(req.codeInvitation || '').trim().slice(0, 32);
  if (lien || nom === 'ajouterJoueurManuel') {
    const j = req.joueur || {};
    d.perso = String(j.name || '').slice(0, 24);
  }
  let evId = JOURNAL.evenement_id || req.evenementId || '';
  let insId = JOURNAL.inscription_id || req.inscriptionId || '';
  if (!evId && (nom === 'modifierEvenement' || nom === 'supprimerEvenement')) evId = req.id || '';
  if (!evId && insId) {
    const i = (MEMO.Inscriptions || []).find((x) => x.id === insId);
    if (i) evId = i.evenement_id;
  }
  if (!evId && JOURNAL.evenement_lien) evId = JOURNAL.evenement_lien;
  insert_('Journal', {
    id: newId_('j_'),
    quand: maintenant_(),
    sid: String(req.sid || '').slice(0, 40),
    compte_id: moi ? moi.id : '',
    acteur: moi ? moi.nom : lien ? 'Visiteur (lien)' : '',
    action: erreur ? 'erreur:' + nom : nom,
    evenement_id: evId,
    inscription_id: insId,
    details: JSON.stringify(d).slice(0, 1000),
  });
}

function evenementVise_(req) {
  if (req.evenementId) return req.evenementId;
  if (req.action === 'modifierEvenement') return req.id;
  if (req.inscriptionId) {
    const i = rows_('Inscriptions').find((x) => x.id === req.inscriptionId);
    if (i) return i.evenement_id;
  }
  if (req.lien) {
    const ev = rows_('Evenements').find((e) => e.lien && e.lien === String(req.lien));
    if (ev) return ev.id;
  }
  return '';
}

// Photo « qui est titulaire / remplaçant » d'un événement, pour repérer les promotions
function etatRemplacants_(evId) {
  if (!evId) return null;
  const ev = rows_('Evenements').find((e) => e.id === evId);
  if (!ev) return null;
  const persoParId = {};
  rows_('Personnages').forEach((p) => { persoParId[p.id] = p; });
  const v = vueEvenement_(ev, { moi: null, gestion: false, brut: true, persoParId: persoParId, inscriptions: rows_('Inscriptions'), nomCompte: {}, mesLien: {} });
  const res = { evId: evId, places: {} };
  res.noms = {};
  v.signups.forEach((x) => { res.places[x.id] = x.bench ? 'remplacant' : x.status === 'absent' ? 'absent' : 'titulaire'; res.noms[x.id] = x.pseudo; });
  return res;
}

function journaliserRemplacants_(req, avant) {
  const apres = etatRemplacants_(avant.evId);
  if (!apres) return;
  const lignes = [];
  Object.keys(apres.places).forEach((id) => {
    const a = avant.places[id], b = apres.places[id];
    let action = '';
    if (a === 'remplacant' && b === 'titulaire') action = 'promu';
    else if (b === 'remplacant' && a !== 'remplacant') action = 'mis_remplacant';
    if (action) {
      lignes.push({ id: newId_('j_'), quand: maintenant_(), sid: '', compte_id: '', acteur: 'automatique', action: action,
        evenement_id: avant.evId, inscription_id: id, details: JSON.stringify({ perso: apres.noms[id] || '', cause: JOURNAL.cause || '' }) });
    }
  });
  insertMany_('Journal', lignes);
}

// Mesures techniques par jour (nombre de requêtes, durée, erreurs) dans les propriétés du script
function mesurer_(nom, ms, erreur) {
  const props = PropertiesService.getScriptProperties();
  const cle = 'tech_' + aujourdhui_();
  const t = JSON.parse(props.getProperty(cle) || '{"n":0,"ms":0,"max":0,"err":0,"a":{}}');
  t.n++; t.ms += ms; t.max = Math.max(t.max, ms); if (erreur) t.err++;
  t.a[nom] = (t.a[nom] || 0) + 1;
  props.setProperty(cle, JSON.stringify(t));
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function fail_(message) {
  const e = new Error(message);
  e.utilisateur = true;
  throw e;
}

// ───────────────────────── Actions ─────────────────────────

const ACTIONS = {
  etat(req) {
    return etat_(auth_(req.jeton));
  },

  creerCompte(req) {
    const nom = texte_(req.nom, 'Nom de compte', 2, 24);
    const mdp = String(req.motDePasse || req.code || '');
    validerMdp_(mdp, nom);
    const comptes = rows_('Comptes');
    // Code d'invitation (communiqué sur le Discord), exigé sauf pour le tout premier compte
    if (comptes.length > 0) {
      const attendu = codeInvitation_();
      if (String(req.codeInvitation || '').trim().toLowerCase() !== attendu.toLowerCase()) {
        Utilities.sleep(800);
        fail_('Code d\'invitation incorrect. Tu le trouveras sur le Discord de la communauté.');
      }
    }
    const cle = nom.toLowerCase();
    if (comptes.some((c) => c.nom_cle === cle)) fail_('Ce nom de compte est déjà pris. Si c\'est le tien, utilise « J\'ai déjà un compte ».');
    const compte = {
      id: newId_('c_'),
      nom: nom,
      nom_cle: cle,
      role: comptes.length === 0 ? 'admin' : 'membre', // rôle par défaut : Membre (l'administrateur peut le promouvoir)
      cree_le: maintenant_(),
    };
    definirMdp_(compte, mdp);
    insert_('Comptes', compte);
    JOURNAL.compte = compte;
    JOURNAL.details.codeOk = comptes.length > 0;
    const jeton = nouvelleSession_(compte.id);
    return Object.assign({ jeton: jeton }, etat_(compte));
  },

  connexion(req) {
    const cle = String(req.nom || '').trim().toLowerCase();
    const mdp = String(req.motDePasse || req.code || '');
    const cache = CacheService.getScriptCache();
    const cleEchecs = 'echecs_' + cle;
    const echecs = Number(cache.get(cleEchecs) || 0);
    if (echecs >= ESSAIS_MAX) fail_('Trop de tentatives ratées. Réessaie dans 15 minutes.');
    const compte = rows_('Comptes').find((c) => c.nom_cle === cle);
    if (!compte || !verifierMdp_(compte, mdp)) {
      cache.put(cleEchecs, String(echecs + 1), DUREE_VERROU_S);
      Utilities.sleep(800);
      const restants = ESSAIS_MAX - echecs - 1;
      fail_('Nom de compte ou mot de passe incorrect.' + (restants > 0 && restants <= 2 ? ' Encore ' + restants + ' essai' + (restants > 1 ? 's' : '') + ' avant blocage temporaire.' : ''));
    }
    cache.remove(cleEchecs);
    // ancien format de hachage → mise à niveau transparente
    if (compte.empreinte.indexOf('v2$') !== 0) {
      definirMdp_(compte, mdp);
      update_('Comptes', compte._row, compte);
    }
    JOURNAL.compte = compte;
    const jeton = nouvelleSession_(compte.id);
    return Object.assign({ jeton: jeton, motDePasseFaible: mdpFaible_(mdp, compte.nom) }, etat_(compte));
  },

  deconnexion(req) {
    const s = rows_('Sessions').filter((x) => x.jeton === req.jeton);
    remove_('Sessions', s);
    return etat_(null);
  },

  sauverPerso(req) {
    const moi = exigeCompte_(req);
    const perso = creerOuMajPerso_(moi, req.perso || {});
    return Object.assign({ persoId: perso.id }, etat_(moi));
  },

  supprimerPerso(req) {
    const moi = exigeCompte_(req);
    const perso = rows_('Personnages').find((p) => p.id === req.id && p.compte_id === moi.id);
    if (!perso) fail_('Personnage introuvable.');
    retirerAvecJournal_(rows_('Inscriptions').filter((i) => i.perso_id === perso.id), 'personnage supprimé', perso.nom);
    remove_('Personnages', [perso]);
    return etat_(moi);
  },

  inscrire(req) {
    const moi = exigeCompte_(req);
    const ev = rows_('Evenements').find((e) => e.id === req.evenementId);
    if (!ev) fail_('Événement introuvable.');
    if (ev.statut === 'annule') fail_('Cet événement est annulé.');
    if (finEvenement_(ev) < maintenantParis_()) fail_('Cet événement est terminé.');
    let persoId = req.persoId;
    if (!persoId && req.perso) persoId = creerOuMajPerso_(moi, req.perso).id;
    const perso = rows_('Personnages').find((p) => p.id === persoId && p.compte_id === moi.id);
    if (!perso) fail_('Choisis un de tes personnages.');
    const spe = texte_(req.spe || perso.spe, 'Spécialisation', 1, 40);
    const role = ROLES_JEU.includes(req.role) ? req.role : fail_('Rôle invalide.');
    const statut = STATUTS.includes(req.statut) ? req.statut : 'confirmed';

    const commentaire = String(req.commentaire || '').trim().slice(0, 140);

    // Un compte peut inscrire plusieurs personnages : une inscription par personnage et par événement.
    // inscriptionId = modification d'une inscription existante (éventuellement avec un autre personnage).
    const toutes = rows_('Inscriptions');
    let existante = null;
    if (req.inscriptionId) {
      existante = toutes.find((i) => i.id === req.inscriptionId && i.compte_id === moi.id && i.evenement_id === ev.id);
      if (!existante) fail_('Inscription introuvable.');
    } else {
      existante = toutes.find((i) => i.evenement_id === ev.id && i.perso_id === perso.id);
    }
    if (toutes.some((i) => i.evenement_id === ev.id && i.perso_id === perso.id && (!existante || i.id !== existante.id))) {
      fail_(perso.nom + ' est déjà inscrit à cet événement.');
    }

    if (ev.type === 'pvp' && role === 'tank') fail_('Pas de tank en JcJ : choisis une spécialisation soigneur ou DPS.');
    if (ev.faction && perso.faction !== ev.faction) {
      fail_('Cet événement est réservé à la faction ' + ev.faction + ' : choisis un personnage ' + ev.faction + '.');
    }

    // Ordre d'arrivée (pour titulaires / remplaçants) : conservé lors d'une modification,
    // sauf si le joueur revient d'« Absent » ou change de faction en JcJ.
    let inscritLe = maintenant_();
    if (existante) {
      const ancienPerso = rows_('Personnages').find((p) => p.id === existante.perso_id);
      const changeCamp = ev.type === 'pvp' && ancienPerso && ancienPerso.faction !== perso.faction;
      if (existante.statut !== 'absent' && !changeCamp) inscritLe = existante.inscrit_le || existante.maj_le;
    }
    const ligne = Object.assign({}, existante || {}, {
      id: existante ? existante.id : newId_('i_'),
      evenement_id: ev.id,
      compte_id: moi.id,
      perso_id: perso.id,
      spe: spe,
      role: role,
      statut: statut,
      maj_le: maintenant_(),
      inscrit_le: inscritLe,
      commentaire: commentaire,
      cree_le: existante ? existante.cree_le || existante.inscrit_le || '' : maintenant_(),
      ilvl: lireIlvl_(req.ilvl, existante),
    });
    if (existante) {
      const p0 = rows_('Personnages').find((p) => p.id === existante.perso_id) || {};
      JOURNAL.details.avant = { perso: p0.nom || '', faction: p0.faction || '', statut: existante.statut, spe: existante.spe, role: existante.role };
    }
    if (existante) update_('Inscriptions', existante._row, ligne);
    else insert_('Inscriptions', ligne);
    JOURNAL.inscription_id = ligne.id;
    JOURNAL.details.nouvelle = !existante;
    JOURNAL.details.perso = perso.nom;
    JOURNAL.details.faction = perso.faction;
    JOURNAL.details.persoId = perso.id;
    return etat_(moi);
  },

  // Joueur sans compte ajouté à la main par l'organisateur (création ou modification via inscriptionId).
  ajouterJoueurManuel(req) {
const evFin = rows_('Evenements').find((e) => e.id === req.evenementId);
if (evFin && !req.inscriptionId && finEvenement_(evFin) < maintenantParis_()) fail_('Cet événement est terminé.');
    const moi = exigeRole_(req, ROLES_ORGA);
    const ev = rows_('Evenements').find((e) => e.id === req.evenementId);
    if (!ev) fail_('Événement introuvable.');
    exigeGestion_(moi, ev);
    const d = lireJoueurManuel_(req, ev);
    let existante = null;
    if (req.inscriptionId) {
      existante = rows_('Inscriptions').find((i) => i.id === req.inscriptionId && i.evenement_id === ev.id && i.joueur_manuel);
      if (!existante) fail_('Inscription introuvable.');
    }
    // une inscription faite via le lien garde son origine et sa clé de modification
    const avant = existante ? lireManuel_(existante) : null;
    d.joueur.ajoute_par = avant ? avant.ajoute_par : moi.id;
    if (avant && avant.via) { d.joueur.via = avant.via; d.joueur.cle = avant.cle; }
    ecrireManuel_(ev, existante, d);
    return etat_(moi);
  },

  // ---- Lien unique d'inscription (sans compte) ----
  genererLien(req) {
    const moi = exigeRole_(req, ROLES_ORGA);
    const ev = rows_('Evenements').find((e) => e.id === req.evenementId);
    if (!ev) fail_('Événement introuvable.');
    exigeGestion_(moi, ev);
    update_('Evenements', ev._row, Object.assign({}, ev, { lien: req.desactiver ? '' : jetonLien_() }));
    return etat_(moi);
  },

  evenementParLien(req) {
    const ev = evenementDuLien_(req.lien);
    return Object.assign({ site: parametresSite_() }, vueLien_(ev, req.mes));
  },

  inscrireParLien(req) {
    const ev = evenementDuLien_(req.lien);
    if (finEvenement_(ev) < maintenantParis_()) fail_('Cet événement est terminé.');
    if (ev.statut === 'annule') fail_('Cet événement est annulé.');
    const d = lireJoueurManuel_(req, ev);
    let existante = null;
    if (req.inscriptionId) {
      existante = inscriptionParCle_(ev, req.inscriptionId, req.cle);
      if (!existante) fail_('Cette inscription est introuvable : elle a peut-être été retirée par l\'organisateur.');
    } else {
      const parLien = rows_('Inscriptions').filter((i) => i.evenement_id === ev.id && i.joueur_manuel && lireManuel_(i).via === 'lien');
      if (parLien.length >= 80) fail_('Le nombre maximum d\'inscriptions par lien est atteint pour cet événement.');
    }
    const avant = existante ? lireManuel_(existante) : null;
    d.joueur.ajoute_par = '';
    d.joueur.via = 'lien';
    d.joueur.cle = avant ? avant.cle : jetonLien_();
    const ligne = ecrireManuel_(ev, existante, d);
    const mes = (Array.isArray(req.mes) ? req.mes : []).concat([{ id: ligne.id, cle: d.joueur.cle }]);
    return Object.assign({ inscription: { id: ligne.id, cle: d.joueur.cle } }, vueLien_(ev, mes));
  },

  desinscrireParLien(req) {
    const ev = evenementDuLien_(req.lien);
    JOURNAL.evenement_lien = ev.id;
    const mien = inscriptionParCle_(ev, req.inscriptionId, req.cle);
    if (mien) { JOURNAL.details.persos = [lireManuel_(mien).nom]; remove_('Inscriptions', [mien]); }
    return vueLien_(ev, req.mes);
  },

  desinscrire(req) {
    const moi = exigeCompte_(req);
    // inscriptionId : retire ce personnage seulement ; sinon tous les personnages du compte
    const retirees = rows_('Inscriptions').filter((i) => i.evenement_id === req.evenementId && i.compte_id === moi.id &&
      (!req.inscriptionId || i.id === req.inscriptionId));
    const persos = rows_('Personnages');
    JOURNAL.details.persos = retirees.map((i) => (persos.find((p) => p.id === i.perso_id) || {}).nom || '?');
    remove_('Inscriptions', retirees);
    return etat_(moi);
  },

  creerEvenement(req) {
    const moi = exigeRole_(req, ROLES_ORGA);
    const ev = lireEvenement_(req.evenement || {});
    ev.id = newId_('e_');
    ev.cree_par = moi.id;
    ev.cree_le = maintenant_();
    insert_('Evenements', ev);
    return Object.assign({ evenementId: ev.id }, etat_(moi));
  },

  modifierEvenement(req) {
    const moi = exigeRole_(req, ROLES_ORGA);
    const ancien = rows_('Evenements').find((e) => e.id === req.id);
    if (!ancien) fail_('Événement introuvable.');
    exigeGestion_(moi, ancien);
    const ev = Object.assign({}, ancien, lireEvenement_(req.evenement || {}));
    update_('Evenements', ancien._row, ev);
    if (ev.date !== ancien.date || ev.heure !== ancien.heure) {
      JOURNAL.details.reporte = true;
      JOURNAL.details.avant = ancien.date + ' ' + ancien.heure;
      JOURNAL.details.apres = ev.date + ' ' + ev.heure;
    }
    if (String(ev.places) !== String(ancien.places)) JOURNAL.details.places = ancien.places + ' → ' + ev.places;
    return etat_(moi);
  },

  supprimerEvenement(req) {
    const moi = exigeRole_(req, ROLES_ORGA);
    const ev = rows_('Evenements').find((e) => e.id === req.id);
    if (!ev) fail_('Événement introuvable.');
    exigeGestion_(moi, ev);
    JOURNAL.details.titre = ev.titre;
    JOURNAL.details.date = ev.date;
    remove_('Inscriptions', rows_('Inscriptions').filter((i) => i.evenement_id === ev.id));
    remove_('Evenements', [ev]);
    return etat_(moi);
  },

  changerMotDePasse(req) {
    const moi = exigeCompte_(req);
    if (!verifierMdp_(moi, String(req.ancien || ''))) fail_('Mot de passe actuel incorrect.');
    const mdp = String(req.nouveau || '');
    validerMdp_(mdp, moi.nom);
    definirMdp_(moi, mdp);
    update_('Comptes', moi._row, moi);
    // déconnecte les autres appareils, garde la session courante
    remove_('Sessions', rows_('Sessions').filter((x) => x.compte_id === moi.id && x.jeton !== req.jeton));
    return etat_(moi);
  },

  reinitialiserMotDePasse(req) {
    const moi = exigeRole_(req, ROLES_STAFF);
    if (req.compteId === moi.id) fail_('Utilise « Changer mon mot de passe » pour ton propre compte.');
    const cible = rows_('Comptes').find((c) => c.id === req.compteId);
    if (!cible) fail_('Compte introuvable.');
    if (moi.role === 'moderateur' && ROLES_STAFF.includes(cible.role)) fail_('Un modérateur ne peut pas réinitialiser le mot de passe d\'un modérateur ou de l\'administrateur.');
    JOURNAL.details.cible = cible.nom;
    JOURNAL.details.cibleId = cible.id;
    const mdp = mdpTemporaire_();
    definirMdp_(cible, mdp);
    update_('Comptes', cible._row, cible);
    remove_('Sessions', rows_('Sessions').filter((x) => x.compte_id === cible.id));
    CacheService.getScriptCache().remove('echecs_' + cible.nom_cle);
    return Object.assign({ motDePasseTemporaire: mdp }, etat_(moi));
  },

  supprimerCompte(req) {
    const moi = exigeRole_(req, ['admin']);
    if (req.compteId === moi.id) fail_('Tu ne peux pas supprimer ton propre compte.');
    const cible = rows_('Comptes').find((c) => c.id === req.compteId);
    if (!cible) fail_('Compte introuvable.');
    effacerCompte_(cible);
    return etat_(moi);
  },

  // Suppression de son propre compte : définitive, tout est effacé (RGPD)
  supprimerMonCompte(req) {
    const moi = exigeCompte_(req);
    if (!verifierMdp_(moi, String(req.motDePasse || ''))) fail_('Mot de passe incorrect.');
    if (moi.role === 'admin' && rows_('Comptes').filter((c) => c.role === 'admin').length < 2) {
      fail_('Tu es le seul administrateur : nomme d\'abord un autre administrateur avant de supprimer ton compte.');
    }
    JOURNAL.ignorer = true; // aucune trace de l'auteur
    effacerCompte_(moi);
    return { events: [], me: null, site: parametresSite_(), compteSupprime: true };
  },

  // Journal détaillé d'un événement (organisateur de l'événement, modérateurs, administrateur)
  journalEvenement(req) {
    const moi = exigeCompte_(req);
    const ev = rows_('Evenements').find((e) => e.id === req.evenementId);
    if (!ev) fail_('Événement introuvable.');
    exigeGestion_(moi, ev);
    const insc = {};
    rows_('Inscriptions').filter((i) => i.evenement_id === ev.id).forEach((i) => { insc[i.id] = i; });
    const journal = rows_('Journal').filter((j) => j.evenement_id === ev.id).map((j) => {
      const d = lireDetails_(j);
      return { quand: j.quand, acteur: j.acteur || '', action: j.action, texte: texteActivite_(j, d, true), d: d };
    }).filter((x) => x.texte).reverse();
    // dates d'inscription des inscrits actuels
    const persos = {};
    rows_('Personnages').forEach((p) => { persos[p.id] = p; });
    const inscrits = Object.keys(insc).map((id) => {
      const i = insc[id];
      const m = i.joueur_manuel ? lireManuel_(i) : null;
      return { perso: m ? m.nom : (persos[i.perso_id] || {}).nom || '?', creeLe: i.cree_le || i.inscrit_le || '', majLe: i.maj_le || '', statut: i.statut,
        origine: m ? (m.via === 'lien' ? 'lien unique' : 'ajout manuel') : 'compte' };
    }).sort((a, b) => String(a.creeLe).localeCompare(String(b.creeLe)));
    return { journal: journal, inscrits: inscrits };
  },

  // Petit fil d'activité public sous l'événement
  activiteEvenement(req) {
    let ev, moi = null;
    if (req.lien) ev = evenementDuLien_(req.lien);
    else {
      moi = exigeCompte_(req);
      ev = rows_('Evenements').find((e) => e.id === req.evenementId);
    }
    if (!ev) fail_('Événement introuvable.');
    if (estMasque_(ev, moi)) return { activite: [] };
    const activite = rows_('Journal').filter((j) => j.evenement_id === ev.id).map((j) => ({ quand: j.quand, texte: texteActivite_(j, lireDetails_(j), false) }))
      .filter((x) => x.texte).reverse().slice(0, 25);
    return { activite: activite };
  },

  // ---- Événements globaux (modérateurs / administrateur) ----
  sauverGlobal(req) {
    const moi = exigeRole_(req, ROLES_STAFF);
    const g = req.global || {};
    const debut = String(g.start || ''), fin = String(g.end || '');
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(debut) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(fin)) fail_('Dates de début et de fin invalides.');
    if (fin <= debut) fail_('La fin doit être après le début.');
    if (fin < maintenantParis_()) fail_('La date de fin est déjà passée.');
    const url = String(g.url || '').trim();
    if (url && !/^https?:\/\/\S+$/i.test(url)) fail_('Le lien doit commencer par https://');
    const image = String(g.image || '');
    if (image && !/^data:image\/(jpeg|png|webp|gif);base64,/.test(image) && !/^https?:\/\/\S+$/i.test(image)) fail_('Image invalide.');
    if (image.length > 48000) fail_('Image trop lourde : choisis une image plus petite.');
    const corps = String(g.text || '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B-\u001F]/g, '').trim();
    if (corps.length > 8000) fail_('Le texte de l\'article est trop long (8 000 caractères maximum).');
    const ligne = {
      titre: texte_(g.title, 'Titre', 1, 80), debut: debut, fin: fin, url: url, image: image, texte: corps,
    };
    const existant = g.id ? rows_('Globaux').find((x) => x.id === g.id) : null;
    if (g.id && !existant) fail_('Événement global introuvable.');
    if (existant) update_('Globaux', existant._row, Object.assign({}, existant, ligne));
    else insert_('Globaux', Object.assign(ligne, { id: newId_('g_'), cree_par: moi.id, cree_le: maintenant_() }));
    JOURNAL.details.titre = ligne.titre;
    return etat_(moi);
  },

  // « Soumettre un problème » : message envoyé à l'administrateur
  signalerProbleme(req) {
    const moi = exigeCompte_(req);
    const cats = ['bug', 'inscription', 'compte', 'suggestion', 'autre'];
    const categorie = cats.indexOf(req.categorie) >= 0 ? req.categorie : 'autre';
    const message = String(req.message || '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B-\u001F]/g, '').trim();
    if (message.length < 10) fail_('Décris le problème en quelques mots (10 caractères minimum).');
    if (message.length > 2000) fail_('Message trop long (2 000 caractères maximum).');
    const ilYaUneHeure = new Date(Date.now() - 3600 * 1000).toISOString();
    if (rows_('Signalements').filter((x) => x.compte_id === moi.id && x.quand >= ilYaUneHeure).length >= 5) fail_('Tu as déjà envoyé plusieurs signalements cette dernière heure. Réessaie plus tard.');
    insert_('Signalements', {
      id: newId_('s_'), quand: maintenant_(), compte_id: moi.id, auteur: moi.nom, categorie: categorie,
      message: message, contexte: String(req.contexte || '').slice(0, 200), statut: 'ouvert', traite_le: '',
    });
    JOURNAL.details.categorie = categorie;
    return Object.assign({ envoye: true }, etat_(moi));
  },

  traiterSignalement(req) {
    const moi = exigeRole_(req, ['admin']);
    const x = rows_('Signalements').find((r) => r.id === req.id);
    if (!x) fail_('Signalement introuvable.');
    if (req.supprimer) remove_('Signalements', [x]);
    else {
      const resolu = !!req.resolu;
      update_('Signalements', x._row, Object.assign({}, x, { statut: resolu ? 'resolu' : 'ouvert', traite_le: resolu ? maintenant_() : '' }));
    }
    return etat_(moi);
  },

  supprimerGlobal(req) {
    const moi = exigeRole_(req, ROLES_STAFF);
    const g = rows_('Globaux').find((x) => x.id === req.id);
    if (g) { JOURNAL.details.titre = g.titre; remove_('Globaux', [g]); }
    return etat_(moi);
  },

  // Préférences d'affichage / accessibilité du compte
  sauverPreferences(req) {
    const moi = exigeCompte_(req);
    const p = req.preferences || {};
    const prefs = {
      theme: ['sombre', 'clair', 'systeme'].indexOf(p.theme) >= 0 ? p.theme : 'sombre',
      taille: ['petite', 'normale', 'grande', 'tres-grande'].indexOf(p.taille) >= 0 ? p.taille : 'normale',
      daltonien: ['aucun', 'protanopie', 'deuteranopie', 'tritanopie'].indexOf(p.daltonien) >= 0 ? p.daltonien : 'aucun',
      contraste: !!p.contraste,
      animations: p.animations === false ? false : true,
    };
    moi.preferences = JSON.stringify(prefs);
    update_('Comptes', moi._row, moi);
    JOURNAL.ignorer = true;
    return etat_(moi);
  },

  modifierInscription(req) {
    const moi = exigeRole_(req, ROLES_ORGA);
    const ins = rows_('Inscriptions').find((i) => i.id === req.inscriptionId);
    if (!ins) fail_('Inscription introuvable.');
    exigeGestion_(moi, rows_('Evenements').find((e) => e.id === ins.evenement_id) || {});
    JOURNAL.evenement_id = ins.evenement_id;
    JOURNAL.details.perso = ins.joueur_manuel ? lireManuel_(ins).nom : ((rows_('Personnages').find((p) => p.id === ins.perso_id) || {}).nom || '?');
    if (req.retirer) {
      remove_('Inscriptions', [ins]);
    } else {
      if (!STATUTS.includes(req.statut)) fail_('Statut invalide.');
      JOURNAL.details.avant = ins.statut;
      ins.statut = req.statut;
      ins.maj_le = maintenant_();
      update_('Inscriptions', ins._row, ins);
    }
    return etat_(moi);
  },

  changerCodeInvitation(req) {
    const moi = exigeRole_(req, ROLES_STAFF);
    let code = String(req.code || '').trim();
    if (req.generer) code = genererCode_();
    if (!/^[A-Za-z0-9-]{4,32}$/.test(code)) fail_('Le code doit faire 4 à 32 caractères (lettres, chiffres et tirets).');
    JOURNAL.details.ancien = codeInvitation_();
    JOURNAL.details.nouveau = code;
    ecrireParametre_('code_invitation', code);
    return etat_(moi);
  },

  placerGroupe(req) {
    const moi = exigeRole_(req, ROLES_ORGA);
    const ins = rows_('Inscriptions').find((i) => i.id === req.inscriptionId);
    if (!ins) fail_('Inscription introuvable.');
    exigeGestion_(moi, rows_('Evenements').find((e) => e.id === ins.evenement_id) || {});
    const g = req.groupe === '' || req.groupe == null ? '' : Number(req.groupe);
    if (g !== '' && !(Number.isInteger(g) && g >= 1 && g <= 60)) fail_('Groupe invalide.');
    ins.groupe = String(g);
    update_('Inscriptions', ins._row, ins);
    return etat_(moi);
  },

  reinitialiserGroupes(req) {
    const moi = exigeRole_(req, ROLES_ORGA);
    const ev = rows_('Evenements').find((e) => e.id === req.evenementId);
    if (!ev) fail_('Événement introuvable.');
    exigeGestion_(moi, ev);
    rows_('Inscriptions').filter((i) => i.evenement_id === ev.id && i.groupe).forEach((i) => {
      i.groupe = '';
      update_('Inscriptions', i._row, i);
    });
    return etat_(moi);
  },

  // ---- Catégories d'événements (administrateur) ----
  sauverCategorie(req) {
    const moi = exigeRole_(req, ['admin']);
    const d = req.categorie || {};
    const type = TYPES_EVENEMENT.includes(d.type) ? d.type : fail_('Type invalide.');
    const nom = texte_(d.name, 'Nom', 2, 64);
    const groupe = texte_(d.group, 'Groupe', 0, 80);
    const tout = catalogue_();
    if (tout.some((c) => c.type === type && c.nom.toLowerCase() === nom.toLowerCase() && c.id !== d.id)) fail_('« ' + nom + ' » existe déjà dans cette catégorie.');
    let mode = '';
    let parFaction = '';
    let taille = '';
    if (type === 'pvp') {
      mode = MODES_JCJ.includes(d.mode) ? d.mode : fail_('Mode JcJ invalide.');
      const pf = Number(d.perSide) || 0;
      const t = Number(d.groupSize) || 0;
      if (!Number.isInteger(pf) || pf < 0 || pf > 40) fail_('Joueurs par faction : entre 0 (illimité) et 40.');
      if (!Number.isInteger(t) || t < 2 || t > 10) fail_('Taille des groupes : entre 2 et 10.');
      if (mode === 'solo' && pf === 0) fail_('Un terrain d\'entraînement doit avoir un nombre de joueurs.');
      parFaction = String(mode === 'arene' ? 0 : pf);
      taille = String(t);
    }
    const ligne = { type: type, groupe: groupe, nom: nom, mode: mode, par_faction: parFaction, taille: taille, actif: d.active === false ? '0' : '1' };
    if (d.id) {
      const ancien = tout.find((c) => c.id === d.id);
      if (!ancien) fail_('Catégorie introuvable.');
      if (ancien.type !== type) fail_('Le type d\'une catégorie ne peut pas changer.');
      update_('Categories', ancien._row, Object.assign({}, ancien, ligne));
      // renommage : les événements existants suivent
      if (ancien.nom !== nom) {
        rows_('Evenements').filter((e) => e.type === type && e.zone === ancien.nom).forEach((e) => {
          e.zone = nom;
          update_('Evenements', e._row, e);
        });
      }
    } else {
      const ordre = tout.reduce((m, c) => Math.max(m, Number(c.ordre) || 0), 0) + 1;
      insert_('Categories', Object.assign({ id: newId_('k_'), ordre: String(ordre) }, ligne));
    }
    return etat_(moi);
  },

  supprimerCategorie(req) {
    const moi = exigeRole_(req, ['admin']);
    const c = catalogue_().find((x) => x.id === req.id);
    if (!c) fail_('Catégorie introuvable.');
    remove_('Categories', [c]);
    return etat_(moi);
  },

  deplacerCategorie(req) {
    const moi = exigeRole_(req, ['admin']);
    const liste = catalogue_();
    const c = liste.find((x) => x.id === req.id);
    if (!c) fail_('Catégorie introuvable.');
    const memeType = liste.filter((x) => x.type === c.type && x.groupe === c.groupe);
    const i = memeType.indexOf(c);
    const voisin = memeType[i + (req.sens === 'haut' ? -1 : 1)];
    if (voisin) {
      const o = c.ordre;
      c.ordre = voisin.ordre;
      voisin.ordre = o;
      if (c.ordre === voisin.ordre) c.ordre = String(Number(c.ordre) + (req.sens === 'haut' ? -0.5 : 0.5));
      update_('Categories', c._row, c);
      update_('Categories', voisin._row, voisin);
    }
    return etat_(moi);
  },

  sauverParametres(req) {
    const moi = exigeRole_(req, ['admin']);
    const valeurs = {
      nom_site: texte_(req.nom, 'Nom du site', 2, 48),
      sous_titre: texte_(req.sousTitre, 'Sous-titre', 0, 96),
    };
    const lignes = rows_('Parametres');
    Object.keys(valeurs).forEach((cle) => {
      const l = lignes.find((x) => x.cle === cle);
      if (l) update_('Parametres', l._row, { cle: cle, valeur: valeurs[cle] });
      else insert_('Parametres', { cle: cle, valeur: valeurs[cle] });
    });
    return etat_(moi);
  },

  // Pointage de la présence réelle (après l'événement) : present (+1) | retard prévenu (0) | retard_np = retard non prévenu (-1) | absent | ''
  pointer(req) {
    const moi = exigeRole_(req, ROLES_ORGA);
    const ev = rows_('Evenements').find((e) => e.id === req.evenementId);
    if (!ev) fail_('Événement introuvable.');
    exigeGestion_(moi, ev);
    if (req.inscriptionId) {
      const ins = rows_('Inscriptions').find((i) => i.id === req.inscriptionId && i.evenement_id === ev.id);
      if (!ins) fail_('Inscription introuvable.');
      const p = String(req.pointage || '');
      if (['', 'present', 'retard', 'retard_np', 'absent'].indexOf(p) < 0) fail_('Pointage invalide.');
      JOURNAL.details.avant = ins.pointage || '';
      ins.pointage = p;
      update_('Inscriptions', ins._row, ins);
    }
    if (req.finReelle !== undefined) {
      const f = String(req.finReelle || '');
      if (f && !/^\d{2}:\d{2}$/.test(f)) fail_('Heure de fin invalide.');
      update_('Evenements', ev._row, Object.assign({}, ev, { fin_reelle: f }));
    }
    return etat_(moi);
  },

  annulerEvenement(req) {
    const moi = exigeRole_(req, ROLES_ORGA);
    const ev = rows_('Evenements').find((e) => e.id === req.evenementId);
    if (!ev) fail_('Événement introuvable.');
    exigeGestion_(moi, ev);
    update_('Evenements', ev._row, Object.assign({}, ev, { statut: req.annule ? 'annule' : '' }));
    return etat_(moi);
  },

  changerEffectif(req) {
    const moi = exigeRole_(req, ROLES_STAFF);
    const n = Math.floor(Number(req.effectif));
    if (!(n >= 0 && n <= 100000)) fail_('Effectif invalide.');
    ecrireParametre_('effectif', String(n));
    JOURNAL.details.effectif = n;
    return statistiques_(moi);
  },

  // Page vue (compteur de visites intégré, sans outil externe)
  visite(req) {
    const sid = String(req.sid || '').slice(0, 40);
    if (!sid) return {};
    const cache = CacheService.getScriptCache();
    const cle = 'vis_' + sid;
    const n = Number(cache.get(cle) || 0);
    if (n >= 300) return {};
    cache.put(cle, String(n + 1), 21600);
    const moi = auth_(req.jeton);
    insert_('Visites', {
      quand: maintenant_(),
      sid: sid,
      page: String(req.page || '').slice(0, 24),
      appareil: req.appareil === 'mobile' ? 'mobile' : 'ordinateur',
      compte_id: moi ? moi.id : '',
    });
    return {};
  },

  statistiques(req) {
    return statistiques_(exigeRole_(req, ROLES_STAFF));
  },

  changerRole(req) {
    const moi = exigeRole_(req, ['admin']);
    if (!ROLES_COMPTE.includes(req.role)) fail_('Rôle invalide.');
    if (req.compteId === moi.id) fail_('Tu ne peux pas modifier ton propre rôle.');
    const cible = rows_('Comptes').find((c) => c.id === req.compteId);
    if (!cible) fail_('Compte introuvable.');
    JOURNAL.details.cible = cible.nom;
    JOURNAL.details.cibleId = cible.id;
    JOURNAL.details.avant = cible.role;
    cible.role = req.role;
    update_('Comptes', cible._row, cible);
    return etat_(moi);
  },
};

// ───────────────────────── État renvoyé à la page ─────────────────────────

function etat_(moi) {
  // Rien n'est visible sans compte : seuls le nom et le sous-titre du site sont renvoyés.
  if (!moi) return { events: [], me: null, site: parametresSite_() };
  const persos = rows_('Personnages');
  const persoParId = {};
  persos.forEach((p) => { persoParId[p.id] = p; });
  const inscriptions = rows_('Inscriptions');
  const gestion = !!moi && ROLES_ORGA.includes(moi.role);
  const tousComptes = rows_('Comptes');
  const nomCompte = {};
  tousComptes.forEach((c) => { nomCompte[c.id] = c.nom; });

  const ctx = { moi: moi, gestion: gestion, persoParId: persoParId, inscriptions: inscriptions, nomCompte: nomCompte, mesLien: {} };
  const evenements = rows_('Evenements').map((e) => vueEvenement_(e, ctx));

  let me = null;
  let comptes;
  if (moi) {
    me = {
      id: moi.id,
      nom: moi.nom,
      role: moi.role,
      simulation: moi.simulation ? moi.role : '',
      characters: persos.filter((p) => p.compte_id === moi.id).map(persoPublic_),
      preferences: lirePreferences_(moi),
    };
    if (ROLES_STAFF.includes(moi.role)) {
      comptes = tousComptes.map((c) => ({
        id: c.id,
        nom: c.nom,
        role: c.role,
        creeLe: c.cree_le,
        persos: persos.filter((p) => p.compte_id === c.id).map(persoPublic_),
        inscriptions: inscriptions.filter((i) => i.compte_id === c.id).length,
      }));
    }
  }
  const res = { events: evenements, me: me, site: parametresSite_(), catalogue: catalogue_().map(categoriePublique_), globals: globauxPublics_(ROLES_STAFF.includes(moi.role)) };
  if (comptes) res.comptes = comptes;
  if (ROLES_STAFF.includes(moi.role)) res.codeInvitation = codeInvitation_();
  if (moi.role === 'admin') {
    res.signalements = rows_('Signalements').sort((a, b) => String(b.quand).localeCompare(String(a.quand))).map((x) => ({
      id: x.id, quand: x.quand, auteur: x.auteur, compteId: x.compte_id, categorie: x.categorie, message: x.message, contexte: x.contexte, statut: x.statut || 'ouvert', traiteLe: x.traite_le,
    }));
  }
  return res;
}

// Un événement tel qu'un membre le voit (ctx.moi null = visiteur du lien unique ; ctx.mesLien = ses inscriptions).
function vueEvenement_(e, ctx) {
  const moi = ctx.moi;
  if (!ctx.brut && estMasque_(e, moi)) {
    return {
      id: e.id, title: e.titre, type: e.type, date: e.date, time: e.heure, endTime: e.heure_fin || '', endDate: finEvenement_(e).slice(0, 10),
      cap: 0, ilvl: 0, desc: '', zone: e.zone || '', faction: e.faction || '', difficulty: e.difficulte || '',
      organizer: ctx.nomCompte[e.cree_par] || '', cancelled: e.statut === 'annule', ended: true, hidden: true, canEdit: false, link: '', signups: [],
    };
  }
  return {
    id: e.id,
    title: e.titre,
    organizer: ctx.nomCompte[e.cree_par] || '',
    canEdit: peutGerer_(moi, e),
    link: peutGerer_(moi, e) ? e.lien || '' : '',
    type: e.type,
    date: e.date,
    time: e.heure,
    endTime: e.heure_fin || '',
    endDate: finEvenement_(e).slice(0, 10),
    ended: finEvenement_(e) < maintenantParis_(),
    cap: Number(e.places) || 0,
    ilvl: Number(e.ilvl) || 0,
    desc: e.description,
    zone: e.zone || '',
    faction: e.faction || '',
    difficulty: e.difficulte || '',
    cancelled: e.statut === 'annule',
    realEnd: e.fin_reelle || '',
    signups: marquerRemplacants_({ type: e.type, zone: e.zone, faction: e.faction, places: e.places, cap: Number(e.places) || 0 }, ctx.inscriptions
      .filter((i) => i.evenement_id === e.id && (ctx.persoParId[i.perso_id] || i.joueur_manuel))
      .map((i) => {
        const m = i.joueur_manuel ? lireManuel_(i) : null;
        const p = m ? { id: 'm:' + (m.nom + '-' + m.royaume).toLowerCase(), nom: m.nom, classe: m.classe, race: '', faction: m.faction, royaume: m.royaume } : ctx.persoParId[i.perso_id];
        const s = {
          id: i.id,
          mine: moi ? !m && i.compte_id === moi.id : !!ctx.mesLien[i.id],
          manual: !!m,
          viaLink: !!m && m.via === 'lien',
          charId: p.id,
          pseudo: p.nom,
          cls: p.classe,
          race: race_(p.race),
          faction: p.faction,
          realm: p.royaume || '',
          spec: i.spe,
          role: i.role,
          status: i.statut,
          comment: i.commentaire || '',
          group: Number(i.groupe) || 0,
          ilvl: Number(i.ilvl) || 0,
          bench: false,
          ordre: (i.inscrit_le || i.maj_le || '') + i.id,
        };
        if (ctx.gestion && peutGerer_(moi, e)) s.pointage = i.pointage || '';
        if (ctx.gestion) {
          s.compte = m ? (m.via === 'lien' ? 'Inscrit via le lien' : 'Ajouté par ' + (ctx.nomCompte[m.ajoute_par] || '?')) : ctx.nomCompte[i.compte_id] || '?';
          s.compteId = i.compte_id;
          s.majLe = i.maj_le;
        }
        return s;
      })),
  };
}

function codeInvitation_() {
  const p = rows_('Parametres').find((x) => x.cle === 'code_invitation');
  if (p && p.valeur) return p.valeur;
  const code = genererCode_();
  ecrireParametre_('code_invitation', code);
  return code;
}

function genererCode_() {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c = '';
  for (let i = 0; i < 8; i++) c += a.charAt(Math.floor(Math.random() * a.length));
  return c.slice(0, 4) + '-' + c.slice(4);
}

function ecrireParametre_(cle, valeur) {
  const l = rows_('Parametres').find((x) => x.cle === cle);
  if (l) update_('Parametres', l._row, { cle: cle, valeur: valeur });
  else insert_('Parametres', { cle: cle, valeur: valeur });
}

function parametresSite_() {
  const params = Object.assign({}, PARAMETRES_DEFAUT);
  rows_('Parametres').forEach((p) => { params[p.cle] = p.valeur; });
  return { nom: params.nom_site, sousTitre: params.sous_titre };
}

function persoPublic_(p) {
  return { id: p.id, name: p.nom, realm: p.royaume || '', faction: p.faction, race: race_(p.race), cls: p.classe, spec: p.spe, main: p.principal === '1' };
}

// ───────────────────────── Règles métier ─────────────────────────

function auth_(jeton) {
  if (!jeton) return null;
  const s = rows_('Sessions').find((x) => x.jeton === jeton);
  if (!s) return null;
  const c = rows_('Comptes').find((x) => x.id === s.compte_id) || null;
  if (c && SIMULATION && c.role === 'admin') return Object.assign({}, c, { role: SIMULATION, simulation: true });
  return c;
}

function exigeCompte_(req) {
  const moi = auth_(req.jeton);
  if (!moi) fail_('Ta session a expiré, reconnecte-toi.');
  return moi;
}

// Un membre gère les événements qu'il a créés ; les modérateurs et l'administrateur les gèrent tous.
function peutGerer_(moi, ev) {
  return !!moi && (ROLES_STAFF.includes(moi.role) || (moi.role === 'membre' && ev.cree_par === moi.id));
}
function exigeGestion_(moi, ev) {
  if (!peutGerer_(moi, ev)) fail_('Seuls l\'organisateur de cet événement et les administrateurs peuvent le modifier.');
}

function exigeRole_(req, roles) {
  const moi = exigeCompte_(req);
  if (!roles.includes(moi.role)) fail_('Tu n\'as pas les droits pour cette action.');
  return moi;
}

function nouvelleSession_(compteId) {
  const jeton = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, '');
  insert_('Sessions', { jeton: jeton, compte_id: compteId, cree_le: maintenant_() });
  return jeton;
}

function lireJoueurManuel_(req, ev) {
  const j = req.joueur || {};
  const joueur = {
    nom: texte_(j.name, 'Nom du personnage', 2, 24),
    royaume: String(j.realm || '').trim().slice(0, 40),
    faction: FACTIONS.includes(j.faction) ? j.faction : fail_('Faction invalide.'),
    classe: texte_(j.cls, 'Classe', 1, 40),
  };
  const d = {
    joueur: joueur,
    spe: texte_(j.spec, 'Spécialisation', 1, 40),
    role: ROLES_JEU.includes(j.role) ? j.role : fail_('Rôle invalide.'),
    statut: STATUTS.includes(req.statut) ? req.statut : 'confirmed',
    commentaire: String(req.commentaire || '').trim().slice(0, 140),
    ilvl: lireIlvl_(req.ilvl, null),
  };
  if (ev.type === 'pvp' && d.role === 'tank') fail_('Pas de tank en JcJ : choisis une spécialisation soigneur ou DPS.');
  if (ev.faction && joueur.faction !== ev.faction) fail_('Cet événement est réservé à la faction ' + ev.faction + '.');
  return d;
}

// Crée ou met à jour la ligne d'un joueur sans compte ; refuse un doublon nom + royaume.
function ecrireManuel_(ev, existante, d) {
  const toutes = rows_('Inscriptions').filter((i) => i.evenement_id === ev.id);
  const cle = (x) => (x.nom + '-' + x.royaume).toLowerCase();
  const doublon = toutes.some((i) => i.joueur_manuel && (!existante || i.id !== existante.id) && cle(lireManuel_(i)) === cle(d.joueur));
  if (doublon) fail_(d.joueur.nom + (d.joueur.royaume ? '-' + d.joueur.royaume : '') + ' est déjà inscrit à cet événement.');
  let inscritLe = maintenant_();
  if (existante && existante.statut !== 'absent' && lireManuel_(existante).faction === d.joueur.faction) inscritLe = existante.inscrit_le;
  const ligne = Object.assign({}, existante || {}, {
    id: existante ? existante.id : newId_('i_'),
    evenement_id: ev.id,
    compte_id: '',
    perso_id: '',
    spe: d.spe,
    role: d.role,
    statut: d.statut,
    maj_le: maintenant_(),
    inscrit_le: inscritLe,
    commentaire: d.commentaire,
    groupe: existante ? existante.groupe : '',
    joueur_manuel: JSON.stringify(d.joueur),
    cree_le: existante ? existante.cree_le || existante.inscrit_le || '' : maintenant_(),
    ilvl: d.ilvl,
  });
  if (existante) {
    const m0 = lireManuel_(existante);
    JOURNAL.details.avant = { perso: m0.nom, faction: m0.faction, statut: existante.statut, spe: existante.spe, role: existante.role };
  }
  JOURNAL.details.faction = d.joueur.faction;
  if (existante) update_('Inscriptions', existante._row, ligne);
  else insert_('Inscriptions', ligne);
  JOURNAL.inscription_id = ligne.id;
  JOURNAL.evenement_id = ev.id;
  JOURNAL.details.nouvelle = !existante;
  return ligne;
}

// ───────── Fin d'événement / visibilité ─────────
function maintenantParis_() {
  return Utilities.formatDate(new Date(), 'Europe/Paris', "yyyy-MM-dd'T'HH:mm");
}
function plusJours_(iso, n) {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
// Fin effective « yyyy-MM-ddTHH:mm » : date de fin + heure de fin ; sans date de fin, une heure de fin
// plus tôt que le début veut dire le lendemain ; sans heure de fin, fin de journée.
function finEvenement_(e) {
  if (e.date_fin) return e.date_fin + 'T' + (e.heure_fin || '23:59');
  if (e.heure_fin) return (e.heure_fin < e.heure ? plusJours_(e.date, 1) : e.date) + 'T' + e.heure_fin;
  return e.date + 'T23:59';
}
// Un événement terminé n'est plus consultable par les membres (ni via le lien).
// L'organisateur de l'événement garde l'accès 24 h après la fin, pour le pointage.
function estMasque_(e, moi) {
  const fin = finEvenement_(e);
  const maintenant = maintenantParis_();
  if (fin >= maintenant) return false;
  if (moi && ROLES_STAFF.includes(moi.role)) return false;
  if (moi && e.cree_par === moi.id) {
    const d = new Date(fin + ':00Z');
    d.setUTCHours(d.getUTCHours() + 24);
    if (d.toISOString().slice(0, 16) >= maintenant) return false;
  }
  return true;
}

// ───────── RGPD : effacement complet d'un compte ─────────
function effacerCompte_(cible) {
  const persos = rows_('Personnages').filter((p) => p.compte_id === cible.id);
  const persoIds = persos.map((p) => p.id);
  const inscriptions = rows_('Inscriptions').filter((i) => i.compte_id === cible.id);
  const insIds = inscriptions.map((i) => i.id);
  // les places libérées sont signalées sans nommer la personne
  retirerAvecJournal_(inscriptions, 'suppression d\'un compte', '');
  remove_('Personnages', persos);
  remove_('Sessions', rows_('Sessions').filter((x) => x.compte_id === cible.id));
  // journal : on efface tout ce qui concerne la personne (ses actions, ses inscriptions, ses personnages)
  remove_('Journal', rows_('Journal').filter((j) => {
    if (j.compte_id === cible.id) return true;
    if (j.inscription_id && insIds.indexOf(j.inscription_id) >= 0) return true;
    const d = lireDetails_(j);
    return d.cibleId === cible.id || (d.persoId && persoIds.indexOf(d.persoId) >= 0) ||
      (d.nom && String(d.nom).toLowerCase() === String(cible.nom).toLowerCase());
  }));
  remove_('Visites', rows_('Visites').filter((v) => v.compte_id === cible.id));
  remove_('Signalements', rows_('Signalements').filter((x) => x.compte_id === cible.id));
  // ses événements restent (d'autres y sont inscrits) mais ne sont plus rattachés à lui
  rows_('Evenements').filter((e) => e.cree_par === cible.id).forEach((e) => update_('Evenements', e._row, Object.assign({}, e, { cree_par: '' })));
  rows_('Globaux').filter((g) => g.cree_par === cible.id).forEach((g) => update_('Globaux', g._row, Object.assign({}, g, { cree_par: '' })));
  rows_('Inscriptions').filter((i) => i.joueur_manuel && lireManuel_(i).ajoute_par === cible.id).forEach((i) => {
    const m = lireManuel_(i); m.ajoute_par = '';
    update_('Inscriptions', i._row, Object.assign({}, i, { joueur_manuel: JSON.stringify(m) }));
  });
  remove_('Comptes', [rows_('Comptes').find((c) => c.id === cible.id)].filter(Boolean));
}

// Retire des inscriptions en notant, par événement, « une place s'est libérée » et les promotions de remplaçants
function retirerAvecJournal_(inscriptions, cause, perso) {
  const parEv = {};
  inscriptions.forEach((i) => { (parEv[i.evenement_id] = parEv[i.evenement_id] || []).push(i); });
  Object.keys(parEv).forEach((evId) => {
    let avant = null;
    try { avant = etatRemplacants_(evId); } catch (e) { avant = null; }
    remove_('Inscriptions', parEv[evId]);
    const titulaires = parEv[evId].filter((i) => i.statut !== 'absent').length;
    insert_('Journal', { id: newId_('j_'), quand: maintenantIso_(), sid: '', compte_id: '', acteur: 'automatique', action: 'place_liberee',
      evenement_id: evId, inscription_id: '', details: JSON.stringify({ cause: cause, perso: perso || '', places: titulaires }) });
    JOURNAL.cause = cause;
    if (avant) { try { journaliserRemplacants_({}, avant); } catch (e) { /* rien */ } }
    JOURNAL.cause = '';
  });
}
function maintenantIso_() { return maintenant_(); }

function lireDetails_(j) {
  try { return JSON.parse(j.details || '{}'); } catch (e) { return {}; }
}

const STATUT_FR = { confirmed: 'Présent', tentative: 'Incertain', absent: 'Absent' };
const ROLE_JEU_FR = { tank: 'tank', heal: 'soigneur', dps: 'DPS' };

// Texte lisible d'une ligne de journal (detaille = vue organisateur / staff, avec l'auteur des actions)
function texteActivite_(j, d, detaille) {
  const a = j.action;
  const qui = d.perso || '';
  const par = detaille && j.acteur && j.acteur !== 'automatique' ? ' (par ' + j.acteur + ')' : '';
  if (a === 'creerEvenement') return 'Événement créé' + par;
  if (a === 'modifierEvenement') {
    if (d.reporte) return 'Événement reporté : ' + d.avant + ' → ' + d.apres + par;
    if (d.places) return 'Nombre de places modifié : ' + d.places + par;
    return detaille ? 'Événement modifié' + par : '';
  }
  if (a === 'annulerEvenement') return (d.annule ? 'Événement annulé' : 'Événement rétabli') + par;
  if (a === 'inscrire' || a === 'ajouterJoueurManuel' || a === 'inscrireParLien') {
    const via = a === 'ajouterJoueurManuel' ? ' (ajouté par l\'organisateur)' : a === 'inscrireParLien' ? ' (via le lien)' : '';
    if (d.nouvelle) return qui + ' s\'est inscrit' + (d.role ? ' en ' + (ROLE_JEU_FR[d.role] || d.role) : '') + (d.statut && d.statut !== 'confirmed' ? ' — ' + STATUT_FR[d.statut] : '') + via + par;
    const av = d.avant || {};
    const morceaux = [];
    if (av.perso && av.perso !== qui) morceaux.push(av.perso + ' a été remplacé par ' + qui);
    if (av.faction && d.faction && av.faction !== d.faction) morceaux.push(qui + ' a changé de faction (' + av.faction + ' → ' + d.faction + ')');
    if (av.statut && d.statut && av.statut !== d.statut) morceaux.push(qui + ' est passé ' + STATUT_FR[d.statut] + ' (avant : ' + STATUT_FR[av.statut] + ')');
    if (av.role && d.role && av.role !== d.role) morceaux.push(qui + ' joue maintenant ' + (ROLE_JEU_FR[d.role] || d.role) + (d.spe ? ' (' + d.spe + ')' : ''));
    else if (av.spe && d.spe && av.spe !== d.spe) morceaux.push(qui + ' a changé de spécialisation (' + d.spe + ')');
    if (!morceaux.length) return detaille ? qui + ' a modifié son inscription' + par : '';
    return morceaux.join(' · ') + par;
  }
  if (a === 'desinscrire' || a === 'desinscrireParLien') {
    const noms = (d.persos || []).join(', ') || 'Un joueur';
    return noms + ((d.persos || []).length > 1 ? ' se sont désinscrits' : ' s\'est désinscrit') + ' — place libérée' + par;
  }
  if (a === 'modifierInscription') {
    if (d.retirer) return (qui || 'Un joueur') + ' a été retiré par l\'organisateur — place libérée' + par;
    if (d.statut) return (qui || 'Un joueur') + ' est passé ' + STATUT_FR[d.statut] + ' (par l\'organisateur)' + par;
    return '';
  }
  if (a === 'place_liberee') {
    const n = Number(d.places) || 0;
    return (n > 1 ? n + ' places se sont libérées' : 'Une place s\'est libérée') + ' (cause : ' + d.cause + (d.perso ? ', ' + d.perso : '') + ')';
  }
  if (a === 'promu') return (qui || 'Un remplaçant') + ' passe titulaire' + (d.cause ? ' (place libérée : ' + d.cause + ')' : ' (une place s\'est libérée)');
  if (a === 'mis_remplacant') return (qui || 'Un joueur') + ' passe remplaçant';
  if (a === 'placerGroupe') return detaille ? 'Déplacement de groupe' + (d.groupe ? ' → groupe ' + d.groupe : ' → automatique') + par : '';
  if (a === 'reinitialiserGroupes') return detaille ? 'Groupes remis en automatique' + par : '';
  if (a === 'pointer') return detaille ? 'Pointage' + (d.pointage ? ' : ' + d.pointage : d.finReelle ? ' : fin réelle ' + d.finReelle : '') + par : '';
  if (a === 'genererLien') return detaille ? (d.desactiver ? 'Lien unique désactivé' : 'Lien unique généré') + par : '';
  if (a.indexOf('erreur:') === 0) return detaille ? 'Erreur (' + a.slice(7) + ') : ' + (d.message || '') + par : '';
  return '';
}

// ───────── Événements globaux ─────────
function globauxPublics_(staff) {
  const maintenant = maintenantParis_();
  return rows_('Globaux').filter((g) => staff || g.fin >= maintenant).sort((a, b) => String(a.debut).localeCompare(String(b.debut)))
    .map((g) => ({ id: g.id, title: g.titre, start: g.debut, end: g.fin, url: g.url, image: g.image, text: g.texte || '', current: g.debut <= maintenant && g.fin >= maintenant, expired: g.fin < maintenant }));
}
// Réécrit une fois pour toutes les anciens rôles « organisateur » en « membre » dans la feuille
function migrerRoles_() {
  const sh = table_('Comptes');
  const n = sh.getLastRow();
  if (n < 2) return;
  const col = TABLES.Comptes.indexOf('role') + 1;
  const plage = sh.getRange(2, col, n - 1, 1);
  const vals = plage.getDisplayValues();
  let change = false;
  vals.forEach((r) => { if (r[0] === 'organisateur') { r[0] = 'membre'; change = true; } });
  if (change) { plage.setValues(vals); delete MEMO.Comptes; }
}
function purgerGlobaux_() {
  const maintenant = maintenantParis_();
  const expires = rows_('Globaux').filter((g) => g.fin && g.fin < maintenant);
  if (expires.length) remove_('Globaux', expires);
}

function lirePreferences_(c) {
  try { return Object.assign({ theme: 'sombre', taille: 'normale', daltonien: 'aucun', contraste: false, animations: true }, JSON.parse(c.preferences || '{}')); }
  catch (e) { return { theme: 'sombre', taille: 'normale', daltonien: 'aucun', contraste: false, animations: true }; }
}

function lireIlvl_(v, existante) {
  if (v === undefined || v === null || v === '') return existante ? existante.ilvl || '' : '';
  const n = Math.round(Number(v));
  if (!(n >= 0 && n <= 2000)) fail_('Niveau d\'objet (ilvl) invalide.');
  return n ? String(n) : '';
}

// Toutes les données utiles aux statistiques (réservé administrateur / modérateurs)
function statistiques_(moi) {
  const persos = rows_('Personnages');
  const persoParId = {};
  persos.forEach((p) => { persoParId[p.id] = p; });
  const comptes = rows_('Comptes');
  const nomCompte = {};
  comptes.forEach((c) => { nomCompte[c.id] = c.nom; });
  const inscriptions = rows_('Inscriptions');
  const insParId = {};
  inscriptions.forEach((i) => { insParId[i.id] = i; });
  const ctx = { moi: moi, gestion: true, persoParId: persoParId, inscriptions: inscriptions, nomCompte: nomCompte, mesLien: {} };
  const events = rows_('Evenements').map((e) => {
    const v = vueEvenement_(e, ctx);
    v.creeLe = e.cree_le || '';
    v.creePar = e.cree_par || '';
    v.statut = e.statut || '';
    v.finReelle = e.fin_reelle || '';
    v.signups.forEach((x) => {
      const i = insParId[x.id] || {};
      x.creeLe = i.cree_le || i.inscrit_le || i.maj_le || '';
      x.inscritLe = i.inscrit_le || '';
      x.pointage = i.pointage || '';
      x.ilvl = Number(i.ilvl) || 0;
      x.persoId = i.perso_id || '';
      x.principal = !!(persoParId[i.perso_id] && persoParId[i.perso_id].principal === '1');
    });
    return v;
  });
  // fréquentation : agrégée côté serveur (90 derniers jours)
  const limite = Utilities.formatDate(new Date(Date.now() - 90 * 864e5), 'Europe/Paris', 'yyyy-MM-dd');
  const visites = rows_('Visites').filter((v) => String(v.quand).slice(0, 10) >= limite)
    .map((v) => [String(v.quand).slice(0, 16), v.sid, v.page, v.appareil === 'mobile' ? 1 : 0, v.compte_id ? 1 : 0]);
  const props = PropertiesService.getScriptProperties().getProperties();
  const tech = Object.keys(props).filter((k) => k.indexOf('tech_') === 0).sort().slice(-60)
    .map((k) => Object.assign({ jour: k.slice(5) }, JSON.parse(props[k])));
  const tailles = Object.keys(TABLES).map((t) => {
    const sh = table_(t);
    return { table: t, lignes: Math.max(0, sh.getLastRow() - 1), colonnes: TABLES[t].length, cellules: sh.getMaxRows() * sh.getMaxColumns() };
  });
  const eff = rows_('Parametres').find((x) => x.cle === 'effectif');
  return {
    stats: {
      genere: maintenant_(),
      events: events,
      comptes: comptes.map((c) => ({ id: c.id, nom: c.nom, role: c.role, creeLe: c.cree_le })),
      persos: persos.map((p) => ({ id: p.id, compteId: p.compte_id, nom: p.nom, cls: p.classe, spec: p.spe, faction: p.faction, race: race_(p.race),
        realm: p.royaume || '', principal: p.principal === '1', creeLe: p.cree_le })),
      journal: rows_('Journal').slice(-6000).map((j) => ({ quand: j.quand, sid: j.sid, compteId: j.compte_id, acteur: j.acteur, action: j.action,
        evId: j.evenement_id, insId: j.inscription_id, d: (function () { try { return JSON.parse(j.details || '{}'); } catch (e) { return {}; } })() })),
      visites: visites,
      tech: tech,
      tailles: tailles,
      effectif: eff ? Number(eff.valeur) || 0 : 0,
    },
  };
}

function jetonLien_() {
  return Utilities.getUuid().replace(/-/g, '').slice(0, 20);
}

function evenementDuLien_(lien) {
  const l = String(lien || '');
  const ev = l.length >= 16 && rows_('Evenements').find((e) => e.lien && e.lien === l);
  if (!ev) fail_('Ce lien d\'inscription n\'est pas valide ou a été désactivé par l\'organisateur.');
  return ev;
}

function inscriptionParCle_(ev, id, cle) {
  if (!id || !cle) return null;
  return rows_('Inscriptions').find((i) => i.id === id && i.evenement_id === ev.id && i.joueur_manuel &&
    lireManuel_(i).via === 'lien' && lireManuel_(i).cle === String(cle)) || null;
}

// Le visiteur du lien voit cet événement exactement comme dans l'Espace membre (roster compris), et rien d'autre.
// mes : inscriptions mémorisées par son navigateur [{id, cle}] — seules celles dont la clé est bonne sont « à lui ».
function vueLien_(ev, mes) {
  const persoParId = {};
  rows_('Personnages').forEach((p) => { persoParId[p.id] = p; });
  const nomCompte = {};
  rows_('Comptes').forEach((c) => { nomCompte[c.id] = c.nom; });
  const mesLien = {};
  (Array.isArray(mes) ? mes.slice(0, 50) : []).forEach((x) => {
    if (x && inscriptionParCle_(ev, x.id, x.cle)) mesLien[x.id] = true;
  });
  const ctx = { moi: null, gestion: false, persoParId: persoParId, inscriptions: rows_('Inscriptions'), nomCompte: nomCompte, mesLien: mesLien };
  const event = vueEvenement_(ev, ctx);
  event.past = ev.date < aujourdhui_();
  return { event: event, catalogue: catalogue_().map(categoriePublique_), globals: globauxPublics_(false) };
}

function aujourdhui_() {
  return Utilities.formatDate(new Date(), 'Europe/Paris', 'yyyy-MM-dd');
}

// « Kul Tiran » a été renommé « Kultirassien ».
function race_(r) {
  return r === 'Kul Tiran' ? 'Kultirassien' : r;
}

function lireManuel_(i) {
  try { return Object.assign({ nom: '?', royaume: '', faction: '', classe: '' }, JSON.parse(i.joueur_manuel)); }
  catch (e) { return { nom: '?', royaume: '', faction: '', classe: '' }; }
}

function creerOuMajPerso_(moi, d) {
  const perso = {
    nom: texte_(d.name, 'Nom du personnage', 2, 24),
    royaume: texte_(d.realm, 'Royaume', 2, 40),
    faction: FACTIONS.includes(d.faction) ? d.faction : fail_('Faction invalide.'),
    race: texte_(d.race, 'Race', 1, 40),
    classe: texte_(d.cls, 'Classe', 1, 40),
    spe: texte_(d.spec, 'Spécialisation', 1, 40),
  };
  if (d.main !== undefined) perso.principal = d.main ? '1' : '';
  const persos = rows_('Personnages');
  // un seul personnage principal par compte
  if (perso.principal === '1') {
    persos.filter((p) => p.compte_id === moi.id && p.principal === '1' && p.id !== d.id)
      .forEach((p) => update_('Personnages', p._row, Object.assign({}, p, { principal: '' })));
  }
  const doublon = persos.find((p) => p.compte_id === moi.id && p.nom.toLowerCase() === perso.nom.toLowerCase() && p.id !== d.id);
  if (doublon) fail_('Tu as déjà un personnage nommé « ' + doublon.nom + ' ».');
  if (d.id) {
    const ancien = persos.find((p) => p.id === d.id && p.compte_id === moi.id);
    if (!ancien) fail_('Personnage introuvable.');
    const maj = Object.assign({}, ancien, perso);
    update_('Personnages', ancien._row, maj);
    return maj;
  }
  const nouveau = Object.assign({ id: newId_('p_'), compte_id: moi.id, cree_le: maintenant_() }, perso);
  insert_('Personnages', nouveau);
  return nouveau;
}

function lireEvenement_(d) {
  const date = String(d.date || '');
  const heure = String(d.time || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) fail_('Date invalide.');
  if (!/^\d{2}:\d{2}$/.test(heure)) fail_('Heure invalide.');
  const heureFin = String(d.endTime || '');
  if (heureFin && !/^\d{2}:\d{2}$/.test(heureFin)) fail_('Heure de fin invalide.');
  let dateFin = String(d.endDate || '');
  if (dateFin && !/^\d{4}-\d{2}-\d{2}$/.test(dateFin)) fail_('Date de fin invalide.');
  if (dateFin && dateFin < date) fail_('La date de fin ne peut pas être avant la date de début.');
  if (dateFin && dateFin === date) dateFin = '';
  if (dateFin && heureFin === '') fail_('Indique l\'heure de fin pour un événement sur plusieurs jours.');
  const type = TYPES_EVENEMENT.includes(d.type) ? d.type : fail_('Type d\'événement invalide.');
  let places = Math.max(0, Math.min(40, Number(d.cap) || 0));
  let zone = '';
  let faction = '';
  let difficulte = '';
  if (type === 'mythic') places = 0; // donjon : groupes de 5 ajoutés automatiquement
  if (type !== 'pvp') {
    // raid, donjon, autre : réservé à une faction ou ouvert aux deux
    faction = d.faction ? (FACTIONS.includes(d.faction) ? d.faction : fail_('Faction invalide.')) : '';
    zone = String(d.zone || '').trim().slice(0, 64);
    if (type === 'raid' || type === 'mythic') {
      difficulte = d.difficulty ? (DIFFICULTES[type].includes(d.difficulty) ? d.difficulty : fail_('Difficulté invalide.')) : '';
    }
  }
  if (type === 'pvp') {
    zone = String(d.zone || '');
    const z = zonesJcj_()[zone];
    if (!z) fail_('Choisis une zone JcJ.');
    if (z.mode === 'solo') {
      faction = FACTIONS.includes(d.faction) ? d.faction : fail_('Choisis la faction de l\'entraînement (Horde ou Alliance).');
      places = z.parFaction;
    } else {
      places = z.parFaction * 2;
    }
  }
  return {
    titre: texte_(d.title, 'Titre', 1, 64),
    type: type,
    date: date,
    heure: heure,
    heure_fin: heureFin,
    date_fin: dateFin,
    places: String(places),
    ilvl: String(Math.max(0, Math.min(999, Number(d.ilvl) || 0))),
    description: String(d.desc || '').slice(0, 400),
    zone: zone,
    faction: faction,
    difficulte: difficulte,
  };
}

function texte_(v, libelle, min, max) {
  const s = String(v == null ? '' : v).trim();
  if (s.length < min) fail_(libelle + ' : champ obligatoire' + (min > 1 ? ' (' + min + ' caractères minimum).' : '.'));
  if (s.length > max) fail_(libelle + ' : ' + max + ' caractères maximum.');
  return s;
}

// Ancien format (un seul SHA-256) : seulement relu pour les comptes créés avant la v3.
function hashV1_(sel, mdp) {
  const octets = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, sel + '|' + mdp, Utilities.Charset.UTF_8);
  return Utilities.base64Encode(octets);
}

// Format actuel : "v2$<itérations>$<base64>" — SHA-256 répété, salé par compte.
function hashV2_(sel, mdp, iterations) {
  const depart = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, sel + '|' + mdp, Utilities.Charset.UTF_8);
  let h = depart;
  for (let i = 0; i < iterations; i++) {
    h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h.concat(depart));
  }
  return 'v2$' + iterations + '$' + Utilities.base64Encode(h);
}

function verifierMdp_(compte, mdp) {
  const e = String(compte.empreinte || '');
  if (e.indexOf('v2$') === 0) return hashV2_(compte.sel, mdp, Number(e.split('$')[1])) === e;
  return hashV1_(compte.sel, mdp) === e;
}

function definirMdp_(compte, mdp) {
  compte.sel = Utilities.getUuid();
  compte.empreinte = hashV2_(compte.sel, mdp, ITERATIONS_HACHAGE);
}

function validerMdp_(mdp, nom) {
  if (mdp.length < 8) fail_('Le mot de passe doit faire au moins 8 caractères.');
  if (mdp.length > 128) fail_('Le mot de passe est trop long (128 caractères maximum).');
  if (!/[a-zA-Z\u00C0-\u024F]/.test(mdp) || !/[0-9]/.test(mdp)) fail_('Le mot de passe doit contenir au moins une lettre et un chiffre.');
  if (nom && mdp.toLowerCase().indexOf(String(nom).toLowerCase()) !== -1) fail_('Le mot de passe ne doit pas contenir ton nom de compte.');
}

function mdpFaible_(mdp, nom) {
  try { validerMdp_(mdp, nom); return false; } catch (e) { return true; }
}

function mdpTemporaire_() {
  const lettres = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
  const chiffres = '23456789';
  const tous = lettres + chiffres;
  let m = '';
  for (let i = 0; i < 12; i++) m += tous.charAt(Math.floor(Math.random() * tous.length));
  // garantit au moins un chiffre et une lettre
  return chiffres.charAt(Math.floor(Math.random() * chiffres.length)) + m.slice(1, 11) + lettres.charAt(Math.floor(Math.random() * lettres.length));
}

function newId_(prefixe) {
  return prefixe + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
}

function maintenant_() {
  return new Date().toISOString();
}

// ───────────────────────── Accès au Google Sheet ─────────────────────────
// Toutes les cellules sont stockées en texte brut, pour que Sheets ne
// transforme pas les dates ("2026-12-01") ou heures ("21:00") en nombres.

// Cache par requête : chaque onglet n'est lu qu'une fois par appel.
let MEMO = {};
let SS = null;
let FEUILLES = {};

function table_(nom) {
  if (!SS) SS = SpreadsheetApp.getActiveSpreadsheet();
  const ss = SS;
  if (FEUILLES[nom]) return FEUILLES[nom];
  const cols = TABLES[nom];
  let sh = ss.getSheetByName(nom);
  if (!sh) {
    sh = ss.insertSheet(nom);
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
    sh.setFrozenRows(1);
  } else if (sh.getLastColumn() < cols.length) {
    // nouvelle colonne ajoutée dans une mise à jour du script
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
  }
  FEUILLES[nom] = sh;
  return sh;
}

function rows_(nom) {
  if (!MEMO[nom]) MEMO[nom] = lireTable_(nom);
  // copies, pour que les modifications locales n'altèrent pas le cache
  return MEMO[nom].map((o) => Object.assign({}, o));
}

function lireTable_(nom) {
  const cols = TABLES[nom];
  const sh = table_(nom);
  const n = sh.getLastRow();
  if (n < 2) return [];
  const vals = sh.getRange(2, 1, n - 1, cols.length).getDisplayValues();
  const out = [];
  vals.forEach((r, i) => {
    if (!r[0]) return;
    const o = { _row: i + 2 };
    cols.forEach((c, j) => { o[c] = r[j]; });
    if (nom === 'Comptes' && o.role === 'organisateur') o.role = 'membre'; // ancien rôle fusionné
    out.push(o);
  });
  return out;
}

function ligne_(nom, obj) {
  return TABLES[nom].map((c) => (obj[c] == null ? '' : String(obj[c])));
}

function insert_(nom, obj) {
  const sh = table_(nom);
  const cols = TABLES[nom];
  const row = sh.getLastRow() + 1;
  if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 50);
  sh.getRange(row, 1, 1, cols.length).setNumberFormat('@').setValues([ligne_(nom, obj)]);
  delete MEMO[nom];
  delete MEMO._zones;
}

// Insère plusieurs lignes d'un coup (une seule écriture dans le Sheet)
function insertMany_(nom, objs) {
  if (!objs.length) return;
  const sh = table_(nom);
  const cols = TABLES[nom];
  const row = sh.getLastRow() + 1;
  if (row + objs.length > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), objs.length + 50);
  sh.getRange(row, 1, objs.length, cols.length).setNumberFormat('@').setValues(objs.map((o) => ligne_(nom, o)));
  delete MEMO[nom];
  delete MEMO._zones;
}

function update_(nom, row, obj) {
  const sh = table_(nom);
  const cols = TABLES[nom];
  sh.getRange(row, 1, 1, cols.length).setNumberFormat('@').setValues([ligne_(nom, obj)]);
  delete MEMO[nom];
  delete MEMO._zones;
}

function remove_(nom, lignes) {
  if (!lignes.length) return;
  const sh = table_(nom);
  lignes.map((l) => l._row).sort((a, b) => b - a).forEach((r) => sh.deleteRow(r));
  delete MEMO[nom];
  delete MEMO._zones;
}
