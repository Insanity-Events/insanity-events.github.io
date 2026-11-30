// Page d'inscription sans compte, ouverte par un lien unique « ?inscription=… ».
// La personne ne voit que l'événement du lien et le nombre d'inscrits.

function PublicSignup({ token, api }) {
  const LS_KEY = "wow_inscriptions_lien"; // [{id, cle}] : indépendant du lien, qui peut être renouvelé
  const [site, setSite] = React.useState(null);
  const [event, setEvent] = React.useState(null);
  const [mine, setMine] = React.useState(null); // inscription faite depuis ce navigateur
  const [err, setErr] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [editing, setEditing] = React.useState(false);
  const [done, setDone] = React.useState("");

  function all() {try {const a = JSON.parse(localStorage.getItem(LS_KEY) || "[]");return Array.isArray(a) ? a : [];} catch (e) {return [];}}
  function store(a) {try {localStorage.setItem(LS_KEY, JSON.stringify(a.slice(-30)));} catch (e) {}}
  function cleOf(id) {const x = all().find((e) => e.id === id);return x ? x.cle : undefined;}
  function remember(id, cle) {store([...all().filter((e) => e.id !== id), { id, cle }]);}
  function forget(id) {store(all().filter((e) => e.id !== id));}

  async function load() {
    try {
      const d = await api("evenementParLien", { lien: token, mes: all() });
      setSite(d.site);setEvent(d.event);setMine(d.inscription || null);
    } catch (ex) {setErr(ex.message);}
  }
  React.useEffect(() => {load();}, []);
  React.useEffect(() => {if (site && site.nom) document.title = site.nom + " — Inscription";}, [site]);

  async function submit(v) {
    setBusy(true);
    try {
      const d = await api("inscrireParLien", {
        lien: token, inscriptionId: mine ? mine.id : undefined, cle: mine ? cleOf(mine.id) : undefined,
        statut: v.status, commentaire: v.comment,
        joueur: { name: v.name, realm: v.realm, faction: v.faction, cls: v.cls, spec: v.spec, role: v.role }
      });
      remember(d.inscription.id, d.inscription.cle);
      setEvent(d.event);setMine(d.inscription);setEditing(false);
      setDone(mine ? "Ton inscription est modifiée." : "Tu es inscrit ! L'organisateur te verra dans le roster.");
    } finally {setBusy(false);}
  }

  async function withdraw() {
    if (!confirm("Retirer ton inscription ?")) return;
    setBusy(true);
    try {
      const d = await api("desinscrireParLien", { lien: token, inscriptionId: mine.id, cle: cleOf(mine.id) });
      forget(mine.id);setMine(null);setEvent(d.event);setDone("Ton inscription est retirée.");
    } catch (ex) {setErr(ex.message);} finally
    {setBusy(false);}
  }

  const type = event ? window.EVENT_TYPES[event.type] : null;
  const st = mine ? window.STATUSES[mine.status] : null;
  const blank = { name: "", realm: "", faction: event && event.faction || "Alliance", cls: "", spec: "", status: "confirmed", comment: "" };

  return (
    <div className="app public-page">
      <header className="topbar">
        <div className="brand">
          <span className="brand-sigil">⚔</span>
          <div className="brand-text">
            <div className="brand-name" style={{ fontFamily: "\"Hanken Grotesk\"" }}>{site ? site.nom : "…"}</div>
            <div className="brand-sub">Inscription à un événement</div>
          </div>
        </div>
      </header>
      <main className="public-main">
        {err ?
        <div className="gate-card">
            <h1 className="gate-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>Lien indisponible</h1>
            <p className="gate-text">{err}</p>
            <p className="gate-text">Demande un nouveau lien à l'organisateur de l'événement.</p>
          </div> :
        !event ? <div className="loading">Chargement…</div> :
        <div className="public-card">
            <div className="pub-head">
              {type && <span className="type-tag" style={{ color: type.color, borderColor: type.color + "66" }}>{type.label}</span>}
              <h1 className="dh-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>{event.title}</h1>
              <div className="dh-date">{window.fmtLong(event.date)} · {window.fmtHours(event)}</div>
              <div className="pub-facts">
                {event.zone && <span>{event.zone}{event.difficulty ? " · " + event.difficulty : ""}</span>}
                {event.faction && <span>Réservé à la faction {event.faction}</span>}
                {event.ilvl > 0 && <span>ilvl {event.ilvl} requis</span>}
                <span>{event.count} inscrit{event.count > 1 ? "s" : ""}{event.cap > 0 ? " · " + event.cap + " places" : ""}</span>
              </div>
              {event.description && <p className="pub-desc">{event.description}</p>}
            </div>

            {done && <div className="form-ok">{done}</div>}

            {event.past ? <div className="org-empty">Cet événement est terminé : les inscriptions sont fermées.</div> :
          mine && !editing ?
          <div className="pub-mine">
                <div className="pub-mine-title">Ton inscription</div>
                <div className="pub-mine-row">
                  <window.ClassDot cls={mine.cls} />
                  <strong style={{ color: window.CLASSES[mine.cls] ? window.CLASSES[mine.cls].color : undefined }}>{mine.name}</strong>
                  <span className="muted">{mine.realm ? mine.realm + " · " : ""}{mine.faction} · {mine.spec}</span>
                  {st && <span className="pub-status" style={{ color: st.color }}>{st.label}</span>}
                </div>
                {mine.comment && <div className="muted">« {mine.comment} »</div>}
                <div className="modal-actions">
                  <button type="button" className="oi-btn danger" disabled={busy} onClick={withdraw}>Me désinscrire</button>
                  <button type="button" className="btn-primary" onClick={() => {setDone("");setEditing(true);}}>Modifier</button>
                </div>
                <p className="admin-help">Ton inscription est mémorisée sur cet appareil : reviens sur ce lien pour la modifier.</p>
              </div> :

          <window.ManualPlayerForm event={event} busy={busy} key={mine ? mine.id : "new"}
          initial={mine ? { ...mine } : blank}
          onSave={submit} onCancel={mine ? () => setEditing(false) : null}
          intro="Pas besoin de compte : indique le personnage avec lequel tu viens."
          commentPlaceholder="Ex : j'arrive vers 21h15, je peux tank si besoin…"
          submitLabel={mine ? "Enregistrer" : "M'inscrire"} />
          }
          </div>
        }
        <p className="pub-foot">Tu as un compte ? <a href={location.pathname}>Ouvre le site</a> pour voir tout le planning.</p>
      </main>
    </div>);
}

Object.assign(window, { PublicSignup });
