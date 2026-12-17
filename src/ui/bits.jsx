// Briques de l'interface : panneaux, états, fenêtres d'action. Toute action sensible passe par <Ask>, avec motif.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from './icons'
import { num } from '../lib/format'

const Toast = createContext(() => {})
export const useToast = () => useContext(Toast)
export function ToastHost({ children }) {
  const [t, set] = useState(null), timer = useRef(0)
  const show = useCallback((text, bad = false) => { clearTimeout(timer.current); set({ text, bad }); timer.current = setTimeout(() => set(null), bad ? 7000 : 3500) }, [])
  return <Toast.Provider value={show}>{children}{t && <div className={`toast ${t.bad ? 'bad' : ''}`} role="status">{t.text}</div>}</Toast.Provider>
}

export const Head = ({ title, back, children }) => (
  <div className="head">
    {back && <Link className="btn icon ghost" to={back} aria-label="Retour"><Icon name="back" /></Link>}
    <h1 className="grow">{title}</h1>{children}
  </div>
)
export const Panel = ({ title, action, children, ...p }) => (
  <section className="panel" {...p}>{(title || action) && <header><h2>{title}</h2>{action}</header>}{children}</section>
)
export function Tile({ k, v, d, to, tone }) {
  const body = <><div className="k">{k}</div><div className={`v num ${typeof v === 'string' && v.length > 7 ? 'long' : ''} ${tone ? `c-${tone}` : ''}`}>{typeof v === 'number' ? num(v) : v ?? '–'}</div>{d && <div className="d">{d}</div>}</>
  return to ? <Link className="tile" to={to}>{body}</Link> : <div className="tile">{body}</div>
}
export const Tag = ({ tone, children }) => <span className={`tag ${tone ?? ''}`}>{children}</span>
export const Note = ({ tone, icon = 'alert', children }) => <div className={`note ${tone ?? ''}`}><Icon name={icon} /><div>{children}</div></div>
export const Facts = ({ rows }) => <dl className="facts">{rows.filter(Boolean).map(([k, v]) => [<dt key={k}>{k}</dt>, <dd key={`${k}v`}>{v ?? <span className="faint">Non renseigné</span>}</dd>])}</dl>
export const Chips = ({ value, options, onChange, label }) => (
  <div className="chips" role="group" aria-label={label}>{options.map(([id, text, n]) => <button key={id} type="button" className="chip" aria-pressed={value === id} onClick={() => onChange(id)}>{text}{n > 0 ? ` (${n})` : ''}</button>)}</div>
)
export const Switch = ({ on, onChange, label, disabled }) => <button type="button" className="switch" role="switch" aria-checked={!!on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} />
export function Meter({ pct, warn = 70, bad = 90, label }) {
  const v = Math.max(0, Math.min(100, pct ?? 0))
  return <div className={`meter ${v >= bad ? 'bad' : v >= warn ? 'warn' : ''}`} role="meter" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label}><i style={{ width: `${Math.max(v, 1)}%` }} /></div>
}
export function Avatar({ url, name }) {
  const [broken, set] = useState(false)
  return url && !broken ? <img className="avatar" src={url} alt="" loading="lazy" onError={() => set(true)} /> : <span className="avatar" aria-hidden>{(name ?? '?').trim().charAt(0).toUpperCase() || '?'}</span>
}

