// admin.jsx — onglet Administration : tableau de bord, comptes, inscriptions, paramètres

// Administration : 4 rubriques (menu de gauche), avec des onglets à l'intérieur.
// [clé, libellé, réservé à l'administrateur]
const ADMIN_RUBRIQUES = [
  { k: "atraiter", label: "À traiter", ico: "⚑", desc: "Signalements et relances", tabs: [["atraiter", "À traiter", false]] },
  { k: "membres", label: "Membres", ico: "☰", desc: "Comptes, inscriptions, code", tabs: [["comptes", "Comptes", false], ["inscriptions", "Inscriptions", false], ["code", "Code d'invitation", false]] },
  { k: "contenu", label: "Contenu", ico: "✎", desc: "Bannière et catégories", tabs: [["globaux", "Bannière d'accueil", false], ["categories", "Catégories", true]] },
  { k: "reglages", label: "Réglages", ico: "⚙", desc: "Nom du site, barème", tabs: [["reglages", "Réglages", true]] }];

function AdminPanel(props) {
  const isAdmin = props.me.role === "admin";
  const rubriques = ADMIN_RUBRIQUES.map((r) => ({ ...r, tabs: r.tabs.filter(([, , a]) => isAdmin || !a) })).filter((r) => r.tabs.length);
  const [tab, setTab] = React.useState("atraiter");
  const rub = rubriques.find((r) => r.tabs.some(([k]) => k === tab)) || rubriques[0];
  const ouverts = isAdmin ? (props.signalements || []).filter((x) => x.statut !== "resolu").length : 0;
  const goTo = (k) => setTab(k === "dashboard" || k === "signalements" ? "atraiter" : k);
  return (
    <div className="admin-page">
    <div className="stats-head admin-head">
      <h2 className="panel-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>Administration</h2>
      <span className="sb-note">{isAdmin ? "Réservé à l'administrateur" : "Réservé à l'administration et aux modérateurs"}</span>
      {isAdmin && props.onSimulate && <div className="sb-head-right"><SimulationRapide onSimulate={props.onSimulate} /></div>}
    </div>
    <div className="admin sb-layout">
      <nav className="sb-side admin-nav" aria-label="Rubriques de l'administration">
        {rubriques.map((r) =>
        <button key={r.k} type="button" className={"admin-rub" + (rub.k === r.k ? " on" : "")} aria-current={rub.k === r.k ? "page" : undefined} onClick={() => setTab(r.tabs[0][0])}>
            <span className="admin-rub-ico" aria-hidden="true">{r.ico}</span>
            <span className="admin-rub-text">
              <span className="admin-rub-label">{r.label}{r.k === "atraiter" && ouverts > 0 && <span className="count-badge" aria-label={ouverts + " signalement(s) non traité(s)"}>{ouverts}</span>}</span>
              <span className="admin-rub-desc">{r.desc}</span>
            </span>
          </button>
        )}
      </nav>
      <div className="sb-main admin-main">
        <div className="admin-top">
          <h2 className="panel-title admin-top-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>{rub.label}</h2>
          {rub.tabs.length > 1 &&
          <div className="admin-subtabs" role="tablist">
              {rub.tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={"admin-subtab" + (tab === k ? " on" : "")} onClick={() => setTab(k)}>{l}</button>)}
            </div>
          }
        </div>
        {tab === "atraiter" && <AdminATraiter {...props} isAdmin={isAdmin} goTo={goTo} />}
        {tab === "comptes" && <AdminComptes {...props} isAdmin={isAdmin} />}
        {tab === "inscriptions" && <AdminInscriptions {...props} />}
        {tab === "code" && <AdminCode {...props} />}
        {tab === "globaux" && <AdminGlobaux {...props} />}
        {tab === "categories" && isAdmin && <AdminCategories {...props} />}
        {tab === "reglages" && isAdmin && <div className="reglages-grid"><AdminParametres {...props} /><AdminBareme {...props} /><AdminSauvegarde /></div>}
      </div>
    </div>
    </div>);
}

// Simulation de rôle : un petit sélecteur dans l'en-tête de l'administration
function SimulationRapide({ onSimulate }) {
  const [err, setErr] = React.useState("");
  return (
    <div className="simu-rapide" title="Affiche le site comme le verrait ce rôle, en lecture seule">
      <span className="simu-rapide-label">Voir le site en tant que</span>
      {SIMULATIONS.map(([k, l]) => <button key={k} type="button" className="oi-btn" onClick={() => onSimulate(k).catch((ex) => setErr(ex.message))}>{l}</button>)}
      {err && <span className="form-err">{err}</span>}
    </div>);
}

