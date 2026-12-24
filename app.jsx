// app.jsx — main application: navigation, state, persistence, Tweaks
const { useState: uS, useEffect: uE, useMemo: uM, useRef: uR } = React;

const THEMES = {
  Nocturne: { "--bg": "#101117", "--bg2": "#14161D", "--surface": "#1B1D26", "--surface2": "#232634", "--text": "#ECEDF2", "--muted": "#9395A3", "--border": "rgba(255,255,255,0.09)", "--border2": "rgba(255,255,255,0.14)", "--shadow": "0 18px 48px rgba(0,0,0,0.45)" },
  Cendres: { "--bg": "#16110D", "--bg2": "#1B1510", "--surface": "#221A13", "--surface2": "#2C2218", "--text": "#F1E8DD", "--muted": "#A8998A", "--border": "rgba(255,235,210,0.10)", "--border2": "rgba(255,235,210,0.16)", "--shadow": "0 18px 48px rgba(0,0,0,0.5)" },
  Clair: { "--bg": "#F2F3F7", "--bg2": "#E9EBF1", "--surface": "#FFFFFF", "--surface2": "#F4F5F9", "--text": "#1B1D26", "--muted": "#5D6070", "--border": "rgba(20,25,45,0.12)", "--border2": "rgba(20,25,45,0.2)", "--shadow": "0 14px 36px rgba(20,25,45,0.14)" },
  Parchemin: { "--bg": "#E7DFCE", "--bg2": "#EFE8D9", "--surface": "#F7F1E3", "--surface2": "#FBF6EC", "--text": "#2C271E", "--muted": "#7C715C", "--border": "rgba(60,45,20,0.14)", "--border2": "rgba(60,45,20,0.22)", "--shadow": "0 18px 44px rgba(80,60,30,0.18)" }
};
const ACCENTS = { Or: "#C9A227", Arcane: "#A371F7", Émeraude: "#2FB59B", Azur: "#5B8DEF" };
const DISPLAY_FONTS = { "Cinzel (épique)": "'Cinzel', serif", "Marcellus (raffiné)": "'Marcellus', serif", "Sans (épuré)": "'Hanken Grotesk', sans-serif" };

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "theme": "Nocturne",
  "accent": "#C9A227",
  "displayFont": "'Cinzel', serif",
  "radius": 14,
  "decor": true
} /*EDITMODE-END*/;

const LS_TOKEN = "wow_session_v1";
const LS_PREFS = "wow_prefs_v1";
const PREFS_DEFAUT = { theme: "sombre", taille: "normale", daltonien: "aucun", contraste: false, animations: true };
const ZOOMS = { petite: 0.9, normale: 1, grande: 1.12, "tres-grande": 1.25 };
function loadPrefs() {try {return { ...PREFS_DEFAUT, ...JSON.parse(localStorage.getItem(LS_PREFS) || "{}") };} catch (e) {return { ...PREFS_DEFAUT };}}
function storePrefs(p) {try {localStorage.setItem(LS_PREFS, JSON.stringify(p));} catch (e) {}}
// Thème système : suit le réglage clair/sombre de l'appareil
function useSystemDark() {
  const q = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  const [dark, setDark] = React.useState(q ? q.matches : true);
  React.useEffect(() => {
    if (!q) return;
    const f = (e) => setDark(e.matches);
    q.addEventListener ? q.addEventListener("change", f) : q.addListener(f);
    return () => {q.removeEventListener ? q.removeEventListener("change", f) : q.removeListener(f);};
  }, []);
  return dark;
}
// Variables CSS et classes à appliquer selon les préférences d'accessibilité
function prefsStyle(prefs, baseTheme, systemDark, t) {
  const clair = prefs.theme === "clair" || prefs.theme === "systeme" && !systemDark;
  const vars = clair ? THEMES.Clair : THEMES[baseTheme] || THEMES.Nocturne;
  const pal = window.applyPalette ? window.applyPalette(prefs.daltonien, clair) : {};
  const style = { ...vars, "--gold": clair ? window.encre(t.accent === "#C9A227" ? "#9A7A10" : t.accent) : t.accent, "--radius": t.radius + "px", "--font-display": t.displayFont, ...pal };
  if (prefs.contraste) Object.assign(style, clair ?
  { "--muted": "#33364A", "--border": "rgba(0,0,0,0.35)", "--border2": "rgba(0,0,0,0.5)", "--text": "#000" } :
  { "--muted": "#D3D5E0", "--border": "rgba(255,255,255,0.3)", "--border2": "rgba(255,255,255,0.45)", "--text": "#fff" });
  style.zoom = ZOOMS[prefs.taille] || 1;
  const cls = (clair ? " light" : "") + (prefs.contraste ? " contrast" : "") + (prefs.animations === false ? " no-motion" : "");
  return { style, cls, clair };
}
window.prefsStyle = prefsStyle;
window.loadPrefs = loadPrefs;
const ALLOWED_VIEWS = { membre: ["member", "organizer", "account", "article"], moderateur: ["member", "organizer", "stats", "admin", "account", "article"], admin: ["member", "organizer", "stats", "admin", "account", "article"] };

