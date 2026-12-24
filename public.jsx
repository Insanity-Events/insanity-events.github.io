// Page ouverte par le lien unique d'un événement (« ?inscription=… »).
// Même vue que l'Espace membre pour CET événement (roster, inscrits, remplaçants…),
// sans navigation vers les autres événements ni organisation. Pas de compte : on s'inscrit
// avec un personnage saisi à la main ; les inscriptions faites depuis ce navigateur sont
// mémorisées ({id, cle}) pour pouvoir les modifier ou les retirer.

const LS_LIEN = "wow_inscriptions_lien";
function lienAll() {try {const a = JSON.parse(localStorage.getItem(LS_LIEN) || "[]");return Array.isArray(a) ? a : [];} catch (e) {return [];}}
function lienStore(a) {try {localStorage.setItem(LS_LIEN, JSON.stringify(a.slice(-50)));} catch (e) {}}
function lienCle(id) {const x = lienAll().find((e) => e.id === id);return x ? x.cle : undefined;}

function PublicSignup({ token, api, style, className }) {
  const [site, setSite] = React.useState(null);
  const [event, setEvent] = React.useState(null);
  const [err, setErr] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [globals, setGlobals] = React.useState([]);
  const [article, setArticle] = React.useState(null);

  function apply(d) {
    if (d.site) setSite(d.site);
    if (d.catalogue) window.applyCatalogue(d.catalogue);
    if (d.event) setEvent(d.event);
    if (d.globals) setGlobals(d.globals);
  }
  async function load() {
    try {apply(await api("evenementParLien", { lien: token, mes: lienAll() }));setErr("");} catch (ex) {setErr(ex.message);}
  }
  React.useEffect(() => {
    if (window.trackView) window.trackView("lien");
    load();
    const id = setInterval(() => {if (!document.hidden) load();}, 60000);
    return () => clearInterval(id);
  }, []);
  React.useEffect(() => {if (site && site.nom && event) document.title = event.title + " — " + site.nom;}, [site, event]);

  async function call(action, payload) {
    setBusy(true);
    try {
      const d = await api(action, { lien: token, mes: lienAll(), ...payload });
      if (d.inscription) lienStore([...lienAll().filter((e) => e.id !== d.inscription.id), d.inscription]);
      apply(d);
      return d;
    } finally {setBusy(false);}
  }
  const actions = {
    save: (v, id) => call("inscrireParLien", {
      inscriptionId: id, cle: id ? lienCle(id) : undefined, statut: v.status, commentaire: v.comment,
      ilvl: v.ilvl === "" || v.ilvl == null ? "" : Number(v.ilvl),
      joueur: { name: v.name, realm: v.realm, faction: v.faction, cls: v.cls, spec: v.spec, role: v.role, level: v.level || "" }
    }),
    remove: async (id) => {
      await call("desinscrireParLien", { inscriptionId: id, cle: lienCle(id) });
      lienStore(lienAll().filter((e) => e.id !== id));
    }
  };

  return (
    <div className={"app public-page " + (className || "")} style={style}>
      <header className="topbar">
        <div className="brand">
          <span className="brand-sigil">⚔</span>
          <div className="brand-text">
            <div className="brand-name" style={{ fontFamily: "\"Hanken Grotesk\"" }}>{site ? site.nom : "…"}</div>
            {site && site.sousTitre && <div className="brand-sub">{site.sousTitre}</div>}
          </div>
        </div>
        {globals.length > 0 && <window.GlobalBanner items={globals} onOpen={setArticle} />}
        <div style={{ marginLeft: "auto" }}></div>
        <a className="reset-btn login-btn" href={location.pathname}>Créer un compte / Se connecter</a>
      </header>
      {err && event && <div className="banner-err">{err} <button className="oi-btn" onClick={load}>Réessayer</button></div>}
      {err && !event ?
      <main className="gate">
          <div className="gate-card">
            <h1 className="gate-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>Lien indisponible</h1>
            <p className="gate-text">{err}</p>
            <p className="gate-text">Demande un nouveau lien à l'organisateur de l'événement.</p>
          </div>
        </main> :
      !event ? <div className="loading">Chargement…</div> :
      article ?
      <main className="organizer-main article-main">
          <window.ArticleView article={article} onBack={() => setArticle(null)} backLabel="← Retour à l'événement" />
        </main> :
      <main className="public-main">
          <window.EventDetail event={event} me={null} busy={busy} loadActivity={() => api("activiteEvenement", { lien: token })}
        signupPanel={<LinkSignupPanel event={event} busy={busy} actions={actions} />} />
        </main>
      }
    </div>);
}

