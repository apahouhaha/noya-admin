import { Link } from 'react-router-dom'
import { useState } from 'react'
import { rpc, useLive } from '../lib/api'
import { ago, num, plural, trend } from '../lib/format'
import { BarChart, LineChart } from '../ui/charts'
import { useOverview } from '../ui/Shell'
import { Chips, Empty, Head, Panel, Tile, Wait } from '../ui/bits'
import Icon from '../ui/icons'

const LINK = { account: 'user', establishment: 'merchant', live: 'merchant', post: 'merchant', resa: 'merchant', privatisation: 'merchant', offer: 'merchant', presta: 'provider' }
const ICON = { account: 'users', establishment: 'store', live: 'live', post: 'book', resa: 'calendar', privatisation: 'calendar', offer: 'star', support: 'inbox', presta: 'brief', report: 'flag', crash: 'bug', alert: 'bell' }
const to = (x) => LINK[x.kind] ? `/clients/${LINK[x.kind]}/${x.ref}` : { support: '/boite', report: `/signalements/${x.ref}`, crash: `/plantages/${encodeURIComponent(x.ref)}`, alert: '/alertes' }[x.kind]
const TODO = [['presta', 'fiche prestataire à valider', 'fiches prestataires à valider', '/prestataires'], ['reports', 'signalement à examiner', 'signalements à examiner', '/signalements'], ['support', 'demande d\'aide', 'demandes d\'aide', '/boite'], ['appeals', 'réclamation NOYA+', 'réclamations NOYA+', '/noya-plus'], ['leads', 'partenaire intéressé', 'partenaires intéressés', '/boite?t=lead']]

