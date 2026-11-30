/** @OnlyCurrentDoc */
/**
 * WoW Event Registration — backend Google Apps Script
 * ----------------------------------------------------
 * Ce script est lié au Google Sheet qui sert de base de données.
 * Il crée lui-même les onglets nécessaires au premier appel :
 *   Comptes, Sessions, Personnages, Evenements, Inscriptions, Parametres
 *
 * Rôles possibles (colonne "role" de l'onglet Comptes) — rôle par défaut : organisateur
 *   membre       → Espace membre uniquement
 *   organisateur → Espace membre + Organisateur
 *   admin        → tout, + onglet Administration
 * Le tout premier compte créé devient automatiquement admin.
 *
 * Déploiement : Déployer → Nouveau déploiement → Application Web
 *   Exécuter en tant que : Moi
 *   Qui a accès : Tout le monde
 */

const TABLES = {
  Comptes: ['id', 'nom', 'nom_cle', 'sel', 'empreinte', 'role', 'cree_le'],
  Sessions: ['jeton', 'compte_id', 'cree_le'],
  Personnages: ['id', 'compte_id', 'nom', 'faction', 'race', 'classe', 'spe', 'cree_le', 'royaume'],
  Evenements: ['id', 'titre', 'type', 'date', 'heure', 'places', 'ilvl', 'description', 'cree_par', 'cree_le', 'zone', 'faction', 'difficulte', 'heure_fin', 'lien'],
  Inscriptions: ['id', 'evenement_id', 'compte_id', 'perso_id', 'spe', 'role', 'statut', 'maj_le', 'inscrit_le', 'commentaire', 'groupe', 'joueur_manuel'],
  Parametres: ['cle', 'valeur'],
  Categories: ['id', 'type', 'groupe', 'nom', 'mode', 'par_faction', 'taille', 'ordre', 'actif'],
};

const PARAMETRES_DEFAUT = {
  nom_site: 'Communauté Insanity',
  sous_titre: 'Planning des événements de la communauté',
};

const ROLES_COMPTE = ['membre', 'organisateur', 'moderateur', 'admin'];
const ROLES_ORGA = ['organisateur', 'moderateur', 'admin'];   // peuvent créer des événements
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

