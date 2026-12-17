// Fichier clients : une liste unique, une fiche unique par client, exports tracés.
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { rpc, useLive, usePages } from '../lib/api'
import { ago, date, dateTime, euros, num, plural } from '../lib/format'
import { ACCOUNTING_COLUMNS, CLIENT_COLUMNS, PAYMENT_COLUMNS, download, toCsv } from '../lib/csv'
import { ACTIONS, KINDS, RESA, STATES, label, stateTone } from '../lib/labels'
import { Ask, Avatar, Chips, Empty, Facts, Head, Modal, Note, Pages, Panel, SearchField, Tag, Tile, Wait, useToast } from '../ui/bits'
import Icon from '../ui/icons'
import { ProviderDossier } from './Providers'

const FILTERS = [['all', 'Tous'], ['new', 'Nouveaux'], ['paying', 'Payants'], ['asleep', 'Inactifs 30 j'], ['follow_up', 'À rappeler'], ['incomplete', 'Incomplets'], ['suspended', 'Suspendus']]
const stamp = () => new Date().toISOString().slice(0, 10)
const fileNo = (n) => `C-${n}`

export function Clients() {
  const [sp, setSp] = useSearchParams(), kind = KINDS[sp.get('k')] ? sp.get('k') : 'all', [filter, setFilter] = useState('all'), [query, setQuery] = useState(''), [exp, setExp] = useState(null)
  const counts = useLive(() => rpc('cockpit_client_counts'), [], 60_000), c = counts.data ?? {}
  const p = usePages((last) => rpc('cockpit_clients', { p_kind: kind, p_query: query || null, p_filter: filter, p_before: last?.no ?? null, p_limit: 30 }), [kind, query, filter], 30)
  const set = (k) => setSp(k === 'all' ? {} : { k }, { replace: true })
  return <div className="page"><Head title="Fichier clients"><button className="btn" onClick={() => setExp('menu')}><Icon name="download" size={18} />Exporter</button></Head>
    <SearchField value={query} onChange={setQuery} placeholder="Nom, e-mail, téléphone, ville, SIRET, étiquette ou n° de client" />
    <Chips label="Type de client" value={kind} onChange={set} options={[['all', 'Tous', (c.user ?? 0) + (c.merchant ?? 0) + (c.provider ?? 0)], ['user', 'Utilisateurs', c.user], ['merchant', 'Commerçants', c.merchant], ['provider', 'Prestataires', c.provider]]} />
    <Chips label="Filtre" value={filter} onChange={setFilter} options={FILTERS.map(([id, t]) => [id, t, id === 'follow_up' ? c.follow_up : 0])} />
    <Panel><Pages p={p} empty="Aucun client ne correspond.">{(x) => <Link key={x.no} className="row" to={`/clients/${x.kind}/${x.ref}`}><Avatar url={x.avatar_url} name={x.name} />
      <div className="grow"><div className="t">{x.name}</div><div className="s">{[x.email, x.city].filter(Boolean).join(', ') || 'Coordonnées à compléter'}</div>
        <div className="s faint">{fileNo(x.no)}, {KINDS[x.kind].toLowerCase()}{x.role ? `, ${x.role}` : ''}{x.paid > 0 ? `, ${euros(x.paid)} encaissés` : ''}</div></div>
      <div style={{ display: 'grid', gap: 5, justifyItems: 'end' }}><Tag tone={stateTone(x.status)}>{label(STATES, x.status)}</Tag>{x.plan && <Tag tone="info">{x.plan}</Tag>}<span className="faint small">{ago(x.last_seen)}</span></div></Link>}</Pages></Panel>
    {exp === 'menu' && <Modal title="Exporter" onClose={() => setExp(null)}><div className="grid">
      <button className="btn" onClick={() => setExp('clients')}>La liste affichée, complète (Excel)</button><button className="btn" onClick={() => setExp('tiers')}>Clients professionnels pour la comptabilité</button><button className="btn" onClick={() => setExp('payments')}>Encaissements pour la comptabilité</button>
      <p className="muted small">Ces fichiers contiennent des données personnelles : gardez-les en lieu sûr et supprimez-les après usage. Chaque export est inscrit au journal.</p></div></Modal>}
    {exp && exp !== 'menu' && <Export what={exp} filters={{ kind, query, filter }} onClose={() => setExp(null)} />}
  </div>
}