export default function Home() {
  const q = useOverview(), [days, setDays] = useState(30), [from, setFrom] = useState('all')
  const s = useLive(() => rpc('cockpit_series', { p_days: days }), [days], 300_000), feed = useLive(() => rpc('cockpit_feed', { p_limit: 60 }), [], 15_000)
  return <div className="page"><Head title="Cockpit" />
    <Wait q={q} rows={4}>{({ people: p, pro, content: c, resa: r, money: m, todo, health: h }) => {
      const a = h.alerts, level = a.critical ? 'critical' : a.warn ? 'warn' : 'ok', late = !h.sample || Date.now() - new Date(h.sample.at) > 15 * 60_000, list = TODO.filter(([k]) => todo[k] > 0), t = trend(p.d7, p.prev7)
      return <>
        <Link to="/alertes" className={`state ${late ? 'warn' : level}`}><Icon name={level === 'ok' && !late ? 'check' : 'alert'} size={30} /><div style={{ flex: 1 }}><strong>{late ? 'La surveillance ne répond plus' : level === 'ok' ? 'Tout fonctionne' : a.critical ? `${plural(a.critical, 'problème critique', 'problèmes critiques')}${a.warn ? `, ${a.warn} à surveiller` : ''}` : `${plural(a.warn, 'point')} à surveiller`}</strong>
          <span className="muted">Dernier contrôle {h.sample ? ago(h.sample.at) : 'jamais'}{h.crashes24 ? `, ${plural(h.crashes24, 'plantage')} en 24 h` : ', aucun plantage en 24 h'}</span></div></Link>
        {list.length > 0 && <Panel title="À faire"><div className="list">{list.map(([k, one, many, url]) => <Link key={k} className="row" to={url}><span className="badge">{todo[k]}</span><span className="grow t">{todo[k] > 1 ? many : one}</span><span className="c-cyan">Ouvrir</span></Link>)}</div></Panel>}
        <div className="tiles">
          <Tile k="En ligne maintenant" v={p.online + p.online_visitors} d={`dont ${plural(p.online_visitors, 'visiteur')} sans compte`} tone="cyan" />
          <Tile k="Comptes" v={p.accounts} d={p.today ? `+${p.today} aujourd'hui` : `+${num(p.d30)} en 30 jours`} to="/clients?k=user" />
          <Tile k="Nouveaux, 7 jours" v={p.d7} d={t === null ? `${num(p.prev7)} la semaine d'avant` : `${t > 0 ? '+' : ''}${t} % sur une semaine`} />
          <Tile k="Actifs, 30 jours" v={p.active30} d={`${num(p.active24)} en 24 h, ${num(p.active7)} en 7 jours`} />
          <Tile k="Commerçants" v={pro.merchants} d={`${plural(pro.establishments, 'établissement')}, dont ${pro.unmanaged} sans gérant`} to="/clients?k=merchant" />
          <Tile k="Prestataires" v={Object.values(pro.providers).reduce((x, y) => x + y, 0)} d={pro.provider_space_open ? `${num(pro.providers.live ?? 0)} en ligne` : 'Espace fermé au public'} to="/clients?k=provider" />
          <Tile k="LIVE en cours" v={c.lives_now} d={`${num(c.lives_planned)} programmés`} to="/contenus" />
          <Tile k="Publications en cours" v={c.posts_now} d={`${num(c.posts7)} en 7 jours`} to="/contenus" />
          <Tile k="Réservations du jour" v={r.today} d={`${num(r.created7)} prises en 7 jours${r.pending ? `, ${r.pending} en attente` : ''}`} to="/reservations" />
          <Tile k="BOOST en cours" v={m.boosts_now} to="/boost" d="Campagnes actives" />
          <Tile k="Abonnés NOYA+" v={m.noya_plus} d={`${m.noya_plus_comped} offerts, ${m.trials} essais`} to="/noya-plus" />
          <Tile k="Plantages ouverts" v={h.crash_groups} tone={h.crash_groups ? 'warn' : undefined} d="Défauts à corriger" to="/plantages" />
        </div></>
    }}</Wait>
    <Chips label="Période" value={days} onChange={setDays} options={[[7, '7 jours'], [30, '30 jours'], [90, '3 mois'], [365, '1 an']]} />
    <Wait q={s}>{({ days: d, series: x, active, accounts_before }) => { let n = accounts_before; const total = x.accounts.map((v) => (n += v)); return <div className="grid cols-2">
      <Panel title="Nombre de comptes"><LineChart labels={d} series={[{ name: 'Comptes', color: 'var(--s1)', values: total }]} /></Panel>
      <Panel title="Nouveaux comptes par jour"><BarChart name="Nouveaux comptes" labels={d} values={x.accounts} height={190} /></Panel>
      <Panel title="Réservations par jour"><BarChart name="Réservations" labels={d} values={x.reservations} color="var(--s2)" height={190} /></Panel>
      <Panel title="Activité par jour"><LineChart labels={d} series={[{ name: 'Publications', color: 'var(--s1)', values: x.posts }, { name: 'LIVE', color: 'var(--s2)', values: x.lives }, { name: 'J\'aime', color: 'var(--s3)', values: x.likes }, { name: 'Intentions', color: 'var(--s4)', values: x.attendance }]} /></Panel>
      {active?.some((v) => v !== null) && <Panel title="Comptes actifs par jour"><LineChart labels={d} series={[{ name: 'Actifs', color: 'var(--s1)', values: active }]} /></Panel>}
    </div> }}</Wait>
    <Panel title="En direct"><div style={{ marginBottom: 8 }}><Chips label="Filtrer le fil" value={from} onChange={setFrom} options={[['all', 'Tout'], ['account', 'Comptes'], ['resa', 'Réservations'], ['post', 'Publications'], ['live', 'LIVE'], ['alert', 'Alertes']]} /></div>
      <Wait q={feed}>{(all) => { const l = all.filter((x) => from === 'all' || x.kind === from); return l.length ? <div className="list">{l.slice(0, 30).map((x) => <Link key={x.kind + x.ref + x.at} className="row" to={to(x)}><Icon name={ICON[x.kind]} /><div className="grow"><div className="t">{x.title}</div><div className="s">{x.detail}</div></div><span className="faint small">{ago(x.at)}</span></Link>)}</div> : <Empty text="Rien de récent." /> }}</Wait></Panel>
  </div>
}
