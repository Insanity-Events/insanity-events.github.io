// app.jsx — main application: navigation, state, persistence, Tweaks
const { useState: uS, useEffect: uE, useMemo: uM, useRef: uR } = React;

const LS_EVENTS = "wow_events_v1";
const LS_MINE = "wow_mine_v1";

const THEMES = {
  Nocturne: { "--bg": "#101117", "--bg2": "#14161D", "--surface": "#1B1D26", "--surface2": "#232634", "--text": "#ECEDF2", "--muted": "#9395A3", "--border": "rgba(255,255,255,0.09)", "--border2": "rgba(255,255,255,0.14)", "--shadow": "0 18px 48px rgba(0,0,0,0.45)" },
  Cendres: { "--bg": "#16110D", "--bg2": "#1B1510", "--surface": "#221A13", "--surface2": "#2C2218", "--text": "#F1E8DD", "--muted": "#A8998A", "--border": "rgba(255,235,210,0.10)", "--border2": "rgba(255,235,210,0.16)", "--shadow": "0 18px 48px rgba(0,0,0,0.5)" },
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

function uid(p) {return p + Math.random().toString(36).slice(2, 9);}

function App() {
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const [events, setEvents] = uS(() => {
    try {const r = localStorage.getItem(LS_EVENTS);if (r) return JSON.parse(r);} catch (e) {}
    return window.SEED_EVENTS;
  });
  const [mine, setMine] = uS(() => {
    try {const r = localStorage.getItem(LS_MINE);if (r) return JSON.parse(r);} catch (e) {}
    return [];
  });
  const [view, setView] = uS("member");
  const [month, setMonth] = uS(() => {const d = new Date();return new Date(d.getFullYear(), d.getMonth(), 1);});
  const [selId, setSelId] = uS(() => (window.SEED_EVENTS[0] || {}).id);
  const [selDate, setSelDate] = uS(null);

  uE(() => {try {localStorage.setItem(LS_EVENTS, JSON.stringify(events));} catch (e) {}}, [events]);
  uE(() => {try {localStorage.setItem(LS_MINE, JSON.stringify(mine));} catch (e) {}}, [mine]);

  // keep a valid selection
  uE(() => {if (!events.find((e) => e.id === selId) && events.length) setSelId(events[0].id);}, [events]);

  const selected = events.find((e) => e.id === selId) || null;
  const monthEvents = uM(() => events.filter((e) => {const d = window.parseISO(e.date);return d.getFullYear() === month.getFullYear() && d.getMonth() === month.getMonth();}).
  sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)), [events, month]);
  const upcoming = uM(() => [...events].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)), [events]);

  function changeMonth(dir) {
    if (dir === 0) {const d = new Date();setMonth(new Date(d.getFullYear(), d.getMonth(), 1));return;}
    setMonth((m) => new Date(m.getFullYear(), m.getMonth() + dir, 1));
  }
  function selectDate(iso) {
    setSelDate(iso);
    const evs = events.filter((e) => e.date === iso).sort((a, b) => a.time.localeCompare(b.time));
    if (evs.length) setSelId(evs[0].id);
  }
  function pickEvent(ev) {setSelId(ev.id);setSelDate(ev.date);}

  function mySignupFor(ev) {if (!ev) return null;return ev.signups.find((s) => mine.includes(s.id)) || null;}

  function submitSignup(ev, data) {
    setEvents((prev) => prev.map((e) => {
      if (e.id !== ev.id) return e;
      const existing = e.signups.find((s) => mine.includes(s.id));
      if (existing) {
        return { ...e, signups: e.signups.map((s) => s.id === existing.id ? { ...s, ...data } : s) };
      }
      const ns = { id: uid("su_"), ...data, ts: Date.now() };
      setMine((m) => [...m, ns.id]);
      return { ...e, signups: [...e.signups, ns] };
    }));
  }
  function withdraw(ev) {
    setEvents((prev) => prev.map((e) => {
      if (e.id !== ev.id) return e;
      const existing = e.signups.find((s) => mine.includes(s.id));
      if (!existing) return e;
      setMine((m) => m.filter((id) => id !== existing.id));
      return { ...e, signups: e.signups.filter((s) => s.id !== existing.id) };
    }));
  }

  // organizer crud
  function createEvent(payload) {
    const ev = { id: uid("ev_"), ...payload, signups: [] };
    setEvents((prev) => [...prev, ev]);
    setMonth(() => {const d = window.parseISO(ev.date);return new Date(d.getFullYear(), d.getMonth(), 1);});
  }
  function updateEvent(id, payload) {setEvents((prev) => prev.map((e) => e.id === id ? { ...e, ...payload } : e));}
  function deleteEvent(id) {setEvents((prev) => prev.filter((e) => e.id !== id));}

  function resetAll() {
    if (!confirm("Réinitialiser tous les événements et inscriptions de démonstration ?")) return;
    setEvents(window.SEED_EVENTS);setMine([]);setSelId(window.SEED_EVENTS[0].id);
  }

  const themeVars = THEMES[t.theme] || THEMES.Nocturne;
  const rootStyle = { ...themeVars, "--gold": t.accent, "--radius": t.radius + "px", "--font-display": t.displayFont };

  return (
    <div className={"app" + (t.decor ? " decor" : "")} style={rootStyle} data-theme={t.theme}>
      <header className="topbar">
        <div className="brand">
          <span className="brand-sigil" style={{ borderColor: t.accent }}>⚔</span>
          <div className="brand-text">
            <div className="brand-name" style={{ fontFamily: "\"Hanken Grotesk\"" }}>Communauté Insanity</div>
            <div className="brand-sub">Planning des événements de la communauté</div>
          </div>
        </div>
        <nav className="viewnav">
          <button className={"vnav-btn" + (view === "member" ? " on" : "")} onClick={() => setView("member")}>Espace membre</button>
          <button className={"vnav-btn" + (view === "organizer" ? " on" : "")} onClick={() => setView("organizer")}>Organisateur</button>
        </nav>
        <button className="reset-btn" onClick={resetAll} title="Réinitialiser la démo">Réinitialiser</button>
      </header>

      {view === "member" ?
      <main className="member">
          <section className="col-left">
            <window.Calendar events={events} month={month} onMonth={changeMonth}
          selectedDate={selDate} onSelectDate={selectDate} />
            <div className="evlist">
              <div className="evlist-head">
                <span className="evlist-title">{window.MONTHS_FR[month.getMonth()]} · {monthEvents.length} événement{monthEvents.length > 1 ? "s" : ""}</span>
              </div>
              <div className="evlist-items">
                {monthEvents.length === 0 && <div className="evlist-empty">Aucun événement ce mois-ci.</div>}
                {monthEvents.map((ev) =>
              <window.EventRow key={ev.id} event={ev} active={ev.id === selId} onClick={() => pickEvent(ev)} />
              )}
              </div>
            </div>
          </section>

          <section className="col-right">
            {selected ? <EventDetail event={selected} mySignup={mySignupFor(selected)}
          onSubmit={(data) => submitSignup(selected, data)} onWithdraw={() => withdraw(selected)} /> :
          <div className="empty-detail">Sélectionnez un événement.</div>}
          </section>
        </main> :

      <main className="organizer-main">
          <window.OrganizerPanel events={events} onCreate={createEvent} onUpdate={updateEvent} onDelete={deleteEvent} />
        </main>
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

function EventDetail({ event, mySignup, onSubmit, onWithdraw }) {
  const t = window.EVENT_TYPES[event.type];
  const { total } = window.rosterCounts(event);
  return (
    <div className="detail">
      <div className="detail-head" style={{ borderColor: t.color + "40" }}>
        <div className="dh-top">
          <window.TypeTag type={event.type} />
          <span className="dh-date">{window.fmtLong(event.date)} · {event.time}</span>
        </div>
        <h1 className="dh-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>{event.title}</h1>
        <div className="dh-meta">
          {event.ilvl > 0 && <span className="dh-badge">iLvl requis {event.ilvl}</span>}
          <span className="dh-badge">{total}{event.cap ? ` / ${event.cap}` : ""} inscrits</span>
        </div>
        {event.desc && <p className="dh-desc">{event.desc}</p>}
      </div>

      <div className="detail-body">
        <div className="detail-roster">
          <h2 className="panel-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>Roster</h2>
          <window.RosterView event={event} />
        </div>
        <div className="detail-signup">
          <window.SignupForm event={event} mySignup={mySignup} onSubmit={onSubmit} onWithdraw={onWithdraw} />
        </div>
      </div>
    </div>);

}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);