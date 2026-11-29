// stats.jsx — page Statistiques (organisateurs et administrateurs)

// Clé de regroupement : même type + même titre (ou même zone en JcJ)
function statKey(ev) {
  const base = ev.zone ? ev.zone : ev.title || "";
  return ev.type + "|" + base.trim().toLowerCase() + "|" + (ev.difficulty || "").toLowerCase();
}
function statName(ev) {return ev.zone ? ev.zone + (ev.difficulty ? " — " + ev.difficulty : "") : ev.title;}
function pct(n, d) {return d ? Math.round(n / d * 100) : null;}
function daysBetween(a, b) {return Math.round((window.parseISO(b) - window.parseISO(a)) / 86400000);}
function fmtNum(x, d = 1) {return x.toFixed(d).replace(".", ",");}
function freqLabel(days) {
  if (days == null) return "—";
  if (days < 1) return "plusieurs fois par jour";
  if (days <= 1.5) return "tous les jours";
  if (days < 13) return "tous les " + Math.round(days) + " jours";
  if (days < 45) return "toutes les " + Math.round(days / 7) + " semaines";
  return "tous les " + Math.round(days / 30) + " mois";
}

// Participation : titulaire « Présent » sur un événement passé
function tallyParticipation(map, key, init, s, date) {
  const c = map[key] || (map[key] = { ...init, inscrits: 0, presents: 0, remplacants: 0, incertains: 0, absents: 0, derniere: null });
  c.inscrits++;
  if (s.status === "absent") c.absents++;else
  if (s.bench) c.remplacants++;else
  if (s.status === "tentative") c.incertains++;else
  {c.presents++;if (!c.derniere || date > c.derniere) c.derniere = date;}
}

