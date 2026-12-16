// accounts.jsx — compte joueur, personnages, administration des rôles

const ROLE_LABELS = { membre: "Membre", moderateur: "Modérateur", admin: "Administrateur" };

function Modal({ title, onClose, children }) {
  React.useEffect(() => {
    const k = (e) => {if (e.key === "Escape") onClose();};
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  return (
    <div className="modal-back" onMouseDown={(e) => {if (e.target === e.currentTarget) onClose();}}>
      <div className="modal">
        <div className="modal-head">
          <h2 className="panel-title" style={{ margin: 0, fontFamily: "\"Hanken Grotesk\"" }}>{title}</h2>
          <button className="iconbtn" onClick={onClose} aria-label="Fermer">✕</button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>);

}

// Confirmation bloquante (remplace window.confirm) pour les actions définitives
function ConfirmDialog({ title, children, confirmLabel, onConfirm, onCancel, busy }) {
  const [err, setErr] = React.useState("");
  const [enCours, setEnCours] = React.useState(false);
  async function ok() {
    setErr("");setEnCours(true);
    try {await onConfirm();} catch (ex) {setErr(ex.message);setEnCours(false);}
  }
  return (
    <Modal title={title} onClose={onCancel}>
      <div className="confirm-body" role="alertdialog" aria-live="assertive">
        <div className="confirm-icon" aria-hidden="true">!</div>
        <div className="confirm-text">{children}</div>
      </div>
      {err && <div className="form-err">{err}</div>}
      <div className="modal-actions">
        <button type="button" className="oi-btn" onClick={onCancel} autoFocus>Annuler</button>
        <button type="button" className="btn-danger" disabled={busy || enCours} onClick={ok}>{enCours ? "Suppression…" : confirmLabel}</button>
      </div>
    </Modal>);
}

// « Soumettre un problème » : message à l'administrateur
const CATEGORIES_PROBLEME = [["bug", "Bug / affichage"], ["inscription", "Inscription à un événement"], ["compte", "Compte / connexion"], ["suggestion", "Suggestion"], ["autre", "Autre"]];
function ReportDialog({ onClose, onSend, contexte }) {
  const [categorie, setCategorie] = React.useState("bug");
  const [message, setMessage] = React.useState("");
  const [err, setErr] = React.useState("");
  const [envoi, setEnvoi] = React.useState(false);
  const [ok, setOk] = React.useState(false);
  async function envoyer(e) {
    e.preventDefault();
    setErr("");
    if (message.trim().length < 10) return setErr("Décris le problème en quelques mots (10 caractères minimum).");
    setEnvoi(true);
    try {await onSend({ categorie, message: message.trim(), contexte });setOk(true);} catch (ex) {setErr(ex.message);} finally {setEnvoi(false);}
  }
  return (
    <Modal title="Soumettre un problème" onClose={onClose}>
      {ok ?
      <>
          <div className="form-ok">Merci ! Ton message a bien été transmis à l'administrateur.</div>
          <div className="modal-actions"><button type="button" className="btn-primary" onClick={onClose}>Fermer</button></div>
        </> :
      <form onSubmit={envoyer}>
          <p className="admin-help">Un bug, une inscription qui ne passe pas, une idée ? Ton message est envoyé à l'administrateur du site, avec ton nom de compte et la page où tu te trouves.</p>
          <label className="field">
            <span className="field-label">Type de problème</span>
            <select className="inp" value={categorie} onChange={(e) => setCategorie(e.target.value)}>
              {CATEGORIES_PROBLEME.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="field-label">Description <span className="field-hint">({message.length} / 2 000)</span></span>
            <textarea className="inp report-text" rows={7} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} autoFocus
          placeholder="Explique ce qui se passe, ce que tu attendais et, si possible, comment reproduire le problème." />
          </label>
          {contexte && <div className="report-ctx">Page concernée : {contexte}</div>}
          {err && <div className="form-err">{err}</div>}
          <div className="modal-actions">
            <button type="button" className="oi-btn" onClick={onClose}>Annuler</button>
            <button type="submit" className="btn-report" disabled={envoi}>{envoi ? "Envoi…" : "Envoyer à l'administrateur"}</button>
          </div>
        </form>
      }
    </Modal>);
}

// ---- Création de compte / connexion ----
const LS_HAS_ACCOUNT = "wow_has_account_v1";
function hasHadAccount() {try {return !!localStorage.getItem(LS_HAS_ACCOUNT);} catch (e) {return false;}}
function markHasAccount() {try {localStorage.setItem(LS_HAS_ACCOUNT, "1");} catch (e) {}}

function passwordProblem(mdp, nom) {
  if (mdp.length < 8) return "Le mot de passe doit faire au moins 8 caractères.";
  if (!/[a-zA-Z\u00C0-\u024F]/.test(mdp) || !/[0-9]/.test(mdp)) return "Le mot de passe doit contenir au moins une lettre et un chiffre.";
  if (nom && mdp.toLowerCase().includes(nom.toLowerCase())) return "Le mot de passe ne doit pas contenir ton nom de compte.";
  return "";
}

function PasswordInput({ value, onChange, autoComplete, placeholder }) {
  const [show, setShow] = React.useState(false);
  return (
    <div className="pwd-wrap">
      <input className="inp" type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)}
      autoComplete={autoComplete} placeholder={placeholder} maxLength={128} />
      <button type="button" className="pwd-eye" onClick={() => setShow(!show)} aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}>{show ? "Masquer" : "Afficher"}</button>
    </div>);
}

