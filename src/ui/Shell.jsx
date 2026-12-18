// Cadre commun : menu, recherche, état général toujours visible. Ordinateur : menu à gauche ; téléphone : barre en bas.
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { rpc, useLive } from '../lib/api'
import { supabase } from '../lib/supabase'
import { ago } from '../lib/format'
import Icon from './icons'
import { Modal } from './bits'

const Overview = createContext(null)
// eslint-disable-next-line react-refresh/only-export-components
export const useOverview = () => useContext(Overview)
const MENU = [
  ['', [['/', 'gauge', 'Cockpit'], ['/alertes', 'bell', 'Alertes', 'alerts']]],
  ['Clients', [['/clients', 'users', 'Fichier clients'], ['/prestataires', 'brief', 'Fiches à valider', 'presta'], ['/kbis', 'store', 'Kbis commerçants', 'kbis'], ['/signalements', 'flag', 'Signalements', 'reports'], ['/boite', 'inbox', 'Boîte de réception', 'support']]],
  ['Activité', [['/contenus', 'live', 'LIVE et publications'], ['/reservations', 'calendar', 'Réservations']]],
  ['Argent', [['/boost', 'rocket', 'BOOST'], ['/noya-plus', 'star', 'NOYA+', 'appeals'], ['/couts', 'coin', 'Coûts']]],
  ['Technique', [['/technique', 'server', 'Supabase et serveur'], ['/plantages', 'bug', 'Plantages']]],
  ['Administration', [['/reglages', 'cog', 'Réglages'], ['/journal', 'book', 'Journal']]],
]
const TABS = [['/', 'gauge', 'Cockpit'], ['/alertes', 'bell', 'Alertes', 'alerts'], ['/clients', 'users', 'Clients'], ['/boite', 'inbox', 'Boîte', 'support']]

export default function Shell({ children }) {
  const q = useLive(() => rpc('cockpit_overview'), [], 15_000), [open, setOpen] = useState(false), [search, setSearch] = useState(false), path = useLocation().pathname
  const a = q.data?.health.alerts ?? {}, alerts = (a.critical ?? 0) + (a.warn ?? 0), level = a.critical ? 'critical' : a.warn ? 'warn' : 'ok'
  // Kbis commerçants à vérifier : compté à part tant que cockpit_overview ne le renvoie pas.
  const kbis = useLive(() => rpc('admin_kbis_list', { p_status: 'pending' }).then((l) => l.length), [], 60_000)
  const todo = { ...(q.data?.todo ?? {}), alerts, kbis: kbis.data ?? 0 }
  const badge = (k) => k && todo[k] > 0 && <span className={`badge ${k === 'alerts' && a.critical ? 'bad' : ''}`}>{todo[k]}</span>
  useEffect(() => { setOpen(false); scrollTo(0, 0) }, [path])
  useEffect(() => { document.title = `${alerts ? `(${alerts}) ` : ''}NOYA LIVE Cockpit` }, [alerts])
  useEffect(() => { const k = (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); setSearch(true) } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [])
  const late = q.error || (q.at && Date.now() - q.at > 90_000)
  return <Overview.Provider value={q}><div className="shell">
    <nav className={`nav ${open ? 'open' : ''}`} aria-label="Menu principal">
      <div className="brand"><img src="/icone-192.png" alt="" /><span>NOYA LIVE</span></div>
      {MENU.map(([group, items]) => <div key={group}>{group && <h3>{group}</h3>}{items.map(([to, icon, text, k]) => <NavLink key={to} to={to} end={to === '/'}><Icon name={icon} />{text}{badge(k)}</NavLink>)}</div>)}
      <h3>Session</h3><a href="#" onClick={(e) => { e.preventDefault(); supabase.auth.signOut({ scope: 'local' }) }}><Icon name="out" />Se déconnecter</a>
    </nav>
    <div className="main">
      <div className="top">
        <Link to="/alertes" className="tag" style={{ padding: '7px 12px' }}><span className={`dot ${late ? 'warn' : q.data ? level : ''}`} />{late ? 'Mesures en retard' : !q.data ? 'Lecture…' : level === 'ok' ? 'Tout va bien' : `${alerts} alerte${alerts > 1 ? 's' : ''}`}</Link>
        <span className="faint small" style={{ flex: 1, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{q.data ? `Actualisé ${ago(q.at)}` : ''}</span>
        <button className="btn sm" onClick={() => setSearch(true)}><Icon name="search" size={17} />Rechercher</button>
      </div>
      <main>{children}</main>
    </div>
    <div className="tabbar">{TABS.map(([to, icon, text, k]) => <NavLink key={to} to={to} end={to === '/'}><Icon name={icon} size={23} />{text}{badge(k)}</NavLink>)}<button className={open ? 'active' : ''} onClick={() => setOpen(!open)} aria-expanded={open}><Icon name={open ? 'close' : 'menu'} size={23} />Menu</button></div>
  </div>{search && <Search onClose={() => setSearch(false)} />}</Overview.Provider>
}

const KIND = { user: 'Utilisateur', establishment: 'Établissement', provider: 'Prestataire' }
function Search({ onClose }) {
  const [text, setText] = useState(''), [items, set] = useState(null), [error, setError] = useState(null), run = useRef(0), go = useNavigate()
  useEffect(() => {
    const n = ++run.current; if (text.trim().length < 2) { set(null); return }
    const t = setTimeout(() => rpc('cockpit_search', { p_query: text.trim() }).then((r) => { if (n === run.current) { set(r); setError(null) } }, (e) => { if (n === run.current) setError(e.message) }), 250)
    return () => clearTimeout(t)
  }, [text])
  return <Modal title="Rechercher" onClose={onClose}><div className="grid">
    <input className="field" autoFocus type="search" placeholder="Nom, e-mail, ville ou SIRET" aria-label="Rechercher" value={text} onChange={(e) => setText(e.target.value)} />
    {error && <p className="c-bad">{error}</p>}{items?.length === 0 && <p className="muted">Aucun résultat.</p>}
    <div className="list">{items?.map((x) => <button key={x.kind + x.id} className="row" onClick={() => { onClose(); go(`/clients/${x.kind === 'establishment' ? 'merchant' : x.kind}/${x.id}`) }}><div className="grow"><div className="t">{x.title}</div><div className="s">{x.detail}</div></div><span className="tag">{KIND[x.kind]}</span></button>)}</div>
  </div></Modal>
}
