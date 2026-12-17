// Activité : contenus, réservations, boîte de réception.
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { rpc, useLive, usePages } from '../lib/api'
import { ago, date, dateTime, plural } from '../lib/format'
import { RESA, label } from '../lib/labels'
import { Ask, Chips, Head, Note, Pages, Panel, Tag, Tile, Wait, useToast } from '../ui/bits'
import Icon from '../ui/icons'

const KIND = { live: 'LIVE', offer: 'Offre', news: 'Actualité' }
export function Content() {
  const [kind, setKind] = useState('now'), [ask, setAsk] = useState(null)
  const p = usePages((l) => rpc('cockpit_content', { p_kind: kind, p_before: l?.at ?? null, p_limit: 30 }), [kind], 30)
  return <div className="page"><Head title="LIVE et publications"><button className="btn icon" onClick={p.reload} aria-label="Actualiser"><Icon name="refresh" /></button></Head>
    <Chips label="Type" value={kind} onChange={setKind} options={[['now', 'En ce moment'], ['live', 'LIVE'], ['offer', 'Offres'], ['news', 'Actualités'], ['all', 'Tout']]} />
    <Panel><Pages p={p} empty="Rien en ce moment.">{(x) => <div key={x.id} className="row" style={{ alignItems: 'flex-start' }}>{x.image_url ? <img className="shot" src={x.image_url} alt="" loading="lazy" /> : <span className="shot" style={{ display: 'grid', placeItems: 'center' }}><Icon name={x.kind === 'live' ? 'live' : 'book'} /></span>}
      <div className="grow"><div className="t">{x.title || KIND[x.kind]}</div><Link className="s c-cyan" to={`/clients/merchant/${x.establishment_id}`}>{x.establishment}</Link><div className="s">{x.description?.slice(0, 180)}</div><div className="faint small">{KIND[x.kind]}, {x.state === 'planned' ? `prévu ${dateTime(x.at)}` : ago(x.at)}{x.end_at && x.state === 'active' ? `, jusqu'au ${dateTime(x.end_at)}` : ''}{x.reactions ? `, ${plural(x.reactions, x.kind === 'live' ? 'participant' : 'j\'aime', x.kind === 'live' ? 'participants' : 'j\'aime')}` : ''}</div>
        {x.state !== 'ended' && <button className="btn sm danger" style={{ marginTop: 8 }} onClick={() => setAsk(x)}>{x.kind === 'live' ? 'Arrêter' : 'Retirer'}</button>}</div><Tag tone={{ active: 'ok', planned: 'info' }[x.state]}>{{ active: 'En cours', planned: 'Programmé', ended: 'Terminé' }[x.state]}</Tag></div>}</Pages></Panel>
    {ask && <Ask title={ask.kind === 'live' ? 'Arrêter ce LIVE ?' : 'Retirer cette publication ?'} text="Les utilisateurs ne la verront plus. Le gérant est prévenu avec votre motif." danger action={ask.kind === 'live' ? 'Arrêter' : 'Retirer'} fields={[{ id: 'reason', label: 'Motif, envoyé au gérant', required: true, area: true, max: 200 }]} onClose={(ok) => { setAsk(null); if (ok) p.reload() }} run={(v) => rpc('cockpit_stop_content', { p_kind: ask.kind === 'live' ? 'live' : 'post', p_id: ask.id, p_reason: v.reason })} />}</div>
}