function PasswordRules({ mdp, nom }) {
  const rules = [
  [mdp.length >= 8, "8 caractères minimum"],
  [/[a-zA-Z\u00C0-\u024F]/.test(mdp) && /[0-9]/.test(mdp), "au moins une lettre et un chiffre"],
  [!nom || !mdp || !mdp.toLowerCase().includes(nom.toLowerCase()), "ne contient pas le nom de compte"]];
  return (
    <ul className="pwd-rules">
      {rules.map(([ok, label]) => <li key={label} className={ok ? "ok" : ""}>{ok ? "✓" : "•"} {label}</li>)}
    </ul>);
}

function AuthBox({ onAuth, busy, intro }) {
  const [mode, setMode] = React.useState(() => hasHadAccount() ? "connexion" : "creer");
  const [nom, setNom] = React.useState("");
  const [mdp, setMdp] = React.useState("");
  const [mdp2, setMdp2] = React.useState("");
  const [invite, setInvite] = React.useState("");
  const [err, setErr] = React.useState("");
  const creer = mode === "creer";

  async function submit(e) {
    e.preventDefault();
    if (nom.trim().length < 2) return setErr("Indique un nom de compte (2 caractères minimum).");
    if (creer) {
      const pb = passwordProblem(mdp, nom.trim());
      if (pb) return setErr(pb);
      if (mdp !== mdp2) return setErr("Les deux mots de passe ne correspondent pas.");
    } else if (!mdp) return setErr("Indique ton mot de passe.");
    setErr("");
    try {await onAuth(mode, nom.trim(), mdp, invite.trim());} catch (ex) {setErr(ex.message);}
  }

  return (
    <form className="authbox" onSubmit={submit}>
      {intro && <p className="auth-intro">{intro}</p>}
      <div className="seg" style={{ marginBottom: 16 }}>
        <button type="button" className={"seg-btn" + (creer ? " on" : "")} onClick={() => {setMode("creer");setErr("");}}>Nouveau compte</button>
        <button type="button" className={"seg-btn" + (!creer ? " on" : "")} onClick={() => {setMode("connexion");setErr("");}}>J'ai déjà un compte</button>
      </div>
      <label className="field">
        <span className="field-label">Nom de compte</span>
        <input className="inp" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex : ton BattleTag ou ton pseudo Discord" maxLength={24} autoComplete="username" />
      </label>
      <label className="field">
        <span className="field-label">Mot de passe</span>
        <PasswordInput value={mdp} onChange={setMdp} autoComplete={creer ? "new-password" : "current-password"} placeholder={creer ? "8 caractères minimum" : ""} />
      </label>
      {creer &&
      <>
          <PasswordRules mdp={mdp} nom={nom.trim()} />
          <label className="field">
            <span className="field-label">Confirme le mot de passe</span>
            <PasswordInput value={mdp2} onChange={setMdp2} autoComplete="new-password" />
          </label>
          <label className="field">
            <span className="field-label">Code d'invitation</span>
            <input className="inp" value={invite} onChange={(e) => setInvite(e.target.value)} placeholder="Disponible sur le Discord de la communauté" maxLength={32} autoComplete="off" />
          </label>
        </>
      }
      <p className="auth-hint">
        {creer ?
        "Une seule fois : ce navigateur se souviendra de toi. Le mot de passe sert si tu changes d'appareil." :
        "Mot de passe oublié ? Demande à un administrateur de le réinitialiser."}
      </p>
      {err && <div className="form-err">{err}</div>}
      <button type="submit" className="btn-primary" disabled={busy}>{busy ? "Patiente…" : creer ? "Créer mon compte" : "Me connecter"}</button>
    </form>);

}