/** Chargement, erreur, vide : toujours dits clairement. `stale` : une ancienne valeur reste affichée pendant une panne. */
export function Wait({ q, children, rows = 3, empty }) {
  if (q.data === null || q.data === undefined) {
    if (q.error) return <div className="empty"><Icon name="alert" size={30} /><strong>Chargement impossible</strong><span>{q.error.message}</span><button className="btn" onClick={() => q.refresh(false)}>Réessayer</button></div>
    return <div className="grid" aria-busy>{Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton" />)}</div>
  }
  const list = Array.isArray(q.data) && !q.data.length && empty
  return <>{q.error && <Note tone="warn">Ces informations ne sont plus à jour : {q.error.message}</Note>}{list ? <Empty text={empty} /> : children(q.data)}</>
}
export const Empty = ({ text, icon = 'check' }) => <div className="empty"><Icon name={icon} size={28} /><span>{text}</span></div>
export function Pages({ p, empty, children }) {
  return <>
    {p.items.length > 0 && <div className="list">{p.items.map(children)}</div>}
    {p.loading && <div className="skeleton" />}
    {p.error && <div className="empty"><span>{p.error.message}</span><button className="btn" onClick={p.items.length ? p.next : p.reload}>Réessayer</button></div>}
    {!p.loading && !p.error && !p.items.length && <Empty text={empty} icon="search" />}
    {p.more && !p.loading && <button className="btn" style={{ marginTop: 12, width: '100%' }} onClick={p.next}>Voir la suite</button>}
  </>
}
export function SearchField({ value, onChange, placeholder }) {
  const [text, set] = useState(value), timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  return <input className="field" type="search" value={text} placeholder={placeholder} aria-label={placeholder} onChange={(e) => { const v = e.target.value; set(v); clearTimeout(timer.current); timer.current = setTimeout(() => onChange(v), 350) }} />
}

export function Modal({ title, onClose, children }) {
  const ref = useRef(null)
  useEffect(() => { const d = ref.current; d.showModal(); return () => d.close() }, [])
  return <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onClose() }} onClick={(e) => { if (e.target === ref.current) onClose() }}>
    <div className="head" style={{ marginBottom: 14 }}><h2 className="grow">{title}</h2><button className="btn icon ghost" onClick={onClose} aria-label="Fermer"><Icon name="close" /></button></div>{children}
  </dialog>
}
/**
 * Confirmation d'une action. fields : [{ id, label, area, required, min, options, value, type }]. word : mot à recopier.
 * `run(values)` ; la saisie est conservée si le serveur refuse.
 */
export function Ask({ title, text, action, danger, fields = [], word, run, done, onClose }) {
  const [v, set] = useState(() => Object.fromEntries(fields.map((f) => [f.id, f.value ?? (f.options ? f.options[0][0] : '')])))
  const [typed, setTyped] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(null), toast = useToast()
  const ready = fields.every((f) => !f.required || String(v[f.id]).trim().length >= (f.min ?? 5)) && (!word || typed === word)
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError(null)
    try { await run({ ...v, confirm: typed || null }); toast(done ?? 'C\'est fait.'); onClose(true) } catch (x) { setError(x.message); setBusy(false) }
  }
  return <Modal title={title} onClose={() => !busy && onClose(false)}><form className="grid" onSubmit={submit}>
    {text && <p className="muted">{text}</p>}
    {fields.map((f) => <label key={f.id} className="lab">{f.label}{f.required ? ' *' : ''}
      {f.options ? <select className="field" value={v[f.id]} onChange={(e) => set({ ...v, [f.id]: e.target.value })}>{f.options.map(([id, t]) => <option key={id} value={id}>{t}</option>)}</select>
        : f.area ? <textarea className="field" maxLength={f.max ?? 500} value={v[f.id]} onChange={(e) => set({ ...v, [f.id]: e.target.value })} />
          : <input className="field" type={f.type ?? 'text'} maxLength={f.max ?? 300} value={v[f.id]} onChange={(e) => set({ ...v, [f.id]: e.target.value })} />}
      {f.hint && <span className="faint small" style={{ fontWeight: 400 }}>{f.hint}</span>}</label>)}
    {word && <label className="lab">Recopiez {word} pour confirmer<input className="field" value={typed} autoComplete="off" onChange={(e) => setTyped(e.target.value.trim())} /></label>}
    {error && <Note tone="bad">{error}</Note>}
    <button className={`btn ${danger ? 'danger full' : 'main'}`} disabled={!ready || busy}>{busy ? 'Un instant…' : action}</button>
  </form></Modal>
}