// ---------- À traiter : chiffres clés, signalements, relances ----------
function AdminATraiter(props) {
  const { events, comptes, goTo, isAdmin, onOpenEvent } = props;
  const today = window.todayISO();
  const dans7 = window.isoDate(new Date(Date.now() + 7 * 864e5));
  const jamais = comptes.filter((c) => c.inscriptions === 0);
  const peuRemplis = events.filter((e) => !e.ended && !e.cancelled && e.date >= today && e.date <= dans7).map((e) => ({ e, ...window.rosterCounts(e) }))
  .filter((x) => x.total === 0 || x.e.cap > 0 && x.total < x.e.cap / 2).sort((a, b) => (a.e.date + a.e.time).localeCompare(b.e.date + b.e.time));
  return (
    <div className="atraiter">
      <AdminDashboard {...props} />
      {isAdmin && <AdminSignalements {...props} />}
      <div className="atraiter-cols">
        <div className="dash-card">
          <h3 className="dash-title">Événements peu remplis <span className="gt-hint">dans les 7 prochains jours</span></h3>
          {peuRemplis.length === 0 ? <div className="org-empty">Rien à signaler.</div> :
          peuRemplis.map(({ e, total }) =>
          <div key={e.id} className="relance-row">
                <window.TypeTag type={e.type} small />
                <span className="relance-main"><strong>{e.title}</strong><span className="oi-date">{window.fmtShort(e.date)} · {e.time}</span></span>
                <span className="relance-n">{total}{e.cap ? " / " + e.cap : ""} inscrit{total > 1 ? "s" : ""}</span>
                {onOpenEvent && <button type="button" className="oi-btn" onClick={() => onOpenEvent(e.id)}>Ouvrir</button>}
              </div>
          )}
        </div>
        <div className="dash-card">
          <h3 className="dash-title">Comptes jamais inscrits <span className="gt-hint">{jamais.length}</span></h3>
          {jamais.length === 0 ? <div className="org-empty">Tout le monde s'est déjà inscrit au moins une fois.</div> :
          <div className="relance-chips">{jamais.slice(0, 40).map((c) => <span key={c.id} className="dh-badge">{c.nom}</span>)}</div>}
          {jamais.length > 0 && <button type="button" className="oi-btn" style={{ marginTop: 10 }} onClick={() => goTo("comptes")}>Voir les comptes →</button>}
        </div>
      </div>
    </div>);
}

function fmtDateFr(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
}

// ---------- Tableau de bord ----------
function AdminDashboard({ events, comptes, goTo, onOpenEvent }) {
  const today = window.todayISO();
  const upcoming = events.filter((e) => e.date >= today).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const past = events.filter((e) => e.date < today);
  const persos = comptes.reduce((n, c) => n + c.persos.length, 0);
  const staff = comptes.filter((c) => c.role !== "membre").length;
  const upcomingSignups = upcoming.reduce((n, e) => n + e.signups.filter((s) => s.status !== "absent").length, 0);
  const pastSignups = past.flatMap((e) => e.signups);
  const presence = pastSignups.length ? Math.round(pastSignups.filter((s) => s.status === "confirmed").length / pastSignups.length * 100) : null;
  const inactive = comptes.filter((c) => c.inscriptions === 0).length;


  return (
    <div className="dash">
      <div className="stat-grid dash-tiles">
        <StatTile label="Comptes" value={comptes.length} sub={staff + " modérateur" + (staff > 1 ? "s" : "") + " ou admin"} onClick={() => goTo("comptes")} />
        <StatTile label="Personnages" value={persos} sub={comptes.length ? (persos / comptes.length).toFixed(1).replace(".", ",") + " par compte" : "—"} />
        <StatTile label="Événements à venir" value={upcoming.length} sub={past.length + " passé" + (past.length > 1 ? "s" : "")} />
        <StatTile label="Inscriptions à venir" value={upcomingSignups} sub="hors absents" onClick={() => goTo("inscriptions")} />
        <StatTile label="Taux de présence" value={presence == null ? "—" : presence + " %"} sub="« Présent » sur les événements passés" />
        <StatTile label="Comptes jamais inscrits" value={inactive} sub="à relancer ?" onClick={() => goTo("comptes")} />
      </div>

    </div>);

}

function StatTile({ label, value, sub, onClick }) {
  return (
    <button className={"stat-tile" + (onClick ? " link" : "")} onClick={onClick} disabled={!onClick} type="button">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {sub && <span className="stat-sub">{sub}</span>}
    </button>);

}