function Export({ what, filters, onClose }) {
  const toast = useToast(), pay = what === 'payments', y = new Date().getFullYear()
  return <Ask title={{ clients: 'Exporter la liste des clients', tiers: 'Exporter les clients professionnels', payments: 'Exporter les encaissements' }[what]} action="Télécharger" done="Fichier téléchargé." onClose={onClose}
    text={pay ? 'Abonnements et BOOST payés. Les achats NOYA+ sont encaissés par Google ou Apple : leurs montants sont dans leurs relevés.' : what === 'tiers' ? 'Commerçants et prestataires, au format demandé par la plupart des logiciels de comptabilité.' : 'Le fichier reprend le type, le filtre et la recherche en cours.'}
    fields={[...(pay ? [{ id: 'from', label: 'Du', type: 'date', value: `${y}-01-01`, required: true }, { id: 'to', label: 'Au', type: 'date', value: stamp(), required: true }] : []), { id: 'reason', label: 'Motif de l\'export', required: true, value: what === 'clients' ? '' : 'Comptabilité', hint: 'Inscrit au journal.' }]}
    run={async (v) => {
      const own = what === 'clients' ? { p_kind: filters.kind, p_query: filters.query || null, p_filter: filters.filter } : {}
      let rows = await rpc('cockpit_export', { p_what: pay ? 'payments' : 'clients', p_reason: v.reason, ...own, ...(pay ? { p_from: v.from, p_to: v.to } : {}) })
      if (what === 'tiers') rows = rows.filter((r) => r.kind !== 'user')
      if (!rows.length) { toast('Rien à exporter pour cette sélection.', true); throw new Error('Aucune ligne pour cette sélection.') }
      const cols = { clients: CLIENT_COLUMNS, tiers: ACCOUNTING_COLUMNS, payments: PAYMENT_COLUMNS }[what]
      download(`noya-live-${{ clients: 'clients', tiers: 'clients-comptabilite', payments: 'encaissements' }[what]}-${stamp()}.csv`, toCsv(cols, rows.map((r) => ({ ...r, status: STATES[r.status] ?? r.status }))))
    }} />
}

