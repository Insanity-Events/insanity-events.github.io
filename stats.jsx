// stats.jsx — page Statistiques (organisateurs et administrateurs)

function statKey(ev) {
  const base = ev.type === "pvp" && ev.zone ? ev.zone : ev.title;
  return ev.type + "|" + base.trim().toLowerCase();
}

function pct(n, d) {return d ? Math.round(n / d * 100) : null;}

function StatsPanel({ events, comptes }) {
  const today = window.todayISO();
  const [tri, setTri] = React.useState("popularite");
  const [triComptes, setTriComptes] = React.useState("presence");

  // ---- Événements regroupés (même titre, ou même zone en JcJ) ----
  const groupes = {};
  events.forEach((e) => {
    const k = statKey(e);
    const g = groupes[k] || (groupes[k] = { key: k, type: e.type, name: e.type === "pvp" && e.zone ? e.zone : e.title, all: [] });
    g.all.push(e);
  });
  const lignes = Object.values(groupes).map((g) => {
    const passes = g.all.filter((e) => e.date < today);
    const aVenir = g.all.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
    const base = passes.length ? passes : g.all;
    const participants = base.map((e) => window.rosterCounts(e).total);
    const moy = participants.length ? participants.reduce((a, b) => a + b, 0) / participants.length : 0;
    const remplissages = base.filter((e) => e.cap).map((e) => Math.min(1, window.rosterCounts(e).total / e.cap));
    const remplissage = remplissages.length ? Math.round(remplissages.reduce((a, b) => a + b, 0) / remplissages.length * 100) : null;
    const derniere = passes.map((e) => e.date).sort().pop() || null;
    return { ...g, fois: g.all.length, passes: passes.length, moy, remplissage, derniere, prochaine: aVenir[0] ? aVenir[0].date : null };
  });
  const triFns = {
    popularite: (a, b) => b.moy - a.moy || b.fois - a.fois,
    fois: (a, b) => b.fois - a.fois || b.moy - a.moy,
    derniere: (a, b) => (b.derniere || "").localeCompare(a.derniere || ""),
    ancien: (a, b) => (a.derniere || "9999").localeCompare(b.derniere || "9999"),
  };
  lignes.sort(triFns[tri]);
  const maxMoy = Math.max(1, ...lignes.map((l) => l.moy));

  // ---- Présence par compte (événements passés) ----
  const parCompte = {};
  comptes.forEach((c) => {parCompte[c.id] = { id: c.id, nom: c.nom, inscrits: 0, presents: 0, remplacants: 0, incertains: 0, absents: 0, derniere: null };});
  events.filter((e) => e.date < today).forEach((e) => e.signups.forEach((s) => {
    if (!s.compteId) return;
    const c = parCompte[s.compteId] || (parCompte[s.compteId] = { id: s.compteId, nom: s.compte || "?", inscrits: 0, presents: 0, remplacants: 0, incertains: 0, absents: 0, derniere: null });
    c.inscrits++;
    if (s.status === "absent") c.absents++;else
    if (s.bench) c.remplacants++;else
    if (s.status === "tentative") c.incertains++;else
    {c.presents++;if (!c.derniere || e.date > c.derniere) c.derniere = e.date;}
  }));
  const nbPasses = events.filter((e) => e.date < today).length;
  const listeComptes = Object.values(parCompte).map((c) => ({ ...c, taux: pct(c.presents, c.inscrits) }));
  const triC = {
    presence: (a, b) => (b.taux ?? -1) - (a.taux ?? -1) || b.presents - a.presents,
    participations: (a, b) => b.presents - a.presents || (b.taux ?? -1) - (a.taux ?? -1),
    nom: (a, b) => a.nom.localeCompare(b.nom),
  };
  listeComptes.sort(triC[triComptes]);

  return (
    <div className="stats">
      <section className="dash-card">
        <div className="stats-head">
          <h3 className="dash-title" style={{ margin: 0 }}>Popularité des événements</h3>
          <select className="inp stats-sort" value={tri} onChange={(e) => setTri(e.target.value)}>
            <option value="popularite">Trier : participants en moyenne</option>
            <option value="fois">Trier : nombre de fois proposé</option>
            <option value="derniere">Trier : proposé récemment</option>
            <option value="ancien">Trier : pas proposé depuis longtemps</option>
          </select>
        </div>
        <p className="admin-help">Les événements de même titre (ou de même zone en JcJ) sont regroupés. Les moyennes portent sur les éditions passées, ou sur celles à venir s'il n'y en a pas encore eu. Seuls les titulaires « Présent » ou « Incertain » comptent comme participants.</p>
        {lignes.length === 0 ? <div className="org-empty">Aucun événement pour le moment.</div> :
        <div className="admin-table">
            <div className="at-row at-head st-row"><span>Événement</span><span>Participants (moy.)</span><span>Remplissage</span><span>Proposé</span><span>Dernière fois</span><span>Prochaine</span></div>
            {lignes.map((l) =>
          <div key={l.key} className="at-row st-row">
                <span className="at-name st-name"><window.TypeTag type={l.type} small /> {l.name}</span>
                <span className="st-bar"><span className="cls-bar-track"><span className="cls-bar-fill" style={{ width: l.moy / maxMoy * 100 + "%", background: window.EVENT_TYPES[l.type] ? window.EVENT_TYPES[l.type].color : "var(--gold)" }}></span></span><span className="cls-bar-n">{l.moy.toFixed(1).replace(".", ",")}</span></span>
                <span className="at-num">{l.remplissage == null ? "—" : l.remplissage + " %"}</span>
                <span className="at-num">{l.fois} fois{l.passes !== l.fois ? ` (${l.passes} passé${l.passes > 1 ? "s" : ""})` : ""}</span>
                <span className="at-date">{l.derniere ? window.fmtLong(l.derniere) : "jamais encore"}</span>
                <span className="at-date">{l.prochaine ? window.fmtShort(l.prochaine) : "—"}</span>
              </div>
          )}
          </div>
        }
      </section>

      <section className="dash-card">
        <div className="stats-head">
          <h3 className="dash-title" style={{ margin: 0 }}>Présence par compte</h3>
          <select className="inp stats-sort" value={triComptes} onChange={(e) => setTriComptes(e.target.value)}>
            <option value="presence">Trier : taux de présence</option>
            <option value="participations">Trier : nombre de participations</option>
            <option value="nom">Trier : nom</option>
          </select>
        </div>
        <p className="admin-help">Calculé sur les {nbPasses} événement{nbPasses > 1 ? "s" : ""} passé{nbPasses > 1 ? "s" : ""}, tous personnages du compte confondus. Taux = participations comme titulaire « Présent » / inscriptions. Pour refléter la présence réelle, corrige les statuts après l'événement dans Administration → Inscriptions.</p>
        {listeComptes.length === 0 ? <div className="org-empty">Aucun compte.</div> :
        <div className="admin-table">
            <div className="at-row at-head sc-row"><span>Compte</span><span>Présence</span><span>Présent</span><span>Incertain</span><span>Remplaçant</span><span>Absent</span><span>Dernière participation</span></div>
            {listeComptes.map((c) =>
          <div key={c.id} className="at-row sc-row">
                <span className="at-name">{c.nom}</span>
                <span className="st-bar">
                  <span className="cls-bar-track"><span className="cls-bar-fill" style={{ width: (c.taux || 0) + "%", background: c.taux == null ? "transparent" : c.taux >= 75 ? "#3FB950" : c.taux >= 50 ? "#D9A406" : "#E5484D" }}></span></span>
                  <span className="cls-bar-n">{c.taux == null ? "—" : c.taux + " %"}</span>
                </span>
                <span className="at-num">{c.presents}</span>
                <span className="at-num">{c.incertains}</span>
                <span className="at-num">{c.remplacants}</span>
                <span className="at-num">{c.absents}</span>
                <span className="at-date">{c.derniere ? window.fmtLong(c.derniere) : "—"}</span>
              </div>
          )}
          </div>
        }
      </section>
    </div>);

}

Object.assign(window, { StatsPanel });