function StatsPanel({ events, comptes }) {
  const today = window.todayISO();
  const [tri, setTri] = React.useState("fois");
  const [triComptes, setTriComptes] = React.useState("presence");
  const [triPersos, setTriPersos] = React.useState("presence");
  const passes = events.filter((e) => e.date < today);
  const totalInscrits = (e) => e.signups.length;

  // ---- Événements regroupés ----
  const groupes = {};
  events.forEach((e) => {
    const k = statKey(e);
    (groupes[k] || (groupes[k] = { key: k, type: e.type, name: statName(e), all: [] })).all.push(e);
  });
  const lignes = Object.values(groupes).map((g) => {
    const gp = g.all.filter((e) => e.date < today);
    const aVenir = g.all.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
    const base = gp.length ? gp : g.all;
    const moy = base.reduce((a, e) => a + window.rosterCounts(e).total, 0) / base.length;
    const moyInscrits = base.reduce((a, e) => a + totalInscrits(e), 0) / base.length;
    const remplissages = base.filter((e) => e.cap).map((e) => Math.min(1, window.rosterCounts(e).total / e.cap));
    const remplissage = remplissages.length ? Math.round(remplissages.reduce((a, b) => a + b, 0) / remplissages.length * 100) : null;
    const dates = g.all.map((e) => e.date).sort();
    const intervalle = dates.length > 1 ? daysBetween(dates[0], dates[dates.length - 1]) / (dates.length - 1) : null;
    return { ...g, fois: g.all.length, passes: gp.length, moy, moyInscrits, remplissage, intervalle,
      derniere: gp.map((e) => e.date).sort().pop() || null, prochaine: aVenir[0] ? aVenir[0].date : null };
  });
  const triFns = {
    fois: (a, b) => b.fois - a.fois || b.moy - a.moy,
    popularite: (a, b) => b.moy - a.moy || b.fois - a.fois,
    inscrits: (a, b) => b.moyInscrits - a.moyInscrits,
    derniere: (a, b) => (b.derniere || "").localeCompare(a.derniere || ""),
    ancien: (a, b) => (a.derniere || "9999").localeCompare(b.derniere || "9999"),
  };
  lignes.sort(triFns[tri]);
  const maxMoy = Math.max(1, ...lignes.map((l) => l.moy));

  // ---- Synthèse ----
  const parFois = [...lignes].sort((a, b) => b.fois - a.fois || b.moy - a.moy);
  const plus = parFois[0];
  const moins = parFois.length > 1 ? [...lignes].sort((a, b) => a.fois - b.fois || a.moy - b.moy)[0] : null;
  const moyInscritsGlobal = events.length ? events.reduce((a, e) => a + totalInscrits(e), 0) / events.length : 0;
  const il90 = window.isoDate(new Date(Date.now() - 90 * 86400000));
  const recents = events.filter((e) => e.date >= il90 && e.date < today).length;
  const parMois = recents / 3;
  const datesToutes = events.map((e) => e.date).sort();
  const intervalleGlobal = datesToutes.length > 1 ? daysBetween(datesToutes[0], datesToutes[datesToutes.length - 1]) / (datesToutes.length - 1) : null;

  const types = Object.keys(window.EVENT_TYPES).map((t) => {
    const evs = events.filter((e) => e.type === t);
    const p = evs.filter((e) => e.date < today).sort((a, b) => b.date.localeCompare(a.date))[0];
    const n = evs.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
    return { t, total: evs.length, dernier: p, prochain: n };
  });

  // ---- Participation par compte et par personnage (événements passés) ----
  const parCompte = {};
  comptes.forEach((c) => {parCompte[c.id] = { id: c.id, nom: c.nom, inscrits: 0, presents: 0, remplacants: 0, incertains: 0, absents: 0, derniere: null };});
  const parPerso = {};
  // Un compte peut inscrire plusieurs personnages au même événement : pour le taux par compte,
  // on ne garde que sa meilleure inscription de l'événement (titulaire présent > incertain > remplaçant > absent).
  const rang = (s) => s.status === "absent" ? 0 : s.bench ? 1 : s.status === "tentative" ? 2 : 3;
  passes.forEach((e) => {
    const meilleure = {};
    e.signups.forEach((s) => {
      tallyParticipation(parPerso, s.charId, { id: s.charId, nom: s.pseudo, realm: s.realm, cls: s.cls, compte: s.compte || "" }, s, e.date);
      if (s.compteId && (!meilleure[s.compteId] || rang(s) > rang(meilleure[s.compteId]))) meilleure[s.compteId] = s;
    });
    Object.values(meilleure).forEach((s) => tallyParticipation(parCompte, s.compteId, { id: s.compteId, nom: s.compte || "?" }, s, e.date));
  });
  const triP = {
    presence: (a, b) => (b.taux ?? -1) - (a.taux ?? -1) || b.presents - a.presents,
    participations: (a, b) => b.presents - a.presents || (b.taux ?? -1) - (a.taux ?? -1),
    nom: (a, b) => a.nom.localeCompare(b.nom),
  };
  const listeComptes = Object.values(parCompte).map((c) => ({ ...c, taux: pct(c.presents, c.inscrits) })).sort(triP[triComptes]);
  const listePersos = Object.values(parPerso).map((c) => ({ ...c, taux: pct(c.presents, c.inscrits) })).sort(triP[triPersos]);

  const sortSelect = (value, set) =>
  <select className="inp stats-sort" value={value} onChange={(e) => set(e.target.value)}>
      <option value="presence">Trier : taux de participation</option>
      <option value="participations">Trier : nombre de participations</option>
      <option value="nom">Trier : nom</option>
    </select>;


  const rateBar = (taux) =>
  <span className="st-bar">
      <span className="cls-bar-track"><span className="cls-bar-fill" style={{ width: (taux || 0) + "%", background: taux == null ? "transparent" : taux >= 75 ? "#3FB950" : taux >= 50 ? "#D9A406" : "#E5484D" }}></span></span>
      <span className="cls-bar-n">{taux == null ? "—" : taux + " %"}</span>
    </span>;


  return (
    <div className="stats">
      <div className="stat-grid">
        <div className="stat-tile">
          <span className="stat-label">Événement le plus organisé</span>
          <span className="stat-value sm">{plus ? plus.name : "—"}</span>
          {plus && <span className="stat-sub">{plus.fois} fois · {window.EVENT_TYPES[plus.type].label}</span>}
        </div>
        <div className="stat-tile">
          <span className="stat-label">Événement le moins organisé</span>
          <span className="stat-value sm">{moins ? moins.name : "—"}</span>
          {moins && <span className="stat-sub">{moins.fois} fois · {window.EVENT_TYPES[moins.type].label}</span>}
        </div>
        <div className="stat-tile">
          <span className="stat-label">Fréquence d'organisation</span>
          <span className="stat-value">{fmtNum(parMois)}<small> / mois</small></span>
          <span className="stat-sub">sur les 90 derniers jours · en moyenne {freqLabel(intervalleGlobal)}</span>
        </div>
        <div className="stat-tile">
          <span className="stat-label">Inscrits par événement</span>
          <span className="stat-value">{fmtNum(moyInscritsGlobal)}</span>
          <span className="stat-sub">en moyenne, tous statuts confondus</span>
        </div>
      </div>

      <section className="dash-card">
        <h3 className="dash-title">Dernier événement organisé par type</h3>
        <div className="type-last">
          {types.map(({ t, total, dernier, prochain }) => {
            const def = window.EVENT_TYPES[t];
            return (
              <div key={t} className="type-last-item" style={{ borderColor: def.color + "55" }}>
                <window.TypeTag type={t} />
                <div className="tl-date">{dernier ? window.fmtLong(dernier.date) : "jamais encore"}</div>
                <div className="tl-sub">{dernier ? dernier.title + " · il y a " + daysBetween(dernier.date, today) + " j" : ""}</div>
                <div className="tl-sub">{total} au total{prochain ? " · prochain le " + window.fmtShort(prochain.date) : ""}</div>
              </div>);
          })}
        </div>
      </section>

      <section className="dash-card">
        <div className="stats-head">
          <h3 className="dash-title" style={{ margin: 0 }}>Événements</h3>
          <select className="inp stats-sort" value={tri} onChange={(e) => setTri(e.target.value)}>
            <option value="fois">Trier : le plus organisé</option>
            <option value="popularite">Trier : participants en moyenne</option>
            <option value="inscrits">Trier : inscrits en moyenne</option>
            <option value="derniere">Trier : organisé récemment</option>
            <option value="ancien">Trier : pas organisé depuis longtemps</option>
          </select>
        </div>
        <p className="admin-help">Les événements de même titre (ou de même zone en JcJ) sont regroupés. Moyennes calculées sur les éditions passées (ou à venir s'il n'y en a pas encore eu). Participants = titulaires « Présent » ou « Incertain » ; inscrits = tous statuts confondus.</p>
        {lignes.length === 0 ? <div className="org-empty">Aucun événement pour le moment.</div> :
        <div className="admin-table">
            <div className="at-row at-head st-row"><span>Événement</span><span>Participants (moy.)</span><span>Inscrits (moy.)</span><span>Remplissage</span><span>Organisé</span><span>Fréquence</span><span>Dernière fois</span><span>Prochaine</span></div>
            {lignes.map((l) =>
          <div key={l.key} className="at-row st-row">
                <span className="at-name st-name"><window.TypeTag type={l.type} small /> {l.name}</span>
                <span className="st-bar"><span className="cls-bar-track"><span className="cls-bar-fill" style={{ width: l.moy / maxMoy * 100 + "%", background: window.EVENT_TYPES[l.type] ? window.EVENT_TYPES[l.type].color : "var(--gold)" }}></span></span><span className="cls-bar-n">{fmtNum(l.moy)}</span></span>
                <span className="at-num">{fmtNum(l.moyInscrits)}</span>
                <span className="at-num">{l.remplissage == null ? "—" : l.remplissage + " %"}</span>
                <span className="at-num">{l.fois} fois{l.passes !== l.fois ? ` (${l.passes} passé${l.passes > 1 ? "s" : ""})` : ""}</span>
                <span className="at-num">{freqLabel(l.intervalle)}</span>
                <span className="at-date">{l.derniere ? window.fmtShort(l.derniere) : "jamais"}</span>
                <span className="at-date">{l.prochaine ? window.fmtShort(l.prochaine) : "—"}</span>
              </div>
          )}
          </div>
        }
      </section>

      <section className="dash-card">
        <div className="stats-head">
          <h3 className="dash-title" style={{ margin: 0 }}>Taux de participation par compte</h3>
          {sortSelect(triComptes, setTriComptes)}
        </div>
        <p className="admin-help">Sur les {passes.length} événement{passes.length > 1 ? "s" : ""} passé{passes.length > 1 ? "s" : ""}, tous personnages du compte confondus (une seule participation par événement). Taux = participations comme titulaire « Présent » / inscriptions. Pour refléter la présence réelle, corrige les statuts après l'événement dans Administration → Inscriptions.</p>
        {listeComptes.length === 0 ? <div className="org-empty">Aucun compte.</div> :
        <div className="admin-table">
            <div className="at-row at-head sc-row"><span>Compte</span><span>Participation</span><span>Présent</span><span>Incertain</span><span>Remplaçant</span><span>Absent</span><span>Dernière participation</span></div>
            {listeComptes.map((c) =>
          <div key={c.id} className="at-row sc-row">
                <span className="at-name">{c.nom}</span>
                {rateBar(c.taux)}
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

      <section className="dash-card">
        <div className="stats-head">
          <h3 className="dash-title" style={{ margin: 0 }}>Taux de participation par personnage</h3>
          {sortSelect(triPersos, setTriPersos)}
        </div>
        {listePersos.length === 0 ? <div className="org-empty">Aucune inscription sur un événement passé.</div> :
        <div className="admin-table">
            <div className="at-row at-head sp-row"><span>Personnage</span><span>Compte</span><span>Participation</span><span>Présent</span><span>Incertain</span><span>Remplaçant</span><span>Absent</span><span>Dernière participation</span></div>
            {listePersos.map((c) => {
            const col = window.CLASSES[c.cls] ? window.CLASSES[c.cls].color : undefined;
            return (
              <div key={c.id} className="at-row sp-row">
                  <span className="at-name"><window.ClassDot cls={c.cls} /> <span style={{ color: col }}>{c.nom}</span>{c.realm && <span className="at-you"> · {c.realm}</span>}</span>
                  <span className="at-chars">{c.compte || "—"}</span>
                  {rateBar(c.taux)}
                  <span className="at-num">{c.presents}</span>
                  <span className="at-num">{c.incertains}</span>
                  <span className="at-num">{c.remplacants}</span>
                  <span className="at-num">{c.absents}</span>
                  <span className="at-date">{c.derniere ? window.fmtLong(c.derniere) : "—"}</span>
                </div>);
          })}
          </div>
        }
      </section>
    </div>);

}

Object.assign(window, { StatsPanel, statKey });