// Simulation de rôle (administrateur) : gardée pour l'onglet en cours
const LS_SIMU = "wow_simulation";
function getSimu() {try {return sessionStorage.getItem(LS_SIMU) || "";} catch (e) {return "";}}
function setSimuStore(r) {try {r ? sessionStorage.setItem(LS_SIMU, r) : sessionStorage.removeItem(LS_SIMU);} catch (e) {}}
const SIMU_LABELS = { membre: "Membre", moderateur: "Modérateur" };
// Affichage de « S'inscrire à un événement » : liste (par défaut) ou calendrier, gardé pour l'onglet
const LS_MODE = "wow_member_mode";
function getMode() {try {return sessionStorage.getItem(LS_MODE) === "calendrier" ? "calendrier" : "liste";} catch (e) {return "liste";}}

function getToken() {try {return localStorage.getItem(LS_TOKEN) || "";} catch (e) {return "";}}
function setToken(t) {try {t ? localStorage.setItem(LS_TOKEN, t) : localStorage.removeItem(LS_TOKEN);} catch (e) {}}

// Identifiant de session (onglet) : sert au compteur de visites et au journal
function getSid() {
  try {
    let s = sessionStorage.getItem("wow_sid");
    if (!s) {s = Math.random().toString(36).slice(2) + Date.now().toString(36);sessionStorage.setItem("wow_sid", s);}
    return s;
  } catch (e) {return "";}
}
function trackView(page) {
  const mobile = window.matchMedia && window.matchMedia("(max-width: 760px), (pointer: coarse)").matches;
  api("visite", { page, appareil: mobile ? "mobile" : "ordinateur" }).catch(() => {});
}
window.trackView = trackView;

async function api(action, payload = {}) {
  if (!window.API_URL || window.API_URL.indexOf("http") !== 0) throw new Error("Le site n'est pas encore relié à la base de données (config.js).");
  let res;
  try {
    res = await fetch(window.API_URL, { method: "POST", body: JSON.stringify({ action, jeton: getToken(), sid: getSid(), ...(getSimu() ? { simuler: getSimu() } : {}), ...payload }) });
  } catch (e) {
    throw new Error("Impossible de joindre le serveur. Vérifie ta connexion et réessaie.");
  }
  let data;
  try {data = await res.json();} catch (e) {throw new Error("Réponse inattendue du serveur.");}
  if (!data.ok) throw new Error(data.erreur || "Erreur inconnue.");
  return data;
}

