// organizer.jsx — event management interface for the organizer
const { useState: useStateOrg, useMemo: useMemoOrg } = React;

function emptyForm() {
  return { title: "", type: "raid", date: window.todayISO(), time: "21:00", cap: 20, ilvl: 619, desc: "" };
}

function OrganizerPanel({ events, busy, onCreate, onUpdate, onDelete }) {
  const [form, setForm] = useStateOrg(emptyForm());
  const [editId, setEditId] = useStateOrg(null);
  const [flash, setFlash] = useStateOrg("");
  const [err, setErr] = useStateOrg("");

  function set(k, v) {setForm((f) => ({ ...f, [k]: v }));}

  function startEdit(ev) {
    setEditId(ev.id);
    setForm({ title: ev.title, type: ev.type, date: ev.date, time: ev.time, cap: ev.cap || 0, ilvl: ev.ilvl || 0, desc: ev.desc || "" });
    if (window.scrollOrgTop) window.scrollOrgTop();
  }
  function reset() {setForm(emptyForm());setEditId(null);}

  async function submit(e) {
    e.preventDefault();
    if (!form.title.trim()) return setErr("Indique un titre.");
    if (!form.date || !form.time) return setErr("Indique la date et l'heure.");
    setErr("");
    const payload = { ...form, title: form.title.trim(), cap: Number(form.cap) || 0, ilvl: Number(form.ilvl) || 0 };
    try {
      if (editId) {await onUpdate(editId, payload);setFlash("Événement mis à jour.");} else
      {await onCreate(payload);setFlash("Événement créé et ajouté au calendrier.");}
      reset();
      setTimeout(() => setFlash(""), 2600);
    } catch (ex) {setErr(ex.message);}
  }

  const sorted = useMemoOrg(() => [...events].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)), [events]);

  return (
    <div className="org">
      <div className="org-form-wrap">
        <form className="org-form" onSubmit={submit}>
          <div className="org-form-head">
            <h2 className="panel-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>{editId ? "Modifier l'événement" : "Nouvel événement"}</h2>
            {editId && <button type="button" className="su-withdraw" onClick={reset}>Annuler</button>}
          </div>

          <label className="field">
            <span className="field-label">Titre</span>
            <input className="inp" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Ex : Palais Nerub'ar — Héroïque" maxLength={64} />
          </label>

          <div className="field">
            <span className="field-label">Type</span>
            <div className="type-grid">
              {Object.entries(window.EVENT_TYPES).map(([k, v]) =>
              <button type="button" key={k} className={"type-opt" + (form.type === k ? " on" : "")}
              style={form.type === k ? { borderColor: v.color, background: v.color + "1F", color: v.accent } : {}}
              onClick={() => set("type", k)}>{v.label}</button>
              )}
            </div>
          </div>

          <div className="field-row">
            <label className="field">
              <span className="field-label">Date</span>
              <input className="inp" type="date" value={form.date} onChange={(e) => set("date", e.target.value)} />
            </label>
            <label className="field">
              <span className="field-label">Heure</span>
              <input className="inp" type="time" value={form.time} onChange={(e) => set("time", e.target.value)} />
            </label>
          </div>

          <div className="field-row">
            <label className="field">
              <span className="field-label">Places (0 = illimité)</span>
              <input className="inp" type="number" min="0" max="40" value={form.cap} onChange={(e) => set("cap", e.target.value)} />
            </label>
            <label className="field">
              <span className="field-label">iLvl requis (0 = aucun)</span>
              <input className="inp" type="number" min="0" max="700" value={form.ilvl} onChange={(e) => set("ilvl", e.target.value)} />
            </label>
          </div>

          <label className="field">
            <span className="field-label">Description</span>
            <textarea className="inp txa" rows="4" value={form.desc} onChange={(e) => set("desc", e.target.value)} placeholder="Consignes, prérequis, déroulé…" maxLength={400}></textarea>
          </label>

          {flash && <div className="form-ok">{flash}</div>}
          {err && <div className="form-err">{err}</div>}
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? "Enregistrement…" : editId ? "Enregistrer les modifications" : "Créer l'événement"}</button>
        </form>
      </div>

      <div className="org-list">
        <div className="org-list-head">
          <h2 className="panel-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>Événements programmés</h2>
          <span className="org-count">{events.length}</span>
        </div>
        {sorted.length === 0 && <div className="org-empty">Aucun événement. Créez-en un avec le formulaire.</div>}
        <div className="org-items">
          {sorted.map((ev) => {
            const { total } = window.rosterCounts(ev);
            const t = window.EVENT_TYPES[ev.type];
            return (
              <div key={ev.id} className={"org-item" + (editId === ev.id ? " editing" : "")}>
                <div className="oi-spine" style={{ background: t.color }}></div>
                <div className="oi-main">
                  <div className="oi-top">
                    <window.TypeTag type={ev.type} small />
                    <span className="oi-date">{window.fmtShort(ev.date)} · {ev.time}</span>
                  </div>
                  <div className="oi-title">{ev.title}</div>
                  <div className="oi-meta">
                    <span>{total}{ev.cap ? `/${ev.cap}` : ""} inscrits</span>
                    {ev.ilvl > 0 && <span className="oi-dot">·</span>}
                    {ev.ilvl > 0 && <span>iLvl {ev.ilvl}</span>}
                  </div>
                </div>
                <div className="oi-actions">
                  <button className="oi-btn" onClick={() => startEdit(ev)}>Modifier</button>
                  <button className="oi-btn danger" disabled={busy} onClick={() => {if (confirm("Supprimer « " + ev.title + " » et toutes ses inscriptions ?")) onDelete(ev.id).catch((ex) => setErr(ex.message));}}>Suppr.</button>
                </div>
              </div>);

          })}
        </div>
      </div>
    </div>);

}

Object.assign(window, { OrganizerPanel });