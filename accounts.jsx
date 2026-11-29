// accounts.jsx — compte joueur, personnages, administration des rôles

const ROLE_LABELS = { membre: "Membre", organisateur: "Organisateur", admin: "Administrateur" };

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

// ---- Création de compte / connexion ----
const LS_HAS_ACCOUNT = "wow_has_account_v1";
function hasHadAccount() {try {return !!localStorage.getItem(LS_HAS_ACCOUNT);} catch (e) {return false;}}
function markHasAccount() {try {localStorage.setItem(LS_HAS_ACCOUNT, "1");} catch (e) {}}

function AuthBox({ onAuth, busy, intro }) {
  const [mode, setMode] = React.useState(() => hasHadAccount() ? "connexion" : "creer");
  const [nom, setNom] = React.useState("");
  const [code, setCode] = React.useState("");
  const [err, setErr] = React.useState("");

  async function submit(e) {
    e.preventDefault();
    if (nom.trim().length < 2) return setErr("Indique un nom de compte (2 caractères minimum).");
    if (code.length < 4) return setErr("Le code secret doit faire au moins 4 caractères.");
    setErr("");
    try {await onAuth(mode, nom.trim(), code);} catch (ex) {setErr(ex.message);}
  }

  return (
    <form className="authbox" onSubmit={submit}>
      {intro && <p className="auth-intro">{intro}</p>}
      <div className="seg" style={{ marginBottom: 16 }}>
        <button type="button" className={"seg-btn" + (mode === "creer" ? " on" : "")} onClick={() => setMode("creer")}>Nouveau compte</button>
        <button type="button" className={"seg-btn" + (mode === "connexion" ? " on" : "")} onClick={() => setMode("connexion")}>J'ai déjà un compte</button>
      </div>
      <label className="field">
        <span className="field-label">Nom de compte</span>
        <input className="inp" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex : ton BattleTag ou ton pseudo Discord" maxLength={24} autoComplete="username" />
      </label>
      <label className="field">
        <span className="field-label">Code secret</span>
        <input className="inp" type="password" value={code} onChange={(e) => setCode(e.target.value)} placeholder="4 caractères minimum" maxLength={64}
        autoComplete={mode === "creer" ? "new-password" : "current-password"} />
      </label>
      <p className="auth-hint">
        {mode === "creer" ?
        "Une seule fois : ce navigateur se souviendra de toi. Le code sert seulement si tu changes d'appareil." :
        "Utilise le nom et le code choisis à la création du compte."}
      </p>
      {err && <div className="form-err">{err}</div>}
      <button type="submit" className="btn-primary" disabled={busy}>{busy ? "Patiente…" : mode === "creer" ? "Créer mon compte" : "Me connecter"}</button>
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
      <label className="field">
        <span className="field-label">Nom du personnage</span>
        <input className="inp" value={v.name} onChange={(e) => set({ name: e.target.value })} placeholder="Nom en jeu" maxLength={24} />
      </label>
      <div className="field">
        <span className="field-label">Faction</span>
        <div className="seg">
          {["Alliance", "Horde"].map((f) =>
          <button type="button" key={f} className={"seg-btn" + (v.faction === f ? " on" : "")}
          onClick={() => set({ faction: f, race: window.RACES[f].includes(v.race) || window.RACES.Neutre.includes(v.race) ? v.race : "" })}>{f}</button>
          )}
        </div>
      </div>
      <label className="field">
        <span className="field-label">Race</span>
        <select className="inp" value={v.race} onChange={(e) => set({ race: e.target.value })}>
          <option value="">— Choisir —</option>
          {raceOptions.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </label>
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
    </>);

}

function SpecPicker({ cls, value, onChange }) {
  const c = window.CLASSES[cls];
  if (!c) return null;
  return (
    <div className="spec-row">
      {c.specs.map((s) =>
      <button type="button" key={s.name} className={"spec-pill" + (value === s.name ? " on" : "")} onClick={() => onChange(s.name)}>
          <span className="spec-role" style={{ color: window.ROLES[s.role].color }}>{window.ROLES[s.role].glyph}</span>
          {s.name}
        </button>
      )}
    </div>);

}

function validateCharacter(c) {
  if (!c.name.trim() || c.name.trim().length < 2) return "Indique le nom du personnage.";
  if (!c.race) return "Choisis une race.";
  if (!c.cls) return "Choisis une classe.";
  if (!c.spec) return "Choisis une spécialisation.";
  return "";
}

function emptyCharacter() {return { name: "", faction: "Alliance", race: "", cls: "", spec: "" };}

// ---- Fenêtre « Mon compte » : personnages + déconnexion ----
function AccountModal({ me, busy, onClose, onSaveChar, onDeleteChar, onLogout, onChangeCode }) {
  const [edit, setEdit] = React.useState(null); // null | personnage en cours d'édition
  const [err, setErr] = React.useState("");
  const [pwd, setPwd] = React.useState(null); // null | {ancien, nouveau}
  const [pwdMsg, setPwdMsg] = React.useState("");

  async function savePwd(e) {
    e.preventDefault();
    if (pwd.nouveau.length < 4) return setPwdMsg("Le nouveau code doit faire au moins 4 caractères.");
    try {await onChangeCode(pwd.ancien, pwd.nouveau);setPwd(null);setPwdMsg("Code modifié.");} catch (ex) {setPwdMsg(ex.message);}
  }

  async function save(e) {
    e.preventDefault();
    const m = validateCharacter(edit);
    if (m) return setErr(m);
    setErr("");
    try {await onSaveChar(edit);setEdit(null);} catch (ex) {setErr(ex.message);}
  }

  return (
    <Modal title={edit ? edit.id ? "Modifier le personnage" : "Nouveau personnage" : "Mon compte"} onClose={onClose}>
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
            <button className="oi-btn" onClick={onLogout}>Se déconnecter</button>
          </div>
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
                    <div className="ci-name" style={{ color: col }}>{c.name}</div>
                    <div className="ci-meta">{c.race} · {c.cls} · {c.spec} · {c.faction}</div>
                  </div>
                  <button className="oi-btn" onClick={() => setEdit({ ...c })}>Modifier</button>
                  <button className="oi-btn danger" disabled={busy}
                onClick={() => {if (confirm("Supprimer « " + c.name + " » ? Ses inscriptions seront retirées.")) onDeleteChar(c.id).catch((ex) => setErr(ex.message));}}>Suppr.</button>
                </div>);

          })}
          </div>
          {err && <div className="form-err" style={{ marginTop: 12 }}>{err}</div>}

          <div className="acc-section-head" style={{ marginTop: 22 }}>
            <span className="field-label">Code secret</span>
            {!pwd && <button className="oi-btn" onClick={() => {setPwd({ ancien: "", nouveau: "" });setPwdMsg("");}}>Changer mon code</button>}
          </div>
          {pwd &&
        <form onSubmit={savePwd}>
              <div className="field-row">
                <label className="field">
                  <span className="field-label">Code actuel (ou temporaire)</span>
                  <input className="inp" type="password" value={pwd.ancien} onChange={(e) => setPwd({ ...pwd, ancien: e.target.value })} autoComplete="current-password" />
                </label>
                <label className="field">
                  <span className="field-label">Nouveau code</span>
                  <input className="inp" type="password" value={pwd.nouveau} onChange={(e) => setPwd({ ...pwd, nouveau: e.target.value })} autoComplete="new-password" />
                </label>
              </div>
              <div className="modal-actions">
                <button type="button" className="oi-btn" onClick={() => {setPwd(null);setPwdMsg("");}}>Annuler</button>
                <button type="submit" className="btn-primary" disabled={busy}>Enregistrer</button>
              </div>
            </form>
        }
          {pwdMsg && <div className={pwdMsg === "Code modifié." ? "form-ok" : "form-err"} style={{ marginTop: 10 }}>{pwdMsg}</div>}
        </>
      }
    </Modal>);

}

Object.assign(window, { Modal, AuthBox, CharacterFields, SpecPicker, validateCharacter, emptyCharacter, AccountModal, ROLE_LABELS, markHasAccount });