function App() {
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const [events, setEvents] = uS([]);
  const [me, setMe] = uS(null);
  const [comptes, setComptes] = uS([]);
  const [codeInvitation, setCodeInvitation] = uS("");
  const [site, setSite] = uS({ nom: "Communauté Insanity", sousTitre: "Planning des événements de la communauté" });
  const [loaded, setLoaded] = uS(false);
  const [loadErr, setLoadErr] = uS("");
  const [busy, setBusy] = uS(false);
  const [showAccount, setShowAccount] = uS(false);
  const [showLogin, setShowLogin] = uS(false);
  const [weakPwd, setWeakPwd] = uS(false);
  const [accountPwd, setAccountPwd] = uS(false);
  const [view, setView] = uS("member");
  const [selId, setSelId] = uS(null);
  // calendrier : échelle (semaine / mois / année) gardée pour l'onglet, et date de référence
  const [calScale, setCalScaleState] = uS(() => {try {return ["semaine", "mois", "annee"].includes(sessionStorage.getItem("wow_cal_scale")) ? sessionStorage.getItem("wow_cal_scale") : "mois";} catch (e) {return "mois";}});
  function setCalScale(v) {setCalScaleState(v);try {sessionStorage.setItem("wow_cal_scale", v);} catch (e) {}}
  const [calAnchor, setCalAnchor] = uS(() => window.todayISO());
  const [prefs, setPrefs] = uS(loadPrefs);
  const [globals, setGlobals] = uS([]);
  const [compteSupprime, setCompteSupprime] = uS(false);
  const [articleId, setArticleId] = uS(null);
  const [memberMode, setMemberModeState] = uS(getMode); // liste | calendrier | fiche
  function setMemberMode(m) {
    setMemberModeState(m);
    if (m !== "fiche") {try {sessionStorage.setItem(LS_MODE, m);} catch (e) {}}
  }
  const [showReport, setShowReport] = uS(false);
  const [signalements, setSignalements] = uS([]);
  const [accountKey, setAccountKey] = uS(0);

  function apply(data) {
    if (data.jeton) setToken(data.jeton);
    if (data.me && data.me.preferences) {setPrefs(data.me.preferences);storePrefs(data.me.preferences);}
    if (data.globals) setGlobals(data.globals);
    if (!data.me && getToken()) setToken("");
    setEvents(data.events || []);
    setMe(data.me || null);
    if (getSimu() && !(data.me && data.me.simulation)) setSimuStore("");
    setComptes(data.comptes || []);
    window.MEMBRES = data.membres || [];
    setSignalements(data.signalements || []);
    setCodeInvitation(data.codeInvitation || "");
    if (data.catalogue) window.applyCatalogue(data.catalogue);
    if (data.site && data.site.bareme) window.BAREME = { ...window.BAREME, ...data.site.bareme };
    if (data.site) {setSite(data.site);document.title = data.site.nom + " — Événements WoW";}
    if (data.me) window.markHasAccount();
    setLoaded(true);
    setLoadErr("");
  }

  async function refresh() {
    try {apply(await api("etat"));} catch (e) {
      if (getSimu()) {setSimuStore("");try {apply(await api("etat"));return;} catch (e2) {/* suite */}}
      setLoadErr(e.message);setLoaded(true);
    }
  }
  async function simulate(role) {
    setSimuStore(role || "");
    setView(role ? "member" : "admin");
    await refresh();
  }
  function openAccount(pwdFirst) {
    setAccountPwd(!!pwdFirst);setAccountKey((k) => k + 1);setView("account");
  }
  function openArticle(g) {setArticleId(g.id);setView("article");}

  // action d'écriture : verrouille l'interface, applique le nouvel état renvoyé
  async function act(action, payload) {
    setBusy(true);
    try {const data = await api(action, payload);apply(data);return data;} finally
    {setBusy(false);}
  }

  uE(() => {
    refresh();
    const id = setInterval(() => {if (!document.hidden) refresh();}, 60000);
    const onVis = () => {if (!document.hidden) refresh();};
    document.addEventListener("visibilitychange", onVis);
    return () => {clearInterval(id);document.removeEventListener("visibilitychange", onVis);};
  }, []);

  const allowed = ALLOWED_VIEWS[me ? me.role : "membre"] || ["member"];
  uE(() => {if (!allowed.includes(view)) setView("member");}, [me && me.role]);
  uE(() => {if (me) trackView(view);}, [view, !!me]);

  const upcoming = uM(() => [...events].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)), [events]);

  // sélection par défaut : le prochain événement à venir
  uE(() => {
    if (events.find((e) => e.id === selId)) return;
    const today = window.todayISO();
    const next = upcoming.find((e) => e.date >= today) || upcoming[upcoming.length - 1];
    setSelId(next ? next.id : null);
  }, [events]);

  const selected = events.find((e) => e.id === selId) || null;
  function openEvent(ev) {
    setSelId(ev.id);setCalAnchor(ev.date);setView("member");setMemberMode("fiche");
    try {window.scrollTo({ top: 0, behavior: "smooth" });} catch (e) {}
  }
  // lien direct vers un événement : …/#evenement=<id>
  uE(() => {
    function depuisAdresse() {
      const m = /^#evenement=([\w-]+)$/.exec(location.hash || "");
      if (!m || !me) return;
      const ev = events.find((e) => e.id === m[1]);
      if (!ev) return;
      openEvent(ev);
      try {history.replaceState(null, "", location.pathname + location.search);} catch (e) {}
    }
    depuisAdresse();
    window.addEventListener("hashchange", depuisAdresse);
    return () => window.removeEventListener("hashchange", depuisAdresse);
  }, [events, !!me]);

  // ---- actions ----
  async function auth(mode, nom, code, invite) {
    const data = await act(mode === "creer" ? "creerCompte" : "connexion", { nom, motDePasse: code, codeInvitation: invite });
    setShowLogin(false);
    setWeakPwd(!!data.motDePasseFaible);
  }
  async function logout() {
    try {await act("deconnexion");} catch (e) {}
    setToken("");setSimuStore("");setMe(null);setComptes([]);setShowAccount(false);setView("member");setWeakPwd(false);
  }
  const submitSignup = (ev, data) => act("inscrire", { evenementId: ev.id, ...data });
  const withdraw = (ev, inscriptionId) => act("desinscrire", { evenementId: ev.id, inscriptionId });
  const saveChar = (c) => act("sauverPerso", { perso: c });
  const deleteChar = (id) => act("supprimerPerso", { id });
  async function createEvent(payload) {
    const data = await act("creerEvenement", { evenement: payload });
    setSelId(data.evenementId);
    setCalAnchor(payload.date);
  }
  const updateEvent = (id, payload) => act("modifierEvenement", { id, evenement: payload });
  const deleteEvent = (id) => act("supprimerEvenement", { id });
  const setRole = (compteId, role) => act("changerRole", { compteId, role });
  const saveInviteCode = (code, generer) => act("changerCodeInvitation", { code, generer });
  const categoryActions = {
    save: (categorie) => act("sauverCategorie", { categorie }),
    remove: (id) => act("supprimerCategorie", { id }),
    move: (id, sens) => act("deplacerCategorie", { id, sens }),
  };
  const groupActions = {
    busy,
    move: (inscriptionId, groupe) => act("placerGroupe", { inscriptionId, groupe }).catch((e) => setLoadErr(e.message)),
    reset: (evenementId) => act("reinitialiserGroupes", { evenementId }).catch((e) => setLoadErr(e.message)),
    saveManual: (evenementId, v) => act("ajouterJoueurManuel", { evenementId, inscriptionId: v.id, statut: v.status, commentaire: v.comment,
      ilvl: v.ilvl === "" || v.ilvl == null ? "" : Number(v.ilvl),
      joueur: { name: v.name, realm: v.realm, faction: v.faction, cls: v.cls, spec: v.spec, role: v.role, level: v.level || "" } }),
    removeManual: (inscriptionId) => act("modifierInscription", { inscriptionId, retirer: true }),
    point: (evenementId, payload) => act("pointer", { evenementId, ...payload }),
    genLink: (evenementId, desactiver) => act("genererLien", { evenementId, desactiver: !!desactiver }),
    status: (inscriptionId, statut) => act("modifierInscription", { inscriptionId, statut }).catch((e) => setLoadErr(e.message)),
    reserver: (evenementId, d) => act("reserverPlace", Object.assign({ evenementId }, d)),
    liberer: (evenementId, reservationId, inscriptionId) => act("libererPlace", { evenementId, reservationId, inscriptionId: inscriptionId || "" }).catch((e) => setLoadErr(e.message)),
    orgas: (evenementId, organisateur, coOrgas) => act("definirOrganisateurs", { evenementId, organisateur, coOrgas }),
    leader: (s, groupe) => act("definirLeader", { inscriptionId: s.id, leader: !s.leader, autres: groupe.filter((m) => m.id !== s.id).map((m) => m.id) }).catch((e) => setLoadErr(e.message)),
  };
  const resetCode = (compteId) => act("reinitialiserMotDePasse", { compteId });
  const deleteAccount = (compteId) => act("supprimerCompte", { compteId });
  const editSignup = (inscriptionId, payload) => act("modifierInscription", { inscriptionId, ...payload });
  const saveSettings = (nom, sousTitre) => act("sauverParametres", { nom, sousTitre });
  const saveBareme = (bareme) => act("sauverBareme", { bareme });
  async function changeCode(ancien, nouveau) {await act("changerMotDePasse", { ancien, nouveau });setWeakPwd(false);}
  async function deleteSelf(motDePasse) {
    await api("supprimerMonCompte", { motDePasse });
    setToken("");setMe(null);setComptes([]);setEvents([]);setShowAccount(false);setView("member");setCompteSupprime(true);
  }
  async function savePrefs(p) {
    setPrefs(p);storePrefs(p);
    try {await act("sauverPreferences", { preferences: p });} catch (e) {/* gardé sur cet appareil */}
  }

  const systemDark = useSystemDark();
  const P = prefsStyle(prefs, t.theme, systemDark, t);
  const rootStyle = P.style;
  const mySignup = selected ? selected.signups.find((s) => s.mine) || null : null;

  return (
    <div className={"app" + (t.decor ? " decor" : "") + P.cls} style={rootStyle} data-theme={t.theme}>
      <header className="topbar">
        <div className="brand">
          <span className="brand-sigil" style={{ borderColor: t.accent }}>⚔</span>
          <div className="brand-text">
            <div className="brand-name" style={{ fontFamily: "\"Hanken Grotesk\"" }}>{site.nom}</div>
            {site.sousTitre && <div className="brand-sub">{site.sousTitre}</div>}
          </div>
        </div>
        {me && globals.filter((g) => !g.expired).length > 0 && <window.GlobalBanner items={globals.filter((g) => !g.expired)} onOpen={openArticle} />}
        {me && allowed.filter((v) => v !== "account" && v !== "article").length > 1 ?
        <nav className="viewnav">
            <button className={"vnav-btn" + (view === "member" ? " on" : "")} onClick={() => {setView("member");if (memberMode === "fiche") setMemberMode(getMode());}}>S'inscrire à un événement</button>
            {allowed.includes("organizer") && <button className={"vnav-btn" + (view === "organizer" ? " on" : "")} onClick={() => setView("organizer")}>Organiser un événement</button>}
            {allowed.includes("stats") && <button className={"vnav-btn" + (view === "stats" ? " on" : "")} onClick={() => setView("stats")}>Statistiques</button>}
            {allowed.includes("admin") && <button className={"vnav-btn" + (view === "admin" ? " on" : "")} onClick={() => setView("admin")}>Administration{me && me.role === "admin" && signalements.filter((x) => x.statut !== "resolu").length > 0 && <span className="count-badge" title="Problèmes signalés à traiter">{signalements.filter((x) => x.statut !== "resolu").length}</span>}</button>}
          </nav> :
        <div style={{ marginLeft: "auto" }}></div>}
        {me && <button type="button" className="report-btn" onClick={() => setShowReport(true)} title="Signaler un problème à l'administrateur" aria-label="Soumettre un problème">
            <span className="report-ico" aria-hidden="true">!</span><span className="report-label">Soumettre un problème</span>
          </button>}
        {!me ? null : me ?
        <button className={"acc-chip" + (view === "account" ? " on" : "")} onClick={() => openAccount(false)} title="Mon compte et mes personnages" aria-current={view === "account" ? "page" : undefined}>
            <span className="acc-avatar">{me.nom.slice(0, 1).toUpperCase()}</span>
            <span className="acc-chip-text"><span className="acc-chip-name">{me.nom}</span><span className="acc-chip-sub">{me.characters.length} perso{me.characters.length > 1 ? "s" : ""}</span></span>
          </button> :
        <button className="reset-btn login-btn" onClick={() => setShowLogin(true)}>Créer un compte / Se connecter</button>}
      </header>

      {weakPwd && me &&
      <div className="banner-warn">
          Ton mot de passe ne respecte plus les règles de sécurité (8 caractères, lettres et chiffres). Choisis-en un nouveau.
          <button className="oi-btn" onClick={() => openAccount(true)}>Changer maintenant</button>
        </div>
      }
      {me && me.simulation &&
      <div className="banner-simu" role="status">
          <span><strong>Mode simulation</strong> — tu vois le site comme un compte <strong>{SIMU_LABELS[me.simulation] || me.simulation}</strong>. Les modifications sont désactivées.</span>
          <span className="simu-actions">
            <label className="simu-pick">Changer :
              <select className="inp" value={me.simulation} onChange={(e) => simulate(e.target.value)}>
                {Object.entries(SIMU_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </label>
            <button className="oi-btn" onClick={() => simulate("")}>Quitter la simulation</button>
          </span>
        </div>
      }
      {loadErr && <div className="banner-err">{loadErr} <button className="oi-btn" onClick={refresh}>Réessayer</button></div>}
      {!loaded ? <div className="loading">Chargement…</div> :

      !me ?
      <main className="gate">
          <div className="gate-card">
            <h1 className="gate-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>Accès réservé aux membres</h1>
            {compteSupprime && <div className="form-ok" style={{ marginBottom: 12 }}>Ton compte et toutes tes données ont été définitivement supprimés.</div>}
            <p className="gate-text">Connecte-toi ou crée ton compte pour voir le planning des événements et t'inscrire.</p>
            <window.AuthBox onAuth={auth} busy={busy} />
          </div>
        </main> :

      view === "account" ?
      <main className="organizer-main account-main">
          <window.AccountModal key={accountKey} page me={me} busy={busy} onClose={() => setView("member")}
        onSaveChar={saveChar} onDeleteChar={deleteChar} onLogout={logout} onChangeCode={changeCode} startPwd={accountPwd}
        onDeleteSelf={me.simulation ? null : deleteSelf} prefs={prefs} onSavePrefs={savePrefs} />
        </main> :

      view === "article" ?
      <main className="organizer-main article-main">
          <window.ArticleView article={globals.find((g) => g.id === articleId)} onBack={() => setView("member")} />
        </main> :

      view === "organizer" && allowed.includes("organizer") ?
      <main className="organizer-main">
          <window.OrganizerPanel events={events} busy={busy} onCreate={createEvent} onUpdate={updateEvent} onDelete={deleteEvent} onOpen={openEvent} onCancel={(id, annule) => act("annulerEvenement", { evenementId: id, annule })} />
        </main> :

      view === "stats" && allowed.includes("stats") ?
      <main className="organizer-main">
          <window.StaffStats api={api} events={events} comptes={comptes} />
        </main> :

      view === "admin" && allowed.includes("admin") ?
      <main className="organizer-main">
          <window.AdminPanel me={me} events={events} comptes={comptes} site={site} busy={busy} onSetRole={setRole}
          onResetCode={resetCode} onDeleteAccount={deleteAccount} globals={globals}
          onSaveGlobal={(g) => act("sauverGlobal", { global: g })} onDeleteGlobal={(id) => act("supprimerGlobal", { id })} onEditSignup={editSignup} onSaveSettings={saveSettings} onSaveBareme={saveBareme}
          codeInvitation={codeInvitation} onSaveInviteCode={saveInviteCode} categoryActions={categoryActions}
          onOpenAccount={() => openAccount(false)} onSimulate={simulate} onOpenEvent={(id) => {const e = events.find((x) => x.id === id);if (e) openEvent(e);}}
          signalements={signalements} onTreatReport={(p) => act("traiterSignalement", p)} />
        </main> :

      memberMode === "liste" ?
      <main className="organizer-main listing-main">
          <window.EventListing events={events} mode="liste" onMode={setMemberMode} onOpen={openEvent} />
        </main> :

      memberMode === "fiche" ?
      <main className="organizer-main fiche-main">
          <div className="fiche-bar">
            <button type="button" className="oi-btn" onClick={() => setMemberMode(getMode())}>{getMode() === "calendrier" ? "← Retour au calendrier" : "← Tous les événements"}</button>
            <window.ModeSwitch mode={getMode()} onMode={(m) => setMemberMode(m)} />
          </div>
          {selected ? <EventDetail event={selected} me={me} busy={busy} onAuth={auth} groupActions={groupActions}
        onSubmit={(data) => submitSignup(selected, data)} onWithdraw={(id) => withdraw(selected, id)} loadActivity={(id) => api("activiteEvenement", { evenementId: id })} loadJournal={(id) => api("journalEvenement", { evenementId: id })} /> :
        <div className="empty-detail">Cet événement n'existe plus.</div>}
        </main> :

      <main className="organizer-main calendar-main">
          <window.CalendarView events={events} scale={calScale} onScale={setCalScale} anchor={calAnchor} onAnchor={setCalAnchor}
        onOpen={openEvent} mode="calendrier" onMode={setMemberMode} />
        </main>
      }

      {showLogin && !me &&
      <window.Modal title="Créer un compte / Se connecter" onClose={() => setShowLogin(false)}>
          <window.AuthBox onAuth={auth} busy={busy} />
        </window.Modal>
      }

      {showReport && me &&
      <window.ReportDialog onClose={() => setShowReport(false)} onSend={(p) => act("signalerProbleme", p)}
      contexte={({ member: "S'inscrire à un événement", organizer: "Organiser un événement", stats: "Statistiques", admin: "Administration", account: "Mon compte", article: "Article" }[view] || view) + (view === "member" && selected ? " — " + selected.title + " (" + selected.date + ")" : "")} />
      }

      <TweaksPanel>
        <TweakSection label="Direction visuelle" />
        <TweakSelect label="Thème" value={t.theme} options={Object.keys(THEMES)} onChange={(v) => setTweak("theme", v)} />
        <TweakColor label="Accent" value={t.accent} options={Object.values(ACCENTS)} onChange={(v) => setTweak("accent", v)} />
        <TweakSelect label="Police de titre" value={t.displayFont} options={Object.entries(DISPLAY_FONTS).map(([k, v]) => ({ label: k, value: v }))} onChange={(v) => setTweak("displayFont", v)} />
        <TweakSection label="Mise en forme" />
        <TweakSlider label="Arrondis" value={t.radius} min={2} max={22} unit="px" onChange={(v) => setTweak("radius", v)} />
        <TweakToggle label="Décor fantasy" value={t.decor} onChange={(v) => setTweak("decor", v)} />
      </TweaksPanel>
    </div>);

}

function EventDetail({ event, me, busy, onAuth, onSubmit, onWithdraw, groupActions, signupPanel, loadActivity, loadJournal }) {
  if (event.hidden) return <div className="detail"><window.EndedNotice event={event} /></div>;
  const t = window.EVENT_TYPES[event.type] || window.EVENT_TYPES.social;
  const { total, bench } = window.rosterCounts(event);
  return (
    <div className="detail">
      <div className="detail-head" style={{ borderColor: t.color + "40" }}>
        <div className="dh-top">
          <window.TypeTag type={event.type} />
          <span className="dh-date">{window.fmtLong(event.date, window.multiJours(event))} · {window.fmtHours(event)}</span>
          {(event.organizer || event.canOrga) && <span className="dh-org">
            {event.organizer ? <>organisé par <strong>{event.organizer}</strong></> : "sans organisateur"}
            {(event.coOrganizers || []).length > 0 && <> avec <strong>{event.coOrganizers.join(", ")}</strong></>}
            {event.canOrga && groupActions && <window.OrgaButton event={event} me={me} actions={groupActions} />}
          </span>}
        </div>
        <h1 className="dh-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>{event.title}{event.cancelled && <span className="cancel-badge big">Annulé</span>}</h1>
        <div className="dh-meta">
          {event.zone && event.zone !== event.title && !event.title.startsWith(event.zone) && <span className="dh-badge">{event.zone}</span>}
          {event.difficulty && !event.title.includes(event.difficulty) && <span className="dh-badge">{event.difficulty}</span>}
          {event.faction && <span className="dh-badge" style={{ color: event.faction === "Horde" ? "#D8434A" : "#4A8FE7" }}>{event.faction} uniquement</span>}
          {event.ilvl > 0 && <span className="dh-badge">iLvl requis {event.ilvl}</span>}
          <span className="dh-badge">{total}{event.cap ? ` / ${event.cap}` : ""} inscrits</span>
          {bench > 0 && <span className="dh-badge">{bench} remplaçant{bench > 1 ? "s" : ""}</span>}
        </div>
        {event.desc && <p className="dh-desc">{event.desc}</p>}
      </div>

      <div className="detail-body">
        <div className="detail-roster">
          <h2 className="panel-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>Roster</h2>
          <window.RosterView event={event} canManage={!!event.canEdit} groupActions={groupActions} />
          {event.canEdit && groupActions && <window.ManualPlayers event={event} actions={groupActions} />}
          <window.PointsFiche event={event} />
          {event.canEdit && groupActions && <window.PointagePanel event={event} actions={groupActions} />}
        </div>
        <div className="detail-signup">
          {event.cancelled ? <div className="org-empty cancel-note">Cet événement est annulé : les inscriptions sont fermées.</div> :
          event.ended ? <window.SignupForm event={event} me={me} closed /> :
          signupPanel || <window.SignupForm event={event} me={me} busy={busy} onAuth={onAuth} onSubmit={onSubmit} onWithdraw={onWithdraw} />}
        </div>
      </div>
      <div className="detail-foot">
        <window.ActivityFeed event={event} loadActivity={loadActivity} />
        {event.canEdit && loadJournal && <div className="journal-bar"><window.JournalButton event={event} loadJournal={loadJournal} /></div>}
      </div>
    </div>);

}

window.EventDetail = EventDetail;

// Un lien « ?inscription=… » ouvre la page d'inscription sans compte à la place du site.
function Root() {
  const lien = new URLSearchParams(location.search).get("inscription");
  if (!lien) return <App />;
  const d = TWEAK_DEFAULTS;
  const style = { ...(THEMES[d.theme] || THEMES.Nocturne), "--gold": d.accent, "--radius": d.radius + "px", "--font-display": d.displayFont };
  return <window.PublicSignup token={lien} api={api} style={style} className={d.decor ? "decor" : ""} />;
}
ReactDOM.createRoot(document.getElementById("root")).render(<Root />);