function handle_(req) {
  MEMO = {};
  SS = null;
  FEUILLES = {};
  const action = ACTIONS[req && req.action];
  if (!action) return json_({ ok: false, erreur: 'Action inconnue.' });
  const lock = LockService.getScriptLock();
  const ecriture = req.action !== 'etat';
  try {
    if (ecriture) lock.waitLock(20000);
    const res = action(req);
    return json_(Object.assign({ ok: true }, res));
  } catch (err) {
    const msg = err && err.utilisateur ? err.message : 'Erreur serveur : ' + (err && err.message);
    return json_({ ok: false, erreur: msg });
  } finally {
    if (ecriture) {
      try { lock.releaseLock(); } catch (e) { /* rien */ }
    }
  }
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
      role: comptes.length === 0 ? 'admin' : 'organisateur', // chaque membre peut organiser par défaut
      cree_le: maintenant_(),
    };
    definirMdp_(compte, mdp);
    insert_('Comptes', compte);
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
    remove_('Inscriptions', rows_('Inscriptions').filter((i) => i.perso_id === perso.id));
    remove_('Personnages', [perso]);
    return etat_(moi);
  },

  inscrire(req) {
    const moi = exigeCompte_(req);
    const ev = rows_('Evenements').find((e) => e.id === req.evenementId);
    if (!ev) fail_('Événement introuvable.');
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
    const ligne = {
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
    };
    if (existante) update_('Inscriptions', existante._row, ligne);
    else insert_('Inscriptions', ligne);
    return etat_(moi);
  },

  // Joueur sans compte ajouté à la main par l'organisateur (création ou modification via inscriptionId).
  ajouterJoueurManuel(req) {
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
    if (ev.date < aujourdhui_()) fail_('Cet événement est terminé.');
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
    const mien = inscriptionParCle_(ev, req.inscriptionId, req.cle);
    if (mien) remove_('Inscriptions', [mien]);
    return vueLien_(ev, req.mes);
  },

  desinscrire(req) {
    const moi = exigeCompte_(req);
    // inscriptionId : retire ce personnage seulement ; sinon tous les personnages du compte
    remove_('Inscriptions', rows_('Inscriptions').filter((i) => i.evenement_id === req.evenementId && i.compte_id === moi.id &&
      (!req.inscriptionId || i.id === req.inscriptionId)));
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
    return etat_(moi);
  },

  supprimerEvenement(req) {
    const moi = exigeRole_(req, ROLES_ORGA);
    const ev = rows_('Evenements').find((e) => e.id === req.id);
    if (!ev) fail_('Événement introuvable.');
    exigeGestion_(moi, ev);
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
    const moi = exigeRole_(req, ['admin']);
    if (req.compteId === moi.id) fail_('Utilise « Changer mon mot de passe » pour ton propre compte.');
    const cible = rows_('Comptes').find((c) => c.id === req.compteId);
    if (!cible) fail_('Compte introuvable.');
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
    remove_('Inscriptions', rows_('Inscriptions').filter((i) => i.compte_id === cible.id));
    remove_('Personnages', rows_('Personnages').filter((p) => p.compte_id === cible.id));
    remove_('Sessions', rows_('Sessions').filter((x) => x.compte_id === cible.id));
    remove_('Comptes', [cible]);
    return etat_(moi);
  },

  modifierInscription(req) {
    const moi = exigeRole_(req, ROLES_ORGA);
    const ins = rows_('Inscriptions').find((i) => i.id === req.inscriptionId);
    if (!ins) fail_('Inscription introuvable.');
    exigeGestion_(moi, rows_('Evenements').find((e) => e.id === ins.evenement_id) || {});
    if (req.retirer) {
      remove_('Inscriptions', [ins]);
    } else {
      if (!STATUTS.includes(req.statut)) fail_('Statut invalide.');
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

  changerRole(req) {
    const moi = exigeRole_(req, ['admin']);
    if (!ROLES_COMPTE.includes(req.role)) fail_('Rôle invalide.');
    if (req.compteId === moi.id) fail_('Tu ne peux pas modifier ton propre rôle.');
    const cible = rows_('Comptes').find((c) => c.id === req.compteId);
    if (!cible) fail_('Compte introuvable.');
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
      characters: persos.filter((p) => p.compte_id === moi.id).map(persoPublic_),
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
  const res = { events: evenements, me: me, site: parametresSite_(), catalogue: catalogue_().map(categoriePublique_) };
  if (comptes) res.comptes = comptes;
  if (ROLES_STAFF.includes(moi.role)) res.codeInvitation = codeInvitation_();
  return res;
}

// Un événement tel qu'un membre le voit (ctx.moi null = visiteur du lien unique ; ctx.mesLien = ses inscriptions).
function vueEvenement_(e, ctx) {
  const moi = ctx.moi;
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
    cap: Number(e.places) || 0,
    ilvl: Number(e.ilvl) || 0,
    desc: e.description,
    zone: e.zone || '',
    faction: e.faction || '',
    difficulty: e.difficulte || '',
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
          bench: false,
          ordre: (i.inscrit_le || i.maj_le || '') + i.id,
        };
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
  return { id: p.id, name: p.nom, realm: p.royaume || '', faction: p.faction, race: race_(p.race), cls: p.classe, spec: p.spe };
}

// ───────────────────────── Règles métier ─────────────────────────

function auth_(jeton) {
  if (!jeton) return null;
  const s = rows_('Sessions').find((x) => x.jeton === jeton);
  if (!s) return null;
  return rows_('Comptes').find((c) => c.id === s.compte_id) || null;
}

function exigeCompte_(req) {
  const moi = auth_(req.jeton);
  if (!moi) fail_('Ta session a expiré, reconnecte-toi.');
  return moi;
}

// Un organisateur gère ses propres événements ; un administrateur les gère tous.
function peutGerer_(moi, ev) {
  return !!moi && (ROLES_STAFF.includes(moi.role) || (moi.role === 'organisateur' && ev.cree_par === moi.id));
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
  const ligne = {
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
  };
  if (existante) update_('Inscriptions', existante._row, ligne);
  else insert_('Inscriptions', ligne);
  return ligne;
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
  return { event: event, catalogue: catalogue_().map(categoriePublique_) };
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
  const persos = rows_('Personnages');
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
