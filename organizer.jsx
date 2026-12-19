// organizer.jsx — event management interface for the organizer
const { useState: useStateOrg, useMemo: useMemoOrg } = React;

function emptyForm() {
  return { title: "", type: "raid", date: window.todayISO(), time: "21:00", endDate: "", endTime: "23:00", cap: 20, ilvl: 0, desc: "", zone: "", faction: "", difficulty: "" };
}

// Titre proposé automatiquement : « Instance — Difficulté »
function autoTitle(f) {
  if (!f.zone) return "";
  return f.zone + (f.difficulty ? " — " + f.difficulty : "");
}
// Taille conseillée d'un raid selon la difficulté
const RAID_CAP = { "Outil Raids": 25, "Normal": 30, "Héroïque": 30, "Mythique": 20 };

// Rappel des 3 derniers événements du même type avant la date choisie,
// pour éviter de programmer trop souvent des événements similaires.
function RecentWarning({ events, form, editId }) {
  if (!form.date) return null;
  const def = window.EVENT_TYPES[form.type];
  const key = window.statKey({ ...form, title: form.title || "" });
  const others = events.filter((e) => e.id !== editId && e.type === form.type);
  const before = others.filter((e) => e.date <= form.date).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)).slice(0, 3);
  const after = others.filter((e) => e.date > form.date).sort((a, b) => a.date.localeCompare(b.date))[0];
  const gap = (a, b) => Math.round((window.parseISO(b) - window.parseISO(a)) / 86400000);
  const similarClose = others.filter((e) => window.statKey(e) === key && Math.abs(gap(e.date, form.date)) <= 7);
  return (
    <div className={"recent-warn" + (similarClose.length ? " warn" : "")}>
      <div className="rw-title">
        {before.length ? "Les " + before.length + " derniers événements « " + def.label + " » avant le " + window.fmtShort(form.date) : "Aucun événement « " + def.label + " » avant cette date."}
      </div>
      {before.map((e) => {
        const d = gap(e.date, form.date);
        const same = window.statKey(e) === key;
        return (
          <div key={e.id} className={"rw-item" + (same ? " same" : "")}>
            <span className="rw-date">{window.fmtShort(e.date)}</span>
            <span className="rw-name">{e.title}{e.zone && e.zone !== e.title ? " · " + e.zone : ""}</span>
            <span className="rw-gap">{d === 0 ? "le même jour" : d + " j avant"}</span>
          </div>);
      })}
      {after && <div className="rw-item"><span className="rw-date">{window.fmtShort(after.date)}</span><span className="rw-name">{after.title}</span><span className="rw-gap">{gap(form.date, after.date)} j après</span></div>}
      {similarClose.length > 0 && <div className="rw-alert">⚠ Un événement similaire est déjà prévu à moins d'une semaine d'écart.</div>}
    </div>);
}

// regroupe les zones pour la liste déroulante (un libellé vide rejoint le groupe précédent)
function zoneOptgroups() {
  const out = [];
  window.PVP_ZONE_GROUPS.forEach((g) => {
    if (!g.label && out.length) out[out.length - 1].zones = out[out.length - 1].zones.concat(g.zones);else
    out.push({ label: g.label, zones: g.zones.slice() });
  });
  return out;
}