// ---------- Comptes ----------
function AdminComptes({ me, comptes, busy, onSetRole, onResetCode, onDeleteAccount, isAdmin }) {
  const [err, setErr] = React.useState("");
  const [filtre, setFiltre] = React.useState("");
  const [open, setOpen] = React.useState(null);
  const [reset, setReset] = React.useState(null); // {nom, mdp}
  const [aSupprimer, setASupprimer] = React.useState(null); // compte en attente de confirmation

  const liste = comptes.
  filter((c) => !filtre || (c.nom + " " + c.persos.map((p) => p.name).join(" ")).toLowerCase().includes(filtre.toLowerCase())).
  sort((a, b) => a.nom.localeCompare(b.nom));

  async function doReset(c) {
    if (!confirm("Générer un mot de passe temporaire pour « " + c.nom + " » ? Son mot de passe actuel ne fonctionnera plus et il sera déconnecté partout.")) return;
    setErr("");
    try {const d = await onResetCode(c.id);setReset({ nom: c.nom, mdp: d.motDePasseTemporaire });} catch (ex) {setErr(ex.message);}
  }
  function doDelete(c) {setErr("");setASupprimer(c);}

  return (
    <div>
      {aSupprimer &&
      <window.ConfirmDialog title={"Supprimer le compte « " + aSupprimer.nom + " » ?"} confirmLabel="Oui, supprimer définitivement" busy={busy}
      onCancel={() => setASupprimer(null)}
      onConfirm={async () => {await onDeleteAccount(aSupprimer.id);setASupprimer(null);}}>
          <p><strong>Cette suppression est définitive et irréversible.</strong></p>
          <p>Ses {aSupprimer.persos.length} personnage(s), ses {aSupprimer.inscriptions} inscription(s) et tout son historique seront effacés de la base de données (RGPD). Les places qu'il occupait seront libérées.</p>
        </window.ConfirmDialog>
      }
      <div className="org-list-head">
        <h2 className="panel-title" style={{ margin: 0, fontFamily: "\"Hanken Grotesk\"" }}>Comptes et droits d'accès</h2>
        <span className="org-count">{comptes.length}</span>
        <input className="inp admin-filter" value={filtre} onChange={(e) => setFiltre(e.target.value)} placeholder="Rechercher un compte ou un personnage" />
      </div>
      <details className="roles-details">
        <summary>Ce que peut faire chaque type de compte</summary>
        <window.RolesTable />
      </details>
      {!isAdmin && <p className="admin-help">En tant que modérateur, tu peux réinitialiser le mot de passe des membres. Les rôles et la suppression des comptes sont réservés à l'administrateur.</p>}
      {reset &&
      <div className="reset-box">
          <div>Mot de passe temporaire pour <strong>{reset.nom}</strong> : <code className="reset-code">{reset.mdp}</code></div>
          <div className="reset-hint">Transmets-le-lui en message privé. Il devra le remplacer dans « Mon compte → Changer mon mot de passe » (le site le lui proposera à la connexion).</div>
          <button className="oi-btn" onClick={() => setReset(null)}>OK</button>
        </div>
      }
      {err && <div className="form-err">{err}</div>}
      <div className="admin-table">
        <div className="at-row at-head ac-row"><span>Compte</span><span>Personnages</span><span>Inscr.</span><span>Créé le</span><span>Accès</span><span></span></div>
        {liste.map((c) => {
          const self = c.id === me.id;
          return (
            <React.Fragment key={c.id}>
              <div className={"at-row ac-row" + (open === c.id ? " open" : "")}>
                <span className="at-name">
                  <button className="ac-toggle" onClick={() => setOpen(open === c.id ? null : c.id)} aria-label="Détails">{open === c.id ? "▾" : "▸"}</button>
                  {c.nom}{self && <span className="at-you"> (toi)</span>}
                </span>
                <span className="at-chars">
                  {c.persos.length ? c.persos.map((p, i) =>
                  <span key={p.id} style={{ color: window.CLASSES[p.cls] ? window.CLASSES[p.cls].color : undefined }}>{p.name}{i < c.persos.length - 1 ? ", " : ""}</span>
                  ) : "—"}
                </span>
                <span className="at-num">{c.inscriptions}</span>
                <span className="at-date">{fmtDateFr(c.creeLe)}</span>
                <span>
                  {isAdmin ?
                  <select className="inp at-select" value={c.role} disabled={busy || self}
                  onChange={(e) => {setErr("");onSetRole(c.id, e.target.value).catch((ex) => setErr(ex.message));}}>
                    {Object.entries(window.ROLE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select> : <span className="at-role">{window.ROLE_LABELS[c.role] || c.role}</span>}
                </span>
                <span className="ac-actions">
                  {!self && (isAdmin || !["moderateur", "admin"].includes(c.role)) && <button className="oi-btn" disabled={busy} onClick={() => doReset(c)} title="Réinitialiser le mot de passe">Mot de passe</button>}
                  {!self && isAdmin && <button className="oi-btn danger" disabled={busy} onClick={() => doDelete(c)}>Suppr.</button>}
                </span>
              </div>
              {open === c.id &&
              <div className="ac-detail">
                  {c.persos.length === 0 && <span className="at-chars">Aucun personnage.</span>}
                  {c.persos.map((p) =>
                <div key={p.id} className="ac-char">
                      <window.ClassDot cls={p.cls} />
                      <strong style={{ color: window.CLASSES[p.cls] ? window.CLASSES[p.cls].color : undefined }}>{p.name}</strong>
                      <span className="at-chars">{p.realm || "royaume ?"} · {p.race} · {p.cls} · {p.spec} · {p.faction}</span>
                    </div>
                )}
                </div>
              }
            </React.Fragment>);

        })}
      </div>
    </div>);

}

// ---------- Inscriptions ----------
function AdminInscriptions({ events, busy, onEditSignup }) {
  const today = window.todayISO();
  const sorted = [...events].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const def = (sorted.find((e) => e.date >= today) || sorted[sorted.length - 1] || {}).id || "";
  const [evId, setEvId] = React.useState(def);
  const [err, setErr] = React.useState("");
  const ev = events.find((e) => e.id === evId) || events.find((e) => e.id === def);

  if (!ev) return <div className="org-empty">Aucun événement pour le moment.</div>;
  const order = { tank: 0, heal: 1, dps: 2 };
  const stOrder = { confirmed: 0, tentative: 1, absent: 2 };
  const signups = [...ev.signups].sort((a, b) => stOrder[a.status] - stOrder[b.status] || order[a.role] - order[b.role] || a.pseudo.localeCompare(b.pseudo));
  const { by, total } = window.rosterCounts(ev);

  function act(s, payload) {
    setErr("");
    onEditSignup(s.id, payload).catch((ex) => setErr(ex.message));
  }

  return (
    <div>
      <div className="org-list-head">
        <h2 className="panel-title" style={{ margin: 0, fontFamily: "\"Hanken Grotesk\"" }}>Inscriptions</h2>
        <select className="inp admin-filter" value={ev.id} onChange={(e) => setEvId(e.target.value)}>
          {sorted.map((e) => <option key={e.id} value={e.id}>{window.fmtShort(e.date)} · {e.time} — {e.title}{e.date < today ? " (passé)" : ""}</option>)}
        </select>
      </div>
      <div className="ins-summary">
        <window.TypeTag type={ev.type} />
        <span>{window.fmtLong(ev.date, window.multiJours(ev))} · {window.fmtHours(ev)}</span>
        <window.RoleChip role="tank" count={by.tank} />
        <window.RoleChip role="heal" count={by.heal} />
        <window.RoleChip role="dps" count={by.dps} />
        <span className="ins-total">{total}{ev.cap ? " / " + ev.cap : ""} inscrits</span>
      </div>
      {err && <div className="form-err">{err}</div>}
      {signups.length === 0 ?
      <div className="org-empty">Personne n'est inscrit à cet événement.</div> :
      <div className="admin-table">
          <div className="at-row at-head in-row"><span>Personnage</span><span>Compte</span><span>Spé / rôle</span><span>Commentaire</span><span>Statut</span><span></span></div>
          {signups.map((s) => {
          const c = window.CLASSES[s.cls];
          const r = window.ROLES[s.role];
          return (
            <div key={s.id} className="at-row in-row">
                <span className="at-name"><window.ClassDot cls={s.cls} /> <span style={{ color: c ? c.color : undefined }}>{s.pseudo}</span></span>
                <span className="at-chars">{s.compte || "—"}</span>
                <span className="at-chars">{s.spec} {r && <span style={{ color: r.color }}>{r.glyph}</span>}{s.bench && " · remplaçant"}</span>
                <span className="at-chars">{s.comment || "—"}</span>
                <span>
                  <select className="inp at-select" value={s.status} disabled={busy} onChange={(e) => act(s, { statut: e.target.value })}>
                    {Object.entries(window.STATUSES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </span>
                <span className="ac-actions">
                  <button className="oi-btn danger" disabled={busy} onClick={() => {if (confirm("Retirer " + s.pseudo + " de « " + ev.title + " » ?")) act(s, { retirer: true });}}>Retirer</button>
                </span>
              </div>);

        })}
        </div>
      }
    </div>);

}

// ---------- Code d'invitation (administrateur et modérateurs) ----------
function AdminCode({ codeInvitation, busy, onSaveInviteCode }) {
  const [code, setCode] = React.useState("");
  const [msg, setMsg] = React.useState("");
  const [err, setErr] = React.useState("");
  const [copied, setCopied] = React.useState(false);
  async function run(c, generer) {
    setErr("");setMsg("");
    try {await onSaveInviteCode(c, generer);setCode("");setMsg("Nouveau code enregistré. Pense à le mettre à jour sur le Discord.");} catch (ex) {setErr(ex.message);}
  }
  return (
    <div className="settings">
      <h2 className="panel-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>Code d'invitation</h2>
      <p className="admin-help">Ce code est demandé à la création d'un compte. Partage-le uniquement sur le Discord de la communauté (salon privé ou message épinglé). Le changer n'affecte pas les comptes déjà créés.</p>
      <div className="invite-current">
        <code className="reset-code">{codeInvitation || "—"}</code>
        <button type="button" className="oi-btn" onClick={() => {try {navigator.clipboard.writeText(codeInvitation).then(() => {setCopied(true);setTimeout(() => setCopied(false), 1600);});} catch (e) {}}}>{copied ? "Copié ✓" : "Copier"}</button>
        <button type="button" className="oi-btn" disabled={busy} onClick={() => run("", true)}>Générer un nouveau code</button>
      </div>
      <form onSubmit={(e) => {e.preventDefault();run(code.trim(), false);}}>
        <label className="field">
          <span className="field-label">Ou choisis ton propre code</span>
          <input className="inp" value={code} onChange={(e) => setCode(e.target.value)} placeholder="4 à 32 caractères : lettres, chiffres, tirets" maxLength={32} />
        </label>
        {msg && <div className="form-ok">{msg}</div>}
        {err && <div className="form-err">{err}</div>}
        <button type="submit" className="btn-primary" disabled={busy || !code.trim()}>Enregistrer ce code</button>
      </form>
    </div>);
}

// ---------- Événements globaux (modérateurs / administrateur) ----------
// L'image est réduite dans le navigateur (≤ 480 px de large, JPEG) pour tenir dans une cellule du Google Sheet.
function reduireImage(file) {
  return new Promise((ok, ko) => {
    const lecteur = new FileReader();
    lecteur.onerror = () => ko(new Error("Impossible de lire l'image."));
    lecteur.onload = () => {
      const img = new Image();
      img.onerror = () => ko(new Error("Ce fichier n'est pas une image valide."));
      img.onload = () => {
        let largeur = Math.min(480, img.width);
        for (let essai = 0; essai < 8; essai++) {
          const h = Math.round(img.height * largeur / img.width);
          const c = document.createElement("canvas");
          c.width = largeur;c.height = h;
          c.getContext("2d").drawImage(img, 0, 0, largeur, h);
          for (const q of [0.82, 0.7, 0.58, 0.46]) {
            const url = c.toDataURL("image/jpeg", q);
            if (url.length < 45000) return ok(url);
          }
          largeur = Math.round(largeur * 0.8);
        }
        ko(new Error("Image trop lourde, même réduite."));
      };
      img.src = lecteur.result;
    };
    lecteur.readAsDataURL(file);
  });
}
const enLocal = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") + "T" + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");

function AdminGlobaux({ globals, busy, onSaveGlobal, onDeleteGlobal }) {
  const vide = () => ({ title: "", start: enLocal(new Date()), end: enLocal(new Date(Date.now() + 7 * 86400000)), url: "", image: "", text: "" });
  const [form, setForm] = React.useState(null);
  const [err, setErr] = React.useState("");
  const [msg, setMsg] = React.useState("");
  const set = (p) => setForm((f) => ({ ...f, ...p }));
  async function choisirImage(e) {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    setErr("");
    try {set({ image: await reduireImage(f) });} catch (ex) {setErr(ex.message);}
  }
  async function save(e) {
    e.preventDefault();
    setErr("");setMsg("");
    try {await onSaveGlobal(form);setMsg(form.id ? "Événement global modifié." : "Événement global ajouté.");setForm(null);} catch (ex) {setErr(ex.message);}
  }
  const liste = (globals || []).slice().sort((a, b) => a.start.localeCompare(b.start));
  return (
    <div className="settings">
      <h2 className="panel-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>Événements globaux</h2>
      <p className="admin-help">Affichés à tous dans l'encart « Événement global » en haut du site, en diaporama (Twitch Drops, annonces, événements en jeu…). Un clic sur l'encart ouvre l'article complet sur le site (texte, image et lien vers la source). Ils sont supprimés automatiquement une fois la date de fin passée.</p>
      {msg && <div className="form-ok">{msg}</div>}
      {err && <div className="form-err">{err}</div>}
      {form ?
      <form className="cat-form" onSubmit={save}>
          <label className="field">
            <span className="field-label">Titre</span>
            <input className="inp" value={form.title} onChange={(e) => set({ title: e.target.value })} maxLength={80} placeholder="Ex : Twitch Drops — monture" autoFocus />
          </label>
          <div className="field-row">
            <label className="field">
              <span className="field-label">Début</span>
              <input className="inp" type="datetime-local" value={form.start} onChange={(e) => set({ start: e.target.value })} />
            </label>
            <label className="field">
              <span className="field-label">Fin (suppression automatique après)</span>
              <input className="inp" type="datetime-local" value={form.end} onChange={(e) => set({ end: e.target.value })} />
            </label>
          </div>
          <label className="field">
            <span className="field-label">Texte de l'article <span className="field-hint">({(form.text || "").length} / 8 000)</span></span>
            <textarea className="inp gl-text" rows={8} maxLength={8000} value={form.text || ""} onChange={(e) => set({ text: e.target.value })}
          placeholder={"Le texte complet affiché quand on clique sur l'encart.\nUne ligne vide sépare les paragraphes ; les liens https://… deviennent cliquables."} />
          </label>
          <label className="field">
            <span className="field-label">Lien vers la source (facultatif)</span>
            <input className="inp" value={form.url} onChange={(e) => set({ url: e.target.value })} placeholder="https://…" />
          </label>
          <div className="field">
            <span className="field-label">Image</span>
            <div className="gl-image-row">
              {form.image ? <img className="gl-preview" src={form.image} alt="" /> : <span className="gl-preview gb-noimg">★</span>}
              <div className="gl-image-actions">
                <input type="file" accept="image/*" onChange={choisirImage} />
                <input className="inp" value={form.image.startsWith("data:") ? "" : form.image} onChange={(e) => set({ image: e.target.value.trim() })} placeholder="… ou adresse d'une image (https://…)" />
                {form.image && <button type="button" className="oi-btn" onClick={() => set({ image: "" })}>Retirer l'image</button>}
              </div>
            </div>
          </div>
          <div className="modal-actions">
            <button type="button" className="oi-btn" onClick={() => setForm(null)}>Annuler</button>
            <button type="submit" className="btn-primary" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer"}</button>
          </div>
        </form> :
      <button type="button" className="btn-primary cat-add" onClick={() => {setForm(vide());setErr("");setMsg("");}}>+ Ajouter un événement global</button>
      }
      {liste.length === 0 && <div className="org-empty">Aucun événement global en cours ou à venir.</div>}
      {liste.map((g) =>
      <div key={g.id} className={"cat-item gl-item" + (g.expired ? " hidden-cat" : "")}>
          {g.image ? <img className="gl-thumb" src={g.image} alt="" /> : <span className="gl-thumb gb-noimg">★</span>}
          <div className="cat-main">
            <span className="cat-name">{g.title}</span>
            <span className="cat-meta">{window.fmtGlobal(g.start)} → {window.fmtGlobal(g.end)}</span>
            {g.current && <span className="cat-badge en-cours">en cours</span>}
            {g.expired && <span className="cat-badge">terminé</span>}
            {g.url && <a className="cat-meta" href={g.url} target="_blank" rel="noopener">lien ↗</a>}
          </div>
          <button type="button" className="oi-btn" onClick={() => {setForm({ id: g.id, title: g.title, start: g.start, end: g.end, url: g.url || "", image: g.image || "", text: g.text || "" });setErr("");setMsg("");}}>Modifier</button>
          <button type="button" className="oi-btn danger" disabled={busy} onClick={() => {if (confirm("Supprimer « " + g.title + " » ?")) onDeleteGlobal(g.id).catch((ex) => setErr(ex.message));}}>Suppr.</button>
        </div>
      )}
    </div>);
}

// ---------- Signalements (« Soumettre un problème ») ----------
const CATEGORIES_SIGNALEMENT = { bug: "Bug / affichage", inscription: "Inscription à un événement", compte: "Compte / connexion", suggestion: "Suggestion", autre: "Autre" };

function AdminSignalements({ signalements, busy, onTreatReport }) {
  const [filtre, setFiltre] = React.useState("ouverts");
  const [err, setErr] = React.useState("");
  const [aSupprimer, setASupprimer] = React.useState(null);
  const tous = signalements || [];
  const liste = tous.filter((x) => filtre === "tous" || (filtre === "ouverts" ? x.statut !== "resolu" : x.statut === "resolu"));
  const run = (p) => {setErr("");return p.catch((ex) => setErr(ex.message));};
  return (
    <div>
      <div className="org-list-head">
        <h2 className="panel-title" style={{ margin: 0, fontFamily: "\"Hanken Grotesk\"" }}>Problèmes signalés</h2>
        <div className="seg org-filter">
          {[["ouverts", "À traiter"], ["resolus", "Résolus"], ["tous", "Tous"]].map(([k, l]) =>
          <button key={k} type="button" className={"seg-btn" + (filtre === k ? " on" : "")} onClick={() => setFiltre(k)}>{l} ({k === "tous" ? tous.length : tous.filter((x) => k === "ouverts" ? x.statut !== "resolu" : x.statut === "resolu").length})</button>
          )}
        </div>
      </div>
      <p className="admin-help">Messages envoyés par les membres avec le bouton « Soumettre un problème ». Ils sont effacés avec le compte de leur auteur (RGPD).</p>
      {err && <div className="form-err">{err}</div>}
      {liste.length === 0 && <div className="org-empty">{filtre === "ouverts" ? "Aucun problème en attente." : "Aucun signalement."}</div>}
      <div className="signal-list">
        {liste.map((x) =>
        <div key={x.id} className={"signal-item" + (x.statut === "resolu" ? " resolu" : "")}>
            <div className="signal-head">
              <span className="cat-badge">{CATEGORIES_SIGNALEMENT[x.categorie] || x.categorie}</span>
              <strong>{x.auteur}</strong>
              <span className="signal-when">{fmtDateFr(x.quand)} · {new Date(x.quand).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</span>
              {x.statut === "resolu" && <span className="cat-badge en-cours">résolu</span>}
            </div>
            {x.contexte && <div className="signal-ctx">Page : {x.contexte}</div>}
            <div className="signal-msg">{x.message}</div>
            <div className="signal-actions">
              {x.statut === "resolu" ?
            <button type="button" className="oi-btn" disabled={busy} onClick={() => run(onTreatReport({ id: x.id, resolu: false }))}>Rouvrir</button> :
            <button type="button" className="oi-btn" disabled={busy} onClick={() => run(onTreatReport({ id: x.id, resolu: true }))}>Marquer comme résolu</button>}
              <button type="button" className="oi-btn danger" disabled={busy} onClick={() => setASupprimer(x)}>Suppr.</button>
            </div>
          </div>
        )}
      </div>
      {aSupprimer &&
      <window.ConfirmDialog title="Supprimer ce signalement ?" confirmLabel="Supprimer" busy={busy} onCancel={() => setASupprimer(null)}
      onConfirm={async () => {await onTreatReport({ id: aSupprimer.id, supprimer: true });setASupprimer(null);}}>
          <p>Le message de {aSupprimer.auteur} sera effacé définitivement.</p>
        </window.ConfirmDialog>
      }
    </div>);
}

// ---------- Simulation de rôle (administrateur) ----------
const SIMULATIONS = [
["membre", "Membre", "S'inscrit aux événements et organise les siens (groupes, journal, lien unique…). Pas d'administration ni de statistiques."],
["moderateur", "Modérateur", "Gère tous les événements, les comptes non staff, les événements globaux et voit les statistiques."]];

function AdminSimulation({ onSimulate }) {
  const [err, setErr] = React.useState("");
  return (
    <div className="settings">
      <h2 className="panel-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>Simuler un rôle</h2>
      <p className="admin-help">Affiche le site exactement comme le verrait un compte de ce rôle (menus, boutons, événements visibles). La simulation est <strong>en lecture seule</strong> : aucune modification n'est possible tant qu'elle est active. Elle s'arrête avec « Quitter la simulation » ou en fermant l'onglet.</p>
      <p className="admin-help">Les données affichées restent celles de ton compte (tes personnages, tes inscriptions) : en Membre, tu gères donc les événements que tu as créés.</p>
      {err && <div className="form-err">{err}</div>}
      <div className="simu-cards">
        {SIMULATIONS.map(([k, l, d]) =>
        <button key={k} type="button" className="simu-card" onClick={() => onSimulate(k).catch((ex) => setErr(ex.message))}>
            <span className="simu-card-title">Voir en tant que {l}</span>
            <span className="simu-card-desc">{d}</span>
          </button>
        )}
      </div>
    </div>);
}

// ---------- Catégories d'événements (administrateur) ----------
const CAT_TYPES = [["raid", "Raids"], ["mythic", "Donjons"], ["pvp", "JcJ"], ["social", "Autres événements"]];
const PVP_MODES = { bg: "Horde contre Alliance", solo: "Terrain d'entraînement (une faction)", arene: "Arène (équipes mélangées)" };

function emptyCat(type) {return { type, group: "", name: "", mode: "bg", perSide: 10, groupSize: 5, active: true };}

function AdminCategories({ busy, categoryActions }) {
  const [type, setType] = React.useState("raid");
  const [form, setForm] = React.useState(null); // null | catégorie en cours d'édition
  const [err, setErr] = React.useState("");
  const [msg, setMsg] = React.useState("");
  const cat = (window.CATALOGUE || []).filter((c) => c.type === type).sort((a, b) => a.order - b.order);
  const groups = [];
  cat.forEach((c) => {
    let g = groups.find((x) => x.label === (c.group || ""));
    if (!g) {g = { label: c.group || "", items: [] };groups.push(g);}
    g.items.push(c);
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  async function run(p, ok) {
    setErr("");setMsg("");
    try {await p;if (ok) setMsg(ok);} catch (ex) {setErr(ex.message);}
  }
  async function submit(e) {
    e.preventDefault();
    if (!form.name.trim()) return setErr("Indique un nom.");
    await run(categoryActions.save({ ...form, name: form.name.trim(), group: form.group.trim() }), form.id ? "Modification enregistrée." : "« " + form.name.trim() + " » ajouté.");
    setForm(null);
  }
  const details = (c) => c.type !== "pvp" ? null :
  c.mode === "arene" ? "Arène · équipes de " + c.groupSize :
  (c.mode === "solo" ? "Entraînement · " : "") + (c.perSide ? c.perSide + " par faction" : "illimité") + " · groupes de " + c.groupSize;

  return (
    <div className="settings cat-admin">
      <h2 className="panel-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>Catégories d'événements</h2>
      <p className="admin-help">Ces listes alimentent les menus déroulants de la page « Organiser un événement ». Renommer un élément met à jour les événements existants ; un élément masqué n'est plus proposé mais les anciens événements gardent leurs règles.</p>
      <div className="seg" style={{ marginBottom: 16 }}>
        {CAT_TYPES.map(([k, l]) => <button type="button" key={k} className={"seg-btn" + (type === k ? " on" : "")} onClick={() => {setType(k);setForm(null);setErr("");setMsg("");}}>{l}</button>)}
      </div>
      {msg && <div className="form-ok">{msg}</div>}
      {err && <div className="form-err">{err}</div>}

      {form ?
      <form className="cat-form" onSubmit={submit}>
          <h3 className="dash-title">{form.id ? "Modifier « " + form.name + " »" : "Ajouter un élément"}</h3>
          <label className="field">
            <span className="field-label">Groupe (titre de section dans la liste)</span>
            <input className="inp" list="cat-groups" value={form.group} onChange={(e) => set({ group: e.target.value })} placeholder="Ex : Midnight — saison 3" maxLength={80} />
            <datalist id="cat-groups">{groups.map((g) => <option key={g.label} value={g.label} />)}</datalist>
          </label>
          <label className="field">
            <span className="field-label">Nom</span>
            <input className="inp" value={form.name} onChange={(e) => set({ name: e.target.value })} maxLength={64} autoFocus />
          </label>
          {type === "pvp" &&
        <>
              <label className="field">
                <span className="field-label">Mode</span>
                <select className="inp" value={form.mode} onChange={(e) => set({ mode: e.target.value })}>
                  {Object.entries(PVP_MODES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </label>
              <div className="field-row">
                {form.mode !== "arene" &&
            <label className="field">
                    <span className="field-label">{form.mode === "solo" ? "Joueurs" : "Joueurs par faction (0 = illimité)"}</span>
                    <input className="inp" type="number" min={form.mode === "solo" ? 1 : 0} max="40" value={form.perSide} onChange={(e) => set({ perSide: e.target.value })} />
                  </label>
            }
                <label className="field">
                  <span className="field-label">{form.mode === "arene" ? "Joueurs par équipe" : "Taille des groupes"}</span>
                  <input className="inp" type="number" min="2" max="10" value={form.groupSize} onChange={(e) => set({ groupSize: e.target.value })} />
                </label>
              </div>
            </>
        }
          <div className="modal-actions">
            <button type="button" className="oi-btn" onClick={() => setForm(null)}>Annuler</button>
            <button type="submit" className="btn-primary" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer"}</button>
          </div>
        </form> :
      <button type="button" className="btn-primary cat-add" onClick={() => {setForm(emptyCat(type));setErr("");setMsg("");}}>+ Ajouter dans « {CAT_TYPES.find((t) => t[0] === type)[1]} »</button>
      }

      {groups.length === 0 && <div className="org-empty">Aucun élément pour l'instant.</div>}
      {groups.map((g) =>
      <div key={g.label} className="cat-group">
          <div className="cat-group-title">{g.label || "Sans groupe"}</div>
          {g.items.map((c, i) =>
        <div key={c.id} className={"cat-item" + (c.active ? "" : " hidden-cat")}>
              <div className="cat-main">
                <span className="cat-name">{c.name}</span>
                {details(c) && <span className="cat-meta">{details(c)}</span>}
                {!c.active && <span className="cat-badge">masqué</span>}
              </div>
              <button type="button" className="oi-btn" disabled={busy || i === 0} onClick={() => run(categoryActions.move(c.id, "haut"))} title="Monter">↑</button>
              <button type="button" className="oi-btn" disabled={busy || i === g.items.length - 1} onClick={() => run(categoryActions.move(c.id, "bas"))} title="Descendre">↓</button>
              <button type="button" className="oi-btn" onClick={() => {setForm({ ...c });setErr("");setMsg("");}}>Modifier</button>
              <button type="button" className="oi-btn" disabled={busy} onClick={() => run(categoryActions.save({ ...c, active: !c.active }), c.active ? "« " + c.name + " » est masqué." : "« " + c.name + " » est de nouveau proposé.")}>{c.active ? "Masquer" : "Afficher"}</button>
              <button type="button" className="oi-btn danger" disabled={busy} onClick={() => {if (confirm("Supprimer définitivement « " + c.name + " » ? Les événements existants restent, mais " + (c.type === "pvp" ? "perdront leurs règles de zone." : "ne seront plus reliés à la liste.") + " Pour simplement ne plus le proposer, utilise « Masquer »."))
                run(categoryActions.remove(c.id), "« " + c.name + " » supprimé.");}}>Suppr.</button>
            </div>
        )}
        </div>
      )}
    </div>);
}

// ---------- Paramètres ----------
function AdminParametres({ site, busy, onSaveSettings }) {
  const [nom, setNom] = React.useState(site.nom);
  const [sousTitre, setSousTitre] = React.useState(site.sousTitre);
  const [msg, setMsg] = React.useState("");
  const [err, setErr] = React.useState("");

  async function submit(e) {
    e.preventDefault();
    if (nom.trim().length < 2) return setErr("Le nom doit faire au moins 2 caractères.");
    setErr("");
    try {await onSaveSettings(nom.trim(), sousTitre.trim());setMsg("Paramètres enregistrés.");setTimeout(() => setMsg(""), 2600);} catch (ex) {setErr(ex.message);}
  }

  return (
    <form className="settings" onSubmit={submit}>
      <h2 className="panel-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>Paramètres du site</h2>
      <label className="field">
        <span className="field-label">Nom de la communauté</span>
        <input className="inp" value={nom} onChange={(e) => setNom(e.target.value)} maxLength={48} />
      </label>
      <label className="field">
        <span className="field-label">Sous-titre</span>
        <input className="inp" value={sousTitre} onChange={(e) => setSousTitre(e.target.value)} maxLength={96} />
      </label>
      <div className="settings-preview">
        <span className="brand-sigil">⚔</span>
        <div>
          <div className="brand-name" style={{ fontFamily: "\"Hanken Grotesk\"" }}>{nom || "—"}</div>
          <div className="brand-sub">{sousTitre}</div>
        </div>
      </div>
      {msg && <div className="form-ok">{msg}</div>}
      {err && <div className="form-err">{err}</div>}
      <button type="submit" className="btn-primary" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer"}</button>
    </form>);

}

// ---------- Barème des points de présence ----------
function AdminBareme({ site, busy, onSaveBareme }) {
  const init = () => Object.fromEntries(window.POINTAGE_CODES.map((k) => [k, String((site.bareme || window.BAREME)[k])]));
  const [v, setV] = React.useState(init);
  const [msg, setMsg] = React.useState("");
  const [err, setErr] = React.useState("");
  async function submit(e) {
    e.preventDefault();
    const b = {};
    for (const k of window.POINTAGE_CODES) {
      const n = Number(v[k]);
      if (v[k] === "" || !Number.isInteger(n) || n < -10 || n > 10) return setErr("Chaque valeur doit être un nombre entier entre -10 et 10.");
      b[k] = n;
    }
    setErr("");
    try {await onSaveBareme(b);setMsg("Barème enregistré.");setTimeout(() => setMsg(""), 2600);} catch (ex) {setErr(ex.message);}
  }
  return (
    <form className="settings bareme" onSubmit={submit}>
      <h2 className="panel-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>Barème des points de présence</h2>
      <p className="admin-help">Points attribués à chaque participant lors du pointage de la présence, après l'événement. Le total par joueur apparaît dans Statistiques → Présence.</p>
      {window.POINTAGE_CODES.map((k) =>
      <label key={k} className="field bareme-row">
          <span className="field-label">{window.POINTAGE_LABELS[k]}</span>
          <input className="inp" type="number" min={-10} max={10} step={1} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
        </label>
      )}
      {msg && <div className="form-ok">{msg}</div>}
      {err && <div className="form-err">{err}</div>}
      <button type="submit" className="btn-primary" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer le barème"}</button>
    </form>);
}

// ---------- Copie complète de la base (sauvegarde / transfert vers un autre serveur) ----------
function AdminSauvegarde() {
  const [busy, setBusy] = React.useState(false);
  const [msg, setMsg] = React.useState("");
  const [err, setErr] = React.useState("");
  async function telecharger() {
    setBusy(true);setErr("");setMsg("");
    try {
      const r = await window.api("exporterBase", {});
      const n = Object.values(r.tables).reduce((t, l) => t + Math.max(0, l.length - 1), 0);
      const blob = new Blob([JSON.stringify({ format: r.format, exporteLe: r.exporteLe, tables: r.tables })], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "insanity-base-" + window.todayISO() + ".json";
      document.body.appendChild(a);a.click();a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      setMsg("Copie téléchargée : " + Object.keys(r.tables).length + " tables, " + n + " lignes.");
    } catch (ex) {setErr(ex.message);}
    setBusy(false);
  }
  return (
    <div className="settings sauvegarde">
      <h2 className="panel-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>Copie de la base</h2>
      <p className="admin-help">Télécharge toute la base (comptes, personnages, événements, inscriptions, journal…) dans un fichier JSON : à garder comme sauvegarde, ou à importer sur un autre serveur. Le fichier contient les empreintes des mots de passe et les sessions : range-le dans un endroit sûr.</p>
      {msg && <div className="form-ok">{msg}</div>}
      {err && <div className="form-err">{err}</div>}
      <button type="button" className="btn-primary" disabled={busy} onClick={telecharger}>{busy ? "Préparation…" : "Télécharger la copie (.json)"}</button>
    </div>);
}

Object.assign(window, { AdminPanel });