// Panneau d'inscription du visiteur : ses inscriptions (comme « Mes inscriptions ») + formulaire.
function LinkSignupPanel({ event, busy, actions }) {
  const [editId, setEditId] = React.useState(null);
  const [msg, setMsg] = React.useState("");
  const [err, setErr] = React.useState("");
  const mine = event.signups.filter((s) => s.mine);
  const editing = mine.find((s) => s.id === editId) || null;
  const isPvp = event.type === "pvp";
  const benchRank = (s) => event.signups.filter((x) => x.bench && (!isPvp || x.faction === s.faction)).findIndex((x) => x.id === s.id) + 1;
  const blank = { name: "", realm: "", faction: event.faction || "Alliance", cls: "", spec: "", status: "confirmed", comment: "", ilvl: "" };
  const initial = editing ?
  { name: editing.pseudo, realm: editing.realm, faction: editing.faction, cls: editing.cls, spec: editing.spec, status: editing.status, comment: editing.comment || "", ilvl: editing.ilvl ? String(editing.ilvl) : "" } :
  blank;
  const title = editing ? "Modifier l'inscription de " + editing.pseudo : mine.length ? "Inscrire un autre personnage" : "S'inscrire à l'événement";

  async function save(v) {
    setMsg("");
    await actions.save(v, editing ? editing.id : undefined);
    setMsg(editing ? "Inscription modifiée." : "Tu es inscrit !");
    setEditId(null);
  }
  async function withdraw(s) {
    setErr("");setMsg("");
    if (!confirm("Retirer " + s.pseudo + " de l'événement ?")) return;
    try {await actions.remove(s.id);if (editId === s.id) setEditId(null);} catch (ex) {setErr(ex.message);}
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
                    <window.ClassDot cls={s.cls} /><strong style={{ color: col }}>{s.pseudo}</strong>
                    <span className="ms-spec">{window.ROLES[s.role] ? window.ROLES[s.role].glyph : ""} {s.spec}</span>
                  </div>
                  <div className="ms-line ms-sub">
                    <span style={{ color: st ? st.color : undefined }}>{st ? st.label : s.status}</span>
                    {s.bench && <span className="ms-bench">remplaçant n° {benchRank(s)}</span>}
                    {s.resa && <span className="ms-resa">🔒 place réservée · groupe {s.group}</span>}
                    {s.comment && <span className="ms-comment">« {s.comment} »</span>}
                  </div>
                </div>
                {!event.past && <button type="button" className="oi-btn" onClick={() => {setMsg("");setEditId(editId === s.id ? null : s.id);}}>{editId === s.id ? "Annuler" : "Modifier"}</button>}
                <button type="button" className="oi-btn danger" disabled={busy} onClick={() => withdraw(s)}>Retirer</button>
              </div>);
        })}
          {mine.some((s) => s.bench) && <div className="ms-hint">Un remplaçant passe titulaire automatiquement dès qu'une place se libère.</div>}
          <div className="ms-hint">Tes inscriptions sont mémorisées sur cet appareil : reviens sur ce lien pour les modifier.</div>
        </div>
      }
      {msg && <div className="form-ok">{msg}</div>}
      {err && <div className="form-err">{err}</div>}
      {event.cancelled ? <div className="org-empty">Cet événement est annulé.</div> :
      event.past || event.ended ? <div className="org-empty">Cet événement est terminé : les inscriptions sont fermées.</div> :
      <div className="signup">
          <div className="su-head"><span className="su-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>{title}</span></div>
          <window.ManualPlayerForm key={event.id + "|" + (editing ? editing.id : "new" + mine.length)} event={event} busy={busy}
        initial={initial} onSave={save} onCancel={editing ? () => setEditId(null) : null}
        intro={editing || mine.length ? null : "Pas besoin de compte : indique le personnage avec lequel tu viens."}
        commentPlaceholder="Ex : j'arrive vers 21h15, je peux tank si besoin…"
        submitLabel={editing ? "Enregistrer" : "Confirmer l'inscription"} />
        </div>
      }
    </div>);
}

Object.assign(window, { PublicSignup });