export function Reservations() {
  const [kind, setKind] = useState('upcoming'), q = useLive(() => rpc('cockpit_reservations', { p_kind: kind, p_limit: 100 }), [kind], 20_000)
  return <div className="page"><Head title="Réservations" /><Note icon="lock">Le nom et les coordonnées des clients ne sont pas montrés : ils appartiennent à l'établissement.</Note>
    <Wait q={q}>{(d) => <><div className="tiles">{Object.entries(d.by_status).map(([k, n]) => <Tile key={k} k={label(RESA, k)} v={n} d="sur 30 jours" />)}</div>
      <Chips label="Liste" value={kind} onChange={setKind} options={[['upcoming', 'À venir'], ['pending', 'En attente'], ['all', 'Dernières reçues']]} />
      <Panel>{d.items.length ? <table className="stack"><thead><tr><th>Établissement</th><th>Pour le</th><th>Personnes</th><th>Origine</th><th>Reçue</th><th>État</th></tr></thead><tbody>{d.items.map((x) => <tr key={x.id}><td className="full"><Link className="c-cyan" to={`/clients/merchant/${x.establishment_id}`}>{x.establishment}</Link></td><td>{dateTime(x.start_time)}</td><td className="num">{x.party_size} pers.</td><td>{x.origin}</td><td className="faint">{ago(x.created_at)}</td><td><Tag tone={{ confirmed: 'ok', pending: 'warn' }[x.status]}>{label(RESA, x.status)}</Tag></td></tr>)}</tbody></table> : <p className="muted">Aucune réservation.</p>}</Panel>
      <Panel title="Demandes de privatisation">{d.privatisations.length ? <div className="list">{d.privatisations.map((x) => <div key={x.id} className="row"><div className="grow"><div className="t">{x.establishment}</div><div className="s">{[x.event_type, x.party_size && `${x.party_size} personnes`, x.event_date && date(x.event_date)].filter(Boolean).join(', ')}</div></div><Tag tone={x.status === 'pending' ? 'warn' : ''}>{label({ ...RESA, accepted: 'Acceptée', declined: 'Refusée' }, x.status)}</Tag></div>)}</div> : <p className="muted">Aucune demande.</p>}</Panel></>}</Wait></div>
}

const TABS = [['support', 'Demandes d\'aide'], ['lead', 'Partenaires'], ['deployment', 'Déploiement'], ['ios', 'Attente iPhone']]
export function Inbox() {
  const [sp, setSp] = useSearchParams(), tab = TABS.some(([k]) => k === sp.get('t')) ? sp.get('t') : 'support', [todo, setTodo] = useState(true), [ask, setAsk] = useState(null), toast = useToast()
  const q = useLive(() => rpc('cockpit_inbox', { p_kind: tab }), [tab], 30_000)
  const reopen = async (x) => { try { await rpc('cockpit_set_handled', { p_kind: tab, p_id: x.id, p_handled: false }); q.refresh() } catch (e) { toast(e.message, true) } }
  return <div className="page"><Head title="Boîte de réception" /><Chips label="Boîte" value={tab} onChange={(t) => setSp({ t }, { replace: true })} options={TABS} />
    {tab !== 'ios' && <Chips label="État" value={todo ? 'todo' : 'all'} onChange={(v) => setTodo(v === 'todo')} options={[['todo', 'À traiter'], ['all', 'Toutes']]} />}
    <Panel><Wait q={q}>{(all) => { const l = all.filter((x) => tab === 'ios' || !todo || !x.handled_at); return l.length ? <div className="list">{l.map((x) => <div key={x.id} className="row" style={{ alignItems: 'flex-start' }}><div className="grow"><div className="t">{x.subject && tab === 'support' ? x.subject : x.title}</div><div className="s">{[tab === 'support' ? x.title : tab === 'ios' ? null : x.subject, x.city, x.phone].filter(Boolean).join(', ')}</div>
      {x.message && <p style={{ margin: '6px 0', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{x.message}</p>}<div className="faint small">{dateTime(x.created_at)}{x.handled_at ? `. Traitée le ${date(x.handled_at)}${x.handled_note ? ` : ${x.handled_note}` : ''}` : ''}{x.email_sent === false ? '. L\'e-mail d\'alerte n\'est pas parti.' : ''}</div>
      <div className="head" style={{ marginTop: 8 }}>{x.email && <a className="btn sm" href={`mailto:${x.email}?subject=${encodeURIComponent(`NOYA LIVE : ${x.subject ?? 'votre demande'}`)}`}>Répondre</a>}{tab !== 'ios' && (x.handled_at ? <button className="btn sm ghost" onClick={() => reopen(x)}>Rouvrir</button> : <button className="btn sm" onClick={() => setAsk(x)}><Icon name="check" size={16} />Marquer traitée</button>)}</div></div></div>)}</div> : <p className="muted">Rien à traiter.</p> }}</Wait></Panel>
    {ask && <Ask title="Marquer comme traitée" action="Enregistrer" fields={[{ id: 'note', label: 'Note (facultatif)' }]} onClose={(ok) => { setAsk(null); if (ok) q.refresh() }} run={(v) => rpc('cockpit_set_handled', { p_kind: tab, p_id: ask.id, p_handled: true, p_note: v.note || null })} />}</div>
}