export function Client() {
  const { kind, id } = useParams(), [ask, setAsk] = useState(null), [note, setNote] = useState(''), toast = useToast()
  const q = useLive(() => rpc('cockpit_client', { p_kind: kind, p_ref: id }), [kind, id])
  const act = async (f, ok) => { try { await f(); toast(ok); q.refresh() } catch (e) { toast(e.message, true) } }
  return <div className="page"><Wait q={q}>{(c) => <>
    <Head title={c.name} back={`/clients?k=${kind}`}><Tag>{fileNo(c.no)}</Tag><Tag tone="info">{KINDS[kind]}</Tag><Tag tone={stateTone(c.status)}>{label(STATES, c.status)}</Tag></Head>
    <div className="tiles"><Tile k="Client depuis" v={date(c.created_at)} /><Tile k="Dernière activité" v={ago(c.last_seen)} /><Tile k="Offre" v={c.plan ?? 'Gratuit'} /><Tile k="Encaissé" v={euros(c.paid)} d={plural(c.payments.length, 'paiement')} /></div>
    <div className="grid side"><div className="grid">
      <Panel title="Coordonnées"><Facts rows={[c.contact && ['Contact', c.contact], ['E-mail', c.email && <a key="m" href={`mailto:${c.email}`}>{c.email}</a>], ['Téléphone', c.phone && <a key="t" href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}>{c.phone}</a>],
        kind === 'merchant' && ['Adresse', [c.street, [c.zip, c.city].filter(Boolean).join(' ')].filter(Boolean).join(', ') || null], kind !== 'merchant' && ['Ville', c.city],
        kind !== 'user' && ['SIRET', c.siret && <>{c.siret} <Tag tone={c.siret_verified ? 'ok' : 'warn'}>{c.siret_verified ? 'Vérifié' : 'Non vérifié'}</Tag></>], kind !== 'user' ? ['Activité', c.role] : c.role && ['Rôle', c.role]]} /></Panel>
      {kind === 'user' && <UserPart id={id} />}{kind === 'merchant' && <MerchantPart id={id} />}{kind === 'provider' && <ProviderDossier id={id} onChange={q.refresh} />}
      <Panel title="Paiements">{c.payments.length ? <div className="scroll"><table className="stack"><thead><tr><th>Date</th><th>Libellé</th><th>Référence</th><th className="r">Montant</th></tr></thead><tbody>{c.payments.map((p, i) => <tr key={i}><td>{date(p.at)}</td><td className="full">{p.label}</td><td className="full faint">{p.number ?? ''}</td><td className="r num">{euros(p.ttc)}</td></tr>)}</tbody></table></div> : <p className="muted">{kind === 'user' ? 'Aucun paiement direct. Un abonnement NOYA+ est encaissé par Google ou Apple.' : 'Aucun paiement.'}</p>}</Panel>
    </div><div className="grid">
      <Panel title="Suivi" action={<button className="btn sm" onClick={() => setAsk('follow')}>Modifier</button>}><Facts rows={[['À rappeler le', c.follow_up ? date(c.follow_up) : 'Aucun rappel'], ['Étiquettes', c.tags.length ? <span key="g" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{c.tags.map((t) => <Tag key={t}>{t}</Tag>)}</span> : 'Aucune']]} /></Panel>
      <Panel title="Notes internes"><div className="grid"><textarea className="field" maxLength={2000} placeholder="Appel, demande, accord commercial…" aria-label="Nouvelle note" value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="btn" disabled={!note.trim()} onClick={() => act(async () => { await rpc('cockpit_client_note', { p_no: c.no, p_body: note }); setNote('') }, 'Note ajoutée.')}>Ajouter la note</button>
        <div className="list">{c.notes.map((n) => <div key={n.id} className="row"><div className="grow"><div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{n.body}</div><div className="faint small">{dateTime(n.at)}, {n.admin ?? 'administrateur supprimé'}</div></div><button className="btn icon ghost" aria-label="Supprimer la note" onClick={() => setAsk({ note: n })}><Icon name="close" size={17} /></button></div>)}</div>
        <p className="faint small">Restez factuel : le client peut demander à lire ce que vous écrivez sur lui.</p></div></Panel>
      <Panel title="Dossiers liés">{c.links.length ? <div className="list">{c.links.map((l) => <Link key={l.no} className="row" to={`/clients/${l.kind}/${l.ref}`}><div className="grow"><div className="t">{l.name}</div><div className="s">{KINDS[l.kind]}</div></div><span className="faint small">{fileNo(l.no)}</span></Link>)}</div> : <p className="muted">Aucun autre dossier pour ce client.</p>}</Panel>
      <Panel title="Demandes d'aide">{c.requests.length ? <div className="list">{c.requests.map((r) => <Link key={r.id} className="row" to="/boite"><div className="grow"><div className="t">{r.subject || r.category}</div><div className="s">{date(r.at)}</div></div><Tag tone={r.done ? 'ok' : 'warn'}>{r.done ? 'Traitée' : 'À traiter'}</Tag></Link>)}</div> : <p className="muted">Aucune demande.</p>}</Panel>
    </div></div>
    {ask === 'follow' && <Ask title="Suivi du client" action="Enregistrer" onClose={(ok) => { setAsk(null); if (ok) q.refresh() }} fields={[{ id: 'date', label: 'À rappeler le', type: 'date', value: c.follow_up ?? '', hint: 'Laissez vide pour retirer le rappel.' }, { id: 'tags', label: 'Étiquettes, séparées par des virgules', value: c.tags.join(', ') }]}
      run={(v) => rpc('cockpit_client_set', { p_no: c.no, p_tags: v.tags.split(','), p_follow_up: v.date || null })} />}
    {ask?.note && <Ask title="Supprimer cette note ?" text={ask.note.body.slice(0, 200)} action="Supprimer" danger onClose={(ok) => { setAsk(null); if (ok) q.refresh() }} run={() => rpc('cockpit_client_note', { p_no: c.no, p_delete_id: ask.note.id })} />}
  </>}</Wait></div>
}

const History = ({ items }) => items.length > 0 && <Panel title="Actions d'administration"><div className="list">{items.map((h, i) => <div key={i} className="row"><div className="grow"><div className="t">{label(ACTIONS, h.action)}</div><div className="s">{h.reason}</div></div><span className="faint small">{dateTime(h.at)}</span></div>)}</div></Panel>