function OrganizerPanel({ events, busy, onCreate, onUpdate, onDelete, onOpen, onCancel }) {
  const [form, setForm] = useStateOrg(emptyForm());
  const [editId, setEditId] = useStateOrg(null);
  const [flash, setFlash] = useStateOrg("");
  const [err, setErr] = useStateOrg("");

  function set(k, v) {setForm((f) => ({ ...f, [k]: v }));}

  function startEdit(ev) {
    setEditId(ev.id);
    setForm({ title: ev.title, type: ev.type, date: ev.date, time: ev.time, endDate: ev.endDate && ev.endDate !== ev.date ? ev.endDate : "", endTime: ev.endTime || "", cap: ev.cap || 0, ilvl: ev.ilvl || 0, desc: ev.desc || "", zone: ev.zone || "", faction: ev.faction || "", difficulty: ev.difficulty || "" });
    if (window.scrollOrgTop) window.scrollOrgTop();
  }
  function reset() {setForm(emptyForm());setEditId(null);}

  async function submit(e) {
    e.preventDefault();
    if (form.type === "pvp" && !window.PVP_ZONES[form.zone]) return setErr("Choisis une zone JcJ.");
    if (form.type === "pvp" && window.PVP_ZONES[form.zone].mode === "solo" && !form.faction) return setErr("Choisis la faction de l'entraînement.");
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

  const [filtre, setFiltre] = useStateOrg("miens");
  const [ordre, setOrdreState] = useStateOrg(() => {try {return localStorage.getItem("wow_org_ordre") === "desc" ? "desc" : "asc";} catch (e) {return "asc";}});
  const setOrdre = (o) => {setOrdreState(o);try {localStorage.setItem("wow_org_ordre", o);} catch (e) {}};
  const sorted = useMemoOrg(() => [...events].
  filter((e) => filtre === "tous" || e.canEdit).
  sort((a, b) => (ordre === "desc" ? -1 : 1) * (a.date + a.time).localeCompare(b.date + b.time)), [events, filtre, ordre]);

  return (
    <div className="org">
      <div className="org-form-wrap">
        <form className="org-form" onSubmit={submit}>
          <div className="org-form-head">
            <h2 className="panel-title" style={{ fontFamily: "\"Hanken Grotesk\"" }}>{editId ? "Modifier l'événement" : "Nouvel événement"}</h2>
            {editId && <button type="button" className="su-withdraw" onClick={reset}>Annuler</button>}
          </div>

          <div className="field">
            <span className="field-label">Type</span>
            <div className="type-grid">
              {Object.entries(window.EVENT_TYPES).map(([k, v]) =>
              <button type="button" key={k} className={"type-opt" + (form.type === k ? " on" : "")}
              style={form.type === k ? { borderColor: v.color, background: v.color + "1F", color: v.accent } : {}}
              onClick={() => setForm((f) => f.type === k ? f : { ...f, type: k, zone: "", faction: "", difficulty: "", title: f.title === autoTitle(f) || window.PVP_ZONES[f.title] ? "" : f.title })}>{v.label}</button>
              )}
            </div>
          </div>

          <label className="field">
            <span className="field-label">Titre</span>
            <input className="inp" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Ex : Palais Nerub'ar — Héroïque" maxLength={64} />
          </label>

          {form.type === "pvp" &&
          <label className="field">
              <span className="field-label">Zone</span>
              <select className="inp" value={form.zone} onChange={(e) => {
              const z = e.target.value;
              const def = window.PVP_ZONES[z];
              setForm((f) => ({ ...f, zone: z, cap: def ? def.perSide * 2 : f.cap, title: !f.title.trim() || window.PVP_ZONES[f.title] ? z : f.title }));
            }}>
                <option value="">— Choisir une zone —</option>
                {zoneOptgroups().map((g) =>
              <optgroup key={g.label} label={g.label}>
                    {g.zones.map((z) => <option key={z} value={z}>{z}</option>)}
                  </optgroup>
              )}
              </select>
            </label>
          }

          {(form.type === "raid" || form.type === "mythic" || form.type === "social" && window.SOCIAL_GROUPS.length > 0) &&
          <div className="field-row">
              <label className="field">
                <span className="field-label">{form.type === "raid" ? "Raid" : form.type === "mythic" ? "Donjon" : "Catégorie"}</span>
                <select className="inp" value={form.zone} onChange={(e) => {
                const z = e.target.value;
                setForm((f) => {const n = { ...f, zone: z };if (!f.title.trim() || f.title === autoTitle(f)) n.title = autoTitle(n);return n;});
              }}>
                  <option value="">— Autre (titre libre) —</option>
                  {(form.type === "raid" ? window.RAID_GROUPS : form.type === "mythic" ? window.DUNGEON_GROUPS : window.SOCIAL_GROUPS).map((g) =>
                <optgroup key={g.label} label={g.label || "—"}>
                      {g.items.map((z) => <option key={z} value={z}>{z}</option>)}
                    </optgroup>
                )}
                </select>
              </label>
              {window.DIFFICULTIES[form.type] && <label className="field">
                <span className="field-label">Difficulté</span>
                <select className="inp" value={form.difficulty} onChange={(e) => {
                const d = e.target.value;
                setForm((f) => {
                  const n = { ...f, difficulty: d };
                  if (!f.title.trim() || f.title === autoTitle(f)) n.title = autoTitle(n);
                  if (f.type === "raid" && RAID_CAP[d]) n.cap = RAID_CAP[d];
                  return n;
                });
              }}>
                  <option value="">— Choisir —</option>
                  {window.DIFFICULTIES[form.type].map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </label>}
            </div>
          }

          <div className="field-row">
            <label className="field">
              <span className="field-label">Date de début</span>
              <input className="inp" type="date" value={form.date} onChange={(e) => {const v = e.target.value;setForm((f) => ({ ...f, date: v, endDate: f.endDate && f.endDate < v ? v : f.endDate }));}} />
            </label>
            <label className="field">
              <span className="field-label">Heure de début</span>
              <input className="inp" type="time" value={form.time} onChange={(e) => set("time", e.target.value)} />
            </label>
          </div>
          <div className="field-row">
            <label className="field">
              <span className="field-label">Date de fin</span>
              <input className="inp" type="date" min={form.date} value={form.endDate || form.date} onChange={(e) => set("endDate", e.target.value === form.date ? "" : e.target.value)} />
            </label>
            <label className="field">
              <span className="field-label">Heure de fin</span>
              <input className="inp" type="time" value={form.endTime || ""} onChange={(e) => set("endTime", e.target.value)} />
            </label>
          </div>

          {form.type !== "pvp" &&
          <div className="field">
              <span className="field-label">Ouvert à</span>
              <div className="seg">
                {[["", "Les deux factions"], ["Alliance", "Alliance"], ["Horde", "Horde"]].map(([v, l]) =>
              <button type="button" key={l} className={"seg-btn" + (form.faction === v ? " on" : "")} onClick={() => set("faction", v)}>{l}</button>
              )}
              </div>
            </div>
          }

          {form.type === "pvp" && window.PVP_ZONES[form.zone] && window.PVP_ZONES[form.zone].mode === "solo" &&
          <div className="field">
              <span className="field-label">Faction de l'entraînement</span>
              <div className="seg">
                {["Alliance", "Horde"].map((f) =>
              <button type="button" key={f} className={"seg-btn" + (form.faction === f ? " on" : "")} onClick={() => set("faction", f)}>{f}</button>
              )}
              </div>
            </div>
          }

          <div className="field-row">
            {form.type === "mythic" ?
            <div className="field">
                <span className="field-label">Places</span>
                <div className="pvp-cap">Illimité<br /><span>Groupes de 5 (1 tank, 1 soigneur, 3 DPS), factions mélangées. Un groupe est ajouté automatiquement quand le précédent est plein.</span></div>
              </div> :
            form.type === "pvp" ?
            <div className="field">
                <span className="field-label">Places</span>
                <div className="pvp-cap">
                  {window.PVP_ZONES[form.zone] ? (() => {
                  const r = window.pvpRule({ zone: form.zone });
                  if (r.mode === "arene") return <>Équipes de {r.groupSize} · illimité<br /><span>Factions mélangées · pas de tank · 1 soigneur max par équipe</span></>;
                  if (r.mode === "solo") return <>{r.perSide} joueurs · {form.faction || "une seule faction"}<br /><span>Contre l'IA · {r.groups} groupe{r.groups > 1 ? "s" : ""} de {r.groupSize} · pas de tank · {r.heals} soigneur{r.heals > 1 ? "s" : ""} max</span></>;
                  if (r.unlimited) return <>Illimité · Horde et Alliance<br /><span>Groupes de {r.groupSize} ajoutés au fil des inscriptions · pas de tank · 1 soigneur par groupe</span></>;
                  return <>{r.perSide * 2} joueurs · {r.perSide} Horde + {r.perSide} Alliance<br /><span>{r.groups} groupe{r.groups > 1 ? "s" : ""} de {r.groupSize} par faction · pas de tank · {r.heals} soigneur{r.heals > 1 ? "s" : ""} max par faction</span></>;
                })() : <span>Fixé par la zone choisie</span>}
                </div>
              </div> :

            <label className="field">
                <span className="field-label">Places (0 = illimité)</span>
                <input className="inp" type="number" min="0" max="40" value={form.cap} onChange={(e) => set("cap", e.target.value)} />
              </label>
            }
            <label className="field">
              <span className="field-label">iLvl requis (0 = aucun)</span>
              <input className="inp" type="number" min="0" max="700" value={form.ilvl} onChange={(e) => set("ilvl", e.target.value)} />
            </label>
          </div>

          <RecentWarning events={events} form={form} editId={editId} />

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
          <span className="org-count">{sorted.length}</span>
          <div className="seg org-filter">
            <button type="button" className={"seg-btn" + (filtre === "miens" ? " on" : "")} onClick={() => setFiltre("miens")}>Gérés par moi</button>
            <button type="button" className={"seg-btn" + (filtre === "tous" ? " on" : "")} onClick={() => setFiltre("tous")}>Tous</button>
          </div>
          <div className="seg org-ordre" role="group" aria-label="Ordre d'affichage">
            <button type="button" className={"seg-btn" + (ordre === "asc" ? " on" : "")} onClick={() => setOrdre("asc")} title="Du plus ancien au plus lointain">↓ Plus anciens d'abord</button>
            <button type="button" className={"seg-btn" + (ordre === "desc" ? " on" : "")} onClick={() => setOrdre("desc")} title="Du plus lointain au plus ancien">↑ Plus lointains d'abord</button>
          </div>
        </div>
        {sorted.length === 0 && <div className="org-empty">{filtre === "miens" ? "Tu n'organises encore aucun événement. Crée-en un avec le formulaire." : "Aucun événement."}</div>}
        <div className="org-items">
          {sorted.map((ev) => {
            const { total } = window.rosterCounts(ev);
            const t = window.EVENT_TYPES[ev.type];
            return (
              <div key={ev.id} className={"org-item" + (editId === ev.id ? " editing" : "") + (ev.ended ? " ended" : "")}>
                <div className="oi-spine" style={{ background: t.color }}></div>
                <div className="oi-main">
                  <div className="oi-top">
                    <window.TypeTag type={ev.type} small />
                    <span className="oi-date">{window.fmtShort(ev.date, window.multiJours(ev))} · {window.fmtHours(ev)}</span>
                    {ev.ended && <span className="oi-ended">Terminé</span>}
                  </div>
                  <button type="button" className="oi-title oi-link" title="Ouvrir l'événement" onClick={() => onOpen && onOpen(ev)}>{ev.title}{ev.cancelled && <span className="cancel-badge">Annulé</span>}</button>
                  <div className="oi-meta">
                    {[
                    total + (ev.cap ? "/" + ev.cap : "") + " inscrits",
                    ev.zone && ev.zone !== ev.title ? ev.zone : null,
                    ev.difficulty && !ev.title.includes(ev.difficulty) ? ev.difficulty : null,
                    ev.faction ? ev.faction + " uniquement" : null,
                    ev.organizer ? "par " + ev.organizer + ((ev.coOrganizers || []).length ? " et " + ev.coOrganizers.join(", ") : "") : null,
                    ev.ilvl > 0 ? "iLvl " + ev.ilvl : null].
                    filter(Boolean).join(" · ")}
                  </div>
                </div>
                {ev.canEdit &&
                <div className="oi-actions">
                  <button className="oi-btn" onClick={() => startEdit(ev)}>Modifier</button>
                  {onCancel && <button className="oi-btn" disabled={busy} onClick={() => {
                    if (ev.cancelled || confirm("Annuler « " + ev.title + " » ? Il reste visible avec la mention « Annulé », les inscriptions sont fermées et conservées.")) onCancel(ev.id, !ev.cancelled).catch((ex) => setErr(ex.message));
                  }}>{ev.cancelled ? "Rétablir" : "Annuler"}</button>}
                  <button className="oi-btn danger" disabled={busy} onClick={() => {if (confirm("Supprimer « " + ev.title + " » et toutes ses inscriptions ?")) onDelete(ev.id).catch((ex) => setErr(ex.message));}}>Suppr.</button>
                </div>}
              </div>);

          })}
        </div>
      </div>
    </div>);

}

Object.assign(window, { OrganizerPanel });