// ---- Champs d'un personnage (nom, faction, race, classe, spé) ----
function CharacterFields({ value, onChange }) {
  const v = value;
  const set = (patch) => onChange({ ...v, ...patch });
  const raceOptions = [...(window.RACES[v.faction] || []), ...window.RACES.Neutre];
  const specList = v.cls ? window.CLASSES[v.cls].specs : [];
  return (
    <>
      <div className="field-row">
        <label className="field">
          <span className="field-label">Nom du personnage</span>
          <input className="inp" value={v.name} onChange={(e) => set({ name: e.target.value })} placeholder="Nom en jeu" maxLength={24} />
        </label>
        <RealmField value={v.realm || ""} onChange={(r) => set({ realm: r })} />
      </div>
      <div className="field">
        <span className="field-label">Faction</span>
        <div className="seg">
          {["Alliance", "Horde"].map((f) =>
          <button type="button" key={f} className={"seg-btn" + (v.faction === f ? " on" : "")}
          onClick={() => set({ faction: f, race: window.RACES[f].includes(v.race) || window.RACES.Neutre.includes(v.race) ? v.race : "" })}>{f}</button>
          )}
        </div>
      </div>
      <div className="field-row">
        <label className="field">
          <span className="field-label">Race</span>
          <select className="inp" value={v.race} onChange={(e) => set({ race: e.target.value })}>
            <option value="">— Choisir —</option>
            {raceOptions.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </label>
        <label className="field field-niveau">
          <span className="field-label">Niveau</span>
          <input className="inp level-input" inputMode="numeric" maxLength={3}
          value={v.level || ""} placeholder="ex. 90" onChange={(e) => set({ level: e.target.value })} />
        </label>
      </div>
      <div className="field">
        <span className="field-label">Classe</span>
        <div className="class-grid">
          {Object.keys(window.CLASSES).map((c) =>
          <button type="button" key={c} className={"class-pill" + (v.cls === c ? " on" : "")}
          style={v.cls === c ? { borderColor: window.CLASSES[c].color, background: window.CLASSES[c].color + "22" } : {}}
          onClick={() => set({ cls: c, spec: "" })}>
              <window.ClassDot cls={c} /><span>{c}</span>
            </button>
          )}
        </div>
      </div>
      {v.cls &&
      <div className="field">
          <span className="field-label">Spécialisation principale</span>
          <SpecPicker cls={v.cls} value={v.spec} onChange={(s) => set({ spec: s })} />
        </div>
      }
      <label className="check-line">
        <input type="checkbox" checked={!!v.main} onChange={(e) => set({ main: e.target.checked })} />
        <span>Personnage principal (« main ») — les autres sont des rerolls</span>
      </label>
    </>);

}

function RealmField({ value, onChange }) {
  const inList = window.REALMS_FR.includes(value);
  const [other, setOther] = React.useState(!!value && !inList);
  return (
    <div className="field">
      <span className="field-label">Royaume</span>
      <select className="inp" value={other ? "__autre" : value} onChange={(e) => {
        if (e.target.value === "__autre") {setOther(true);onChange("");} else
        {setOther(false);onChange(e.target.value);}
      }}>
        <option value="">— Choisir —</option>
        {window.REALMS_FR.map((r) => <option key={r} value={r}>{r}</option>)}
        <option value="__autre">Autre royaume…</option>
      </select>
      {other && <input className="inp realm-other" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Nom du royaume" maxLength={40} autoFocus />}
    </div>);
}

function SpecPicker({ cls, value, onChange, noTank }) {
  const c = window.CLASSES[cls];
  if (!c) return null;
  return (
    <div className="spec-row">
      {c.specs.filter((s) => !noTank || s.role !== "tank").map((s) =>
      <button type="button" key={s.name} className={"spec-pill" + (value === s.name ? " on" : "")} onClick={() => onChange(s.name)}>
          <span className="spec-role" style={{ color: window.ROLES[s.role].color }}>{window.ROLES[s.role].glyph}</span>
          {s.name}
        </button>
      )}
    </div>);

}

function validateCharacter(c) {
  if (!c.name.trim() || c.name.trim().length < 2) return "Indique le nom du personnage.";
  if (!(c.realm || "").trim() || c.realm.trim().length < 2) return "Indique le royaume du personnage.";
  if (!c.race) return "Choisis une race.";
  if (!c.cls) return "Choisis une classe.";
  if (!c.spec) return "Choisis une spécialisation.";
  if (c.level !== undefined && c.level !== "" && c.level !== 0) {
    const n = Number(c.level);
    if (!Number.isInteger(n) || n < 1 || n > 100) return "Le niveau doit être un nombre entier entre 1 et 100.";
  }
  return "";
}

function emptyCharacter() {return { name: "", realm: "", faction: "Alliance", race: "", cls: "", spec: "", level: "" };}

// ---- Fenêtre « Mon compte » : personnages + déconnexion ----
// ---- Ce que peut faire chaque type de compte ----
const DROITS = [
["S'inscrire aux événements, avec un ou plusieurs personnages", "oui", "oui", "oui"],
["Voir le roster, les groupes, l'activité d'un événement", "oui", "oui", "oui"],
["Organiser des événements", "oui", "oui", "oui"],
["Modifier, annuler, supprimer un événement", "les siens", "tous", "tous"],
["Groupes, présences, pointage, ajout manuel, lien unique, journal d'un événement", "ses événements", "tous", "tous"],
["Consulter un événement terminé", "les siens, 24 h après la fin", "oui", "oui"],
["Soumettre un problème à l'administrateur", "oui", "oui", "non"],
["Voir et changer le code d'invitation", "non", "oui", "oui"],
["Gérer les inscriptions de tous (Administration)", "non", "oui", "oui"],
["Événements globaux (encart en haut du site)", "non", "oui", "oui"],
["Statistiques détaillées", "non", "oui", "oui"],
["Réinitialiser un mot de passe", "non", "membres", "oui"],
["Changer les rôles, supprimer des comptes", "non", "non", "oui"],
["Catégories d'événements, paramètres du site, signalements", "non", "non", "oui"],
["Simuler un autre rôle (lecture seule)", "non", "non", "oui"]];

function RolesTable({ moi }) {
  const cols = ["membre", "moderateur", "admin"];
  return (
    <div className="roles-table-wrap">
      <table className="roles-table">
        <thead><tr><th></th>{cols.map((c) => <th key={c} className={moi === c ? "moi" : ""}>{ROLE_LABELS[c]}{moi === c ? " (toi)" : ""}</th>)}</tr></thead>
        <tbody>
          {DROITS.map((r) =>
          <tr key={r[0]}>
              <td>{r[0]}</td>
              {r.slice(1).map((v, i) => <td key={i} className={(v === "oui" ? "ok" : v === "non" ? "ko" : "partiel") + (moi === cols[i] ? " moi" : "")}>{v === "oui" ? "✓" : v === "non" ? "—" : v}</td>)}
            </tr>
          )}
        </tbody>
      </table>
      <p className="admin-help">Le rôle par défaut d'un nouveau compte est <strong>Membre</strong>. Seul l'administrateur change les rôles.</p>
    </div>);
}

// ---- Options d'affichage et d'accessibilité ----
function A11yOptions({ prefs, onSave }) {
  const p = prefs || {};
  const set = (patch) => onSave({ ...p, ...patch });
  const Seg = ({ k, options }) =>
  <div className="seg">
      {options.map(([v, l]) => <button key={v} type="button" className={"seg-btn" + (p[k] === v ? " on" : "")} aria-pressed={p[k] === v} onClick={() => set({ [k]: v })}>{l}</button>)}
    </div>;
  return (
    <div className="a11y">
      <div className="field">
        <span className="field-label">Thème</span>
        <Seg k="theme" options={[["sombre", "Sombre"], ["clair", "Clair"], ["systeme", "Système"]]} />
      </div>
      <div className="field">
        <span className="field-label">Taille du texte</span>
        <Seg k="taille" options={[["petite", "Petite"], ["normale", "Normale"], ["grande", "Grande"], ["tres-grande", "Très grande"]]} />
      </div>
      <div className="field">
        <span className="field-label">Mode daltonien (couleurs des statuts, factions et types d'événements)</span>
        <Seg k="daltonien" options={[["aucun", "Aucun"], ["protanopie", "Protanopie"], ["deuteranopie", "Deutéranopie"], ["tritanopie", "Tritanopie"]]} />
      </div>
      <label className="check-line"><input type="checkbox" checked={!!p.contraste} onChange={(e) => set({ contraste: e.target.checked })} /><span>Contraste renforcé</span></label>
      <label className="check-line"><input type="checkbox" checked={p.animations === false} onChange={(e) => set({ animations: !e.target.checked })} /><span>Réduire les animations (diaporama et transitions)</span></label>
      <p className="admin-help">Enregistré dans ton compte : tes réglages te suivent sur tous tes appareils.</p>
    </div>);
}

// Mon compte en onglet (page) plutôt qu'en fenêtre
// ---- Mes points de présence ----
function MesPoints({ points }) {
  const t = points.total;
  return (
    <div className="mes-points">
      <div className="acc-section-head">
        <span className="field-label">Mes points de présence</span>
        <span className={"mp-total" + (t > 0 ? " pos" : t < 0 ? " neg" : "")}>{window.fmtPoints(t)}</span>
      </div>
      {!points.n ? <div className="org-empty">Aucun pointage pour l'instant : les points sont attribués par l'organisateur après chaque événement.</div> :
      <div className="mp-list">
          {points.detail.map((d, k) =>
        <div key={k} className="mp-row">
              <span className="mp-date">{window.fmtShort(d.date)}</span>
              <span className="mp-title">{d.titre} <span className="mp-perso">· {d.perso}</span></span>
              <span className="mp-label">{window.POINTAGE_LABELS[d.pointage] || d.pointage}</span>
              <span className={"pt-score" + (d.points > 0 ? " pos" : d.points < 0 ? " neg" : "")}>{window.fmtPoints(d.points)}</span>
            </div>
        )}
          {points.n > points.detail.length && <div className="ms-hint">{points.n} événements notés au total (les {points.detail.length} plus récents sont affichés).</div>}
        </div>
      }
    </div>);
}

function AccountPageFrame({ title, onClose, children, large }) {
  return (
    <div className={"account-page" + (large ? " deux-col" : "")}>
      <div className="account-page-head">
        <h2 className="panel-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>{title}</h2>
        {onClose && <button type="button" className="oi-btn" onClick={onClose}>← Retour au planning</button>}
      </div>
      {children}
    </div>);
}

function AccountModal({ me, busy, onClose, onSaveChar, onDeleteChar, onLogout, onChangeCode, startPwd, onDeleteSelf, prefs, onSavePrefs, page }) {
  const [suppr, setSuppr] = React.useState(null); // {mdp, ok}
  const [supprErr, setSupprErr] = React.useState("");
  const [confirmSuppr, setConfirmSuppr] = React.useState(false);
  function supprimer(e) {
    e.preventDefault();
    setSupprErr("");
    if (!suppr.ok) return setSupprErr("Coche la case pour confirmer.");
    setConfirmSuppr(true);
  }
  const [edit, setEdit] = React.useState(null); // null | personnage en cours d'édition
  const [err, setErr] = React.useState("");
  const [pwd, setPwd] = React.useState(startPwd ? { ancien: "", nouveau: "", confirm: "" } : null);
  const [pwdMsg, setPwdMsg] = React.useState("");

  async function savePwd(e) {
    e.preventDefault();
    const pb = passwordProblem(pwd.nouveau, me.nom);
    if (pb) return setPwdMsg(pb);
    if (pwd.nouveau !== pwd.confirm) return setPwdMsg("Les deux mots de passe ne correspondent pas.");
    try {await onChangeCode(pwd.ancien, pwd.nouveau);setPwd(null);setPwdMsg("Mot de passe modifié.");} catch (ex) {setPwdMsg(ex.message);}
  }

  async function save(e) {
    e.preventDefault();
    const m = validateCharacter(edit);
    if (m) return setErr(m);
    setErr("");
    try {await onSaveChar(edit);setEdit(null);} catch (ex) {setErr(ex.message);}
  }

  const titre = edit ? edit.id ? "Modifier le personnage" : "Nouveau personnage" : "Mon compte";
  const Cadre = page ? AccountPageFrame : Modal;
  const large = page && !edit;
  return (
    <Cadre title={titre} onClose={onClose} large={large}>
      {edit ?
      <form onSubmit={save}>
          <CharacterFields value={edit} onChange={setEdit} />
          {err && <div className="form-err">{err}</div>}
          <div className="modal-actions">
            <button type="button" className="oi-btn" onClick={() => {setEdit(null);setErr("");}}>Annuler</button>
            <button type="submit" className="btn-primary" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer"}</button>
          </div>
        </form> :

      <>
          <div className="acc-id">
            <div>
              <div className="acc-name">{me.nom}</div>
              <div className="acc-role">{ROLE_LABELS[me.role] || me.role}</div>
            </div>
            <div className="acc-id-actions">
              <button type="button" className={"oi-btn" + (pwd ? " on" : "")} onClick={() => {setSuppr(null);setPwd(pwd ? null : { ancien: "", nouveau: "", confirm: "" });setPwdMsg("");}}>Changer mon mot de passe</button>
              {onDeleteSelf && <button type="button" className={"oi-btn danger" + (suppr ? " on" : "")} onClick={() => {setPwd(null);setPwdMsg("");setSuppr(suppr ? null : { mdp: "", ok: false });setSupprErr("");}}>Supprimer mon compte</button>}
              <button type="button" className="oi-btn" onClick={onLogout}>Se déconnecter</button>
            </div>
          </div>
          <div className={page ? "acc-cols" : ""}><div className="acc-col">
          <div className="acc-section-head">
            <span className="field-label">Mes personnages</span>
            <button className="oi-btn" onClick={() => setEdit(emptyCharacter())}>+ Ajouter</button>
          </div>
          {me.characters.length === 0 && <div className="org-empty">Aucun personnage pour l'instant.</div>}
          <div className="char-list">
            {me.characters.map((c) => {
            const col = window.CLASSES[c.cls] ? window.CLASSES[c.cls].color : "#ccc";
            return (
              <div key={c.id} className="char-item">
                  <window.ClassDot cls={c.cls} size={12} />
                  <div className="ci-main">
                    <div className="ci-name" style={{ color: col }}>{c.name}{c.main && <span className="main-badge" title="Personnage principal">★ main</span>}</div>
                    <div className="ci-meta">{c.level ? <span className="ci-lvl">Niv. {c.level}</span> : null}{c.level ? " · " : ""}{c.realm ? c.realm : <span className="ci-missing">royaume à renseigner</span>} · {c.race} · {c.cls} · {c.spec} · {c.faction}</div>
                  </div>
                  <button className="oi-btn" onClick={() => setEdit({ ...c })}>Modifier</button>
                  <button className="oi-btn danger" disabled={busy}
                onClick={() => {if (confirm("Supprimer « " + c.name + " » ? Ses inscriptions seront retirées.")) onDeleteChar(c.id).catch((ex) => setErr(ex.message));}}>Suppr.</button>
                </div>);

          })}
          </div>
          {err && <div className="form-err" style={{ marginTop: 12 }}>{err}</div>}
          {me.points && <MesPoints points={me.points} />}

          </div><div className="acc-col">
          {pwd &&
        <form onSubmit={savePwd} className="acc-panel">
              <div className="acc-section-head"><span className="field-label">Changer mon mot de passe</span></div>
              <label className="field">
                <span className="field-label">Mot de passe actuel (ou temporaire)</span>
                <PasswordInput value={pwd.ancien} onChange={(v) => setPwd({ ...pwd, ancien: v })} autoComplete="current-password" />
              </label>
              <label className="field">
                <span className="field-label">Nouveau mot de passe</span>
                <PasswordInput value={pwd.nouveau} onChange={(v) => setPwd({ ...pwd, nouveau: v })} autoComplete="new-password" />
              </label>
              <PasswordRules mdp={pwd.nouveau} nom={me.nom} />
              <label className="field">
                <span className="field-label">Confirme le nouveau mot de passe</span>
                <PasswordInput value={pwd.confirm} onChange={(v) => setPwd({ ...pwd, confirm: v })} autoComplete="new-password" />
              </label>
              <div className="modal-actions">
                <button type="button" className="oi-btn" onClick={() => {setPwd(null);setPwdMsg("");}}>Annuler</button>
                <button type="submit" className="btn-primary" disabled={busy}>Enregistrer</button>
              </div>
            </form>
        }
          {pwdMsg && <div className={pwdMsg === "Mot de passe modifié." ? "form-ok" : "form-err"} style={{ marginTop: 10 }}>{pwdMsg}</div>}

          {onDeleteSelf && suppr &&
        <div className="danger-zone">
              {
          <form onSubmit={supprimer}>
                  <div className="danger-title">Supprimer mon compte — définitif et irréversible</div>
                  <p className="admin-help">Conformément au RGPD, ton compte, tes personnages, toutes tes inscriptions et tout ton historique seront <strong>totalement effacés</strong> de la base de données. Les places que tu occupais seront libérées. Rien ne pourra être récupéré.</p>
                  <label className="field">
                    <span className="field-label">Ton mot de passe, pour confirmer</span>
                    <PasswordInput value={suppr.mdp} onChange={(v) => setSuppr({ ...suppr, mdp: v })} autoComplete="current-password" />
                  </label>
                  <label className="check-line"><input type="checkbox" checked={suppr.ok} onChange={(e) => setSuppr({ ...suppr, ok: e.target.checked })} /><span>Je comprends que la suppression est définitive.</span></label>
                  {supprErr && <div className="form-err">{supprErr}</div>}
                  <div className="modal-actions">
                    <button type="button" className="oi-btn" onClick={() => setSuppr(null)}>Annuler</button>
                    <button type="submit" className="btn-danger" disabled={busy || !suppr.mdp}>Supprimer définitivement</button>
                  </div>
                </form>
          }
            </div>
        }
          {confirmSuppr &&
        <ConfirmDialog title="Supprimer ton compte ?" confirmLabel="Oui, supprimer définitivement" busy={busy}
        onCancel={() => setConfirmSuppr(false)}
        onConfirm={async () => {try {await onDeleteSelf(suppr.mdp);} catch (ex) {setConfirmSuppr(false);setSupprErr(ex.message);}}}>
              <p><strong>Cette suppression est définitive et irréversible.</strong></p>
              <p>Ton compte « {me.nom} », tes {me.characters.length} personnage{me.characters.length > 1 ? "s" : ""}, toutes tes inscriptions et tout ton historique seront effacés de la base de données. Rien ne pourra être récupéré.</p>
            </ConfirmDialog>
        }

          {onSavePrefs &&
        <>
              <div className="acc-section-head" style={{ marginTop: 22 }}><span className="field-label">Affichage et accessibilité</span></div>
              <A11yOptions prefs={prefs} onSave={onSavePrefs} />
            </>
        }

          </div></div>
          <details className="roles-details" style={{ marginTop: 18 }}>
            <summary>Ce que peut faire chaque type de compte</summary>
            <RolesTable moi={me.role} />
          </details>
        </>
      }
    </Cadre>);

}

Object.assign(window, { ConfirmDialog, ReportDialog, RolesTable, A11yOptions, RealmField, Modal, AuthBox, CharacterFields, SpecPicker, validateCharacter, emptyCharacter, AccountModal, ROLE_LABELS, markHasAccount });