function UserPart({ id }) {
  const q = useLive(() => rpc('cockpit_user', { p_id: id }), [id]), [ask, setAsk] = useState(null)
  return <Wait q={q} rows={2}>{(u) => <>
    <Panel title="Compte"><Facts rows={[['E-mail confirmé', u.confirmed ? 'Oui' : 'Non'], ['Dernière connexion', dateTime(u.last_sign_in)], ['Appareils connectés', num(u.sessions)], ['Pseudo', u.username], u.banned_until && ['Suspendu jusqu\'au', new Date(u.banned_until).getFullYear() > 2100 ? 'Sans limite' : dateTime(u.banned_until)], ['Avertissements', num(u.warning_count)]]} />
      {u.is_admin ? <div style={{ marginTop: 14 }}><Note icon="lock">Compte administrateur : il ne peut pas être suspendu d'ici.</Note></div> : <div className="head" style={{ marginTop: 14 }}><button className="btn sm" onClick={() => setAsk('sign_out')}>Déconnecter partout</button>{u.banned_until ? <button className="btn sm" onClick={() => setAsk('reinstate')}>Réactiver le compte</button> : <button className="btn sm danger" onClick={() => setAsk('suspend')}>Suspendre le compte</button>}</div>}</Panel>
    <Panel title="Usage"><div className="tiles"><Tile k="Réservations" v={u.counts.reservations} /><Tile k="Favoris" v={u.counts.favorites} /><Tile k="J'aime" v={u.counts.likes} /><Tile k="Offres utilisées" v={u.counts.offers} /><Tile k="Signalements reçus" v={u.counts.reports} tone={u.counts.reports ? 'warn' : undefined} /></div></Panel>
    {u.entitlements.length > 0 && <Panel title="Abonnements">{u.entitlements.map((e, i) => <Facts key={i} rows={[['Offre', e.kind === 'noya_plus' ? 'NOYA+' : e.kind], ['État', e.status === 'active' ? 'Actif' : e.status], ['Origine', e.comped ? 'Offert' : e.source], ['Jusqu\'au', date(e.until)]]} />)}</Panel>}
    {u.devices.length > 0 && <Panel title="Téléphones"><div className="list">{u.devices.map((d, i) => <div className="row" key={i}><div className="grow"><div className="t">{d.platform === 'ios' ? 'iPhone' : 'Android'}, version {d.version ?? 'inconnue'}</div><div className="s">{ago(d.last_seen)}</div></div>{d.invalid && <Tag tone="warn">Notifications perdues</Tag>}</div>)}</div></Panel>}
    <History items={u.history} />
    {ask && <Ask title={{ suspend: 'Suspendre ce compte ?', reinstate: 'Réactiver ce compte ?', sign_out: 'Déconnecter ce compte partout ?' }[ask]} danger={ask === 'suspend'} action={{ suspend: 'Suspendre', reinstate: 'Réactiver', sign_out: 'Déconnecter' }[ask]}
      text={{ suspend: 'La personne est déconnectée et ne peut plus se connecter. Vous pourrez la réactiver.', reinstate: 'La personne pourra de nouveau se connecter.', sign_out: 'La personne devra se reconnecter sur chacun de ses appareils.' }[ask]}
      fields={[...(ask === 'suspend' ? [{ id: 'days', label: 'Durée', options: [['', 'Sans limite'], ['1', '1 jour'], ['7', '7 jours'], ['30', '30 jours']] }] : []), { id: 'reason', label: 'Motif, pour le journal', required: true, area: true }]} onClose={(ok) => { setAsk(null); if (ok) q.refresh() }}
      run={(v) => rpc('cockpit_user_access', { p_id: id, p_action: ask, p_reason: v.reason, p_until: v.days ? new Date(Date.now() + v.days * 86400_000).toISOString() : null })} />}
  </>}</Wait>
}

function MerchantPart({ id }) {
  const q = useLive(() => rpc('cockpit_establishment', { p_id: id }), [id]), [ask, setAsk] = useState(null), done = (ok) => { setAsk(null); if (ok) q.refresh() }, set = (p, v) => rpc('cockpit_set_establishment', { p_id: id, p, p_reason: v.reason }), reason = { id: 'reason', label: 'Motif, pour le journal', required: true }
  return <Wait q={q} rows={2}>{(e) => <>
    <Panel title="Gérants et équipe">{e.managers.length ? <div className="list">{e.managers.map((m) => <Link key={m.id} className="row" to={`/clients/user/${m.id}`}><div className="grow"><div className="t">{m.email}</div><div className="s">Vu {ago(m.last_seen)}</div></div><Tag>{{ owner: 'Propriétaire', manager: 'Gérant' }[m.role] ?? m.role}</Tag></Link>)}</div> : <Note tone="warn">Aucun gérant : personne ne peut répondre aux clients de cet établissement.</Note>}<p className="muted small" style={{ marginTop: 8 }}>{plural(e.staff, 'membre')} dans l'équipe</p></Panel>
    <Panel title="Réglages"><Facts rows={[['Réservations', e.reservations_enabled ? 'Ouvertes' : 'Fermées'], ['Privatisation', e.privatisation_enabled ? 'Ouverte' : 'Fermée'], ['Lien de réservation', e.reservation_slug], ['Vitrine', e.vitrine_published ? 'En ligne' : 'Pas en ligne'], ['Annuaire des prestataires', e.presta_hidden ? 'Masqué par vous' : e.presta_visible ? 'Visible' : 'Non visible'], ['Position sur la carte', e.geocoding_status]]} />
      {e.whatsapp_incomplete && <div style={{ marginTop: 10 }}><Note tone="warn">WhatsApp est activé sans numéro.</Note></div>}
      <div className="head" style={{ marginTop: 14 }}><button className="btn sm" onClick={() => setAsk('resa')}>{e.reservations_enabled ? 'Fermer' : 'Ouvrir'} les réservations</button><button className="btn sm" onClick={() => setAsk('slug')}>Changer le lien</button><button className="btn sm" onClick={() => setAsk('hide')}>{e.presta_hidden ? 'Rendre visible' : 'Masquer'} aux prestataires</button></div></Panel>
    <Panel title="Activité"><div className="tiles"><Tile k="Favoris" v={e.favorites} />{Object.entries(e.resa).map(([k, n]) => <Tile key={k} k={`Réservations : ${label(RESA, k).toLowerCase()}`} v={n} d="sur 90 jours" />)}</div>
      <div className="list" style={{ marginTop: 10 }}>{e.lives.map((l) => <div className="row" key={l.id}><Icon name="live" /><div className="grow"><div className="t">{l.label || 'LIVE'}</div><div className="s">{dateTime(l.started_at ?? l.scheduled_start_at)}</div></div><Tag tone={l.status === 'LIVE' ? 'ok' : ''}>{{ LIVE: 'En cours', PENDING: 'Programmé' }[l.status] ?? 'Terminé'}</Tag></div>)}
        {e.posts.map((p) => <div className="row" key={p.id}><Icon name="book" /><div className="grow"><div className="t">{p.title}</div><div className="s">{p.is_exclu ? 'Offre' : 'Actualité'} du {date(p.created_at)}, {plural(p.likes_count ?? 0, 'j\'aime', 'j\'aime')}</div></div><Tag tone={p.active ? 'ok' : ''}>{p.active ? 'En cours' : 'Terminée'}</Tag></div>)}</div>{!e.lives.length && !e.posts.length && <Empty text="Aucune publication." icon="book" />}</Panel>
    {e.subscriptions.length > 0 && <Panel title="Abonnements">{e.subscriptions.map((s, i) => <Facts key={i} rows={[['Service', s.service], ['Formule', s.plan], ['État', s.status === 'active' ? 'Actif' : s.status], ['Origine', s.comped ? 'Offert' : 'Payé'], ['Jusqu\'au', date(s.until)]]} />)}</Panel>}
    <History items={e.history} />
    {ask === 'resa' && <Ask title={e.reservations_enabled ? 'Fermer les réservations ?' : 'Ouvrir les réservations ?'} text={e.reservations_enabled ? 'Les clients ne pourront plus réserver. Les réservations déjà prises restent valables.' : 'Les clients pourront réserver dans cet établissement.'} action="Confirmer" danger={e.reservations_enabled} fields={[reason]} run={(v) => set({ reservations_enabled: !e.reservations_enabled }, v)} onClose={done} />}
    {ask === 'slug' && <Ask title="Changer le lien de réservation" text="L'ancien lien ne marchera plus : prévenez le gérant s'il l'a déjà diffusé ou imprimé." action="Changer" danger fields={[{ id: 'slug', label: 'Nouveau lien', value: e.reservation_slug ?? '', required: true, min: 2, max: 60, hint: 'Lettres minuscules, chiffres et tirets.' }, reason]} run={(v) => set({ reservation_slug: v.slug.trim() }, v)} onClose={done} />}
    {ask === 'hide' && <Ask title={e.presta_hidden ? 'Rendre visible aux prestataires ?' : 'Masquer aux prestataires ?'} action="Confirmer" fields={[reason]} run={(v) => set({ presta_hidden: !e.presta_hidden }, v)} onClose={done} />}
  </>}</Wait>
}
