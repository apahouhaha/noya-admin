// Prestataires : fiches à valider, dossier complet, signalements. Les règles (motif, SIRET, autorisation) sont revérifiées par le serveur.
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError, callFunction, privateFile, rpc, useLive, usePages } from '../lib/api'
import { ago, bytes, date, dateTime } from '../lib/format'
import { ACTIONS, DOCS, MANUAL, MEASURES, REASONS, REPORT_STATUS, STATES, TARGETS, label, stateTone } from '../lib/labels'
import { Ask, Avatar, Chips, Facts, Head, Modal, Note, Pages, Panel, SearchField, Tag, Wait, useToast } from '../ui/bits'
import Icon from '../ui/icons'

// Photos en attente de validation : espace privé, lu avec l'identité de l'administrateur, gardé en mémoire le temps de la session.
const cache = new Map()
const read = (path) => { if (!cache.has(path)) cache.set(path, privateFile('provider-media', path).catch((e) => { cache.delete(path); throw e })); return cache.get(path) }
function useMedia(path) {
  const [s, set] = useState({ path: null, url: null })
  useEffect(() => { let live = true; if (path) read(path).then((url) => live && set({ path, url }), () => {}); return () => { live = false } }, [path])
  return s.path === path ? s.url : null
}
const Logo = ({ path, name }) => <Avatar url={useMedia(path)} name={name} />
function Shot({ m, onOpen }) {
  const url = useMedia(m.thumb_path ?? m.path)
  return <button onClick={() => onOpen(m)} style={{ border: 0, padding: 0, background: 'none', cursor: 'pointer' }} aria-label={m.title ?? 'Agrandir la photo'}>{url ? <img className="shot" src={url} alt="" /> : <span className="shot" style={{ display: 'block' }} />}</button>
}
function Photo({ m, onClose }) { const url = useMedia(m.path); return <Modal title={m.title ?? 'Photo de la vitrine'} onClose={onClose}>{url ? <img src={url} alt="" style={{ width: '100%', borderRadius: 12 }} /> : <div className="skeleton" />}</Modal> }
const PAGE = 20

export function Providers() {
  const [state, setState] = useState('pending'), [query, setQuery] = useState('')
  const o = useLive(() => rpc('b2b_admin_overview'), [], 30_000), n = o.data?.providers ?? {}
  const p = usePages((l) => rpc('b2b_admin_providers', { p_state: state === 'all' ? null : state, p_query: query || null, p_after: l?.sort_key ?? null, p_after_id: l?.user_id ?? null, p_limit: PAGE }), [state, query], PAGE)
  return <div className="page"><Head title="Fiches prestataires" />
    {o.data && !o.data.space_open && <Note icon="lock">L'espace prestataires est fermé au public. Vous l'ouvrirez depuis Réglages quand vous serez prêt.</Note>}
    <SearchField value={query} onChange={setQuery} placeholder="Nom, ville ou SIRET" />
    <Chips label="État" value={state} onChange={setState} options={[['pending', 'À valider', n.pending], ...['changes_requested', 'live', 'offline', 'suspended', 'rejected', 'draft'].map((s) => [s, STATES[s], n[s]]), ['all', 'Toutes']]} />
    <Panel><Pages p={p} empty={state === 'pending' ? 'Aucune fiche à valider.' : 'Aucune fiche.'}>{(x) => <Link key={x.user_id} className="row" to={`/clients/provider/${x.user_id}`}><Logo path={x.logo_path} name={x.company_name} />
      <div className="grow"><div className="t">{x.company_name || 'Fiche sans nom'}</div><div className="s">{[x.city, x.siret_check ? 'SIRET contrôlé' : 'SIRET à contrôler', x.documents > 0 && `${x.documents} justificatif(s)`].filter(Boolean).join(', ')}</div></div>
      <div style={{ display: 'grid', gap: 5, justifyItems: 'end' }}><Tag tone={stateTone(x.state)}>{STATES[x.state]}</Tag>{x.open_reports > 0 && <Tag tone="bad">Signalée</Tag>}<span className="faint small">{ago(x.submitted_at ?? x.created_at)}</span></div></Link>}</Pages></Panel></div>
}

export function ProviderDossier({ id, onChange }) {
  const q = useLive(() => rpc('b2b_admin_provider', { p_provider_id: id }), [id]), log = useLive(() => rpc('b2b_admin_history', { p_provider_id: id, p_limit: 50 }), [id])
  const [ask, setAsk] = useState(null), [busy, setBusy] = useState(false), [down, setDown] = useState(false), [manual, setManual] = useState(false), [auth, setAuth] = useState(false), [doc, setDoc] = useState(null), [photo, setPhoto] = useState(null), toast = useToast()
  const reload = () => { q.refresh(); log.refresh(); onChange?.() }
  async function siret() {
    setBusy(true)
    try { const r = await callFunction('b2b-siret-check', { provider_id: id }); setDown(r.state === 'unavailable'); if (r.state === 'changed') throw new ApiError('review_changed'); toast(r.state === 'unavailable' ? 'Service de l\'INSEE indisponible. Réessayez plus tard.' : 'Vérification terminée.', r.state === 'unavailable') } catch (e) { toast(e.message, true) }
    setBusy(false); reload()
  }
  async function open(d) { try { await rpc('b2b_admin_open_document', { p_id: d.id }); setDoc({ ...d, url: await privateFile('provider-documents', d.path) }) } catch (e) { toast(e.message, true) } }
  return <Wait q={q} rows={3}>{(d) => {
    const p = d.profile, s = d.siret_auto, hasAuth = d.documents.some((x) => x.kind === 'authorization'), ready = (p.siret_check || manual) && (!d.regulated || (auth && hasAuth)), B = (t, k, danger) => <button className={`btn ${danger ? 'danger' : ''}`} onClick={() => setAsk(k)}>{t}</button>
    const [tone, text] = { active: ['ok', 'Vérifié automatiquement par l\'INSEE'], closed: ['bad', 'INSEE : établissement fermé'], not_found: ['bad', 'INSEE : SIRET inconnu'] }[s?.state] ?? ['warn', down ? 'Service de l\'INSEE indisponible : aucune vérification automatique' : 'Pas encore vérifié automatiquement']
    return <>
      {d.manual_reasons.length > 0 && <Panel title="Pourquoi cette fiche vous attend"><div className="list">{d.manual_reasons.map((r) => <div className="row" key={r}><Icon name="alert" /><span>{label(MANUAL, r)}</span></div>)}</div></Panel>}
      {d.own && <Note icon="lock">C'est votre propre fiche : un autre administrateur doit la traiter.</Note>}
      {!d.own && <Panel title="Décision"><div className="grid">
        {d.state === 'pending' && <>{!p.siret_check && <label className="row" style={{ border: 0 }}><input type="checkbox" checked={manual} onChange={(e) => setManual(e.target.checked)} style={{ width: 22, height: 22 }} /><span><b>J'ai vérifié ce SIRET moi-même sur un site officiel</b><br /><span className="muted small">Enregistré comme contrôle manuel, jamais comme vérification automatique.</span></span></label>}
          {d.regulated && (hasAuth ? <label className="row" style={{ border: 0 }}><input type="checkbox" checked={auth} onChange={(e) => setAuth(e.target.checked)} style={{ width: 22, height: 22 }} /><b>J'ai contrôlé l'autorisation professionnelle</b></label> : <Note tone="warn">Activité réglementée : demandez d'abord le justificatif de l'autorisation professionnelle.</Note>)}
          <button className="btn main" disabled={!ready} onClick={() => setAsk('approved')}>Valider la fiche</button></>}
        <div className="head">{['pending', 'live', 'offline'].includes(d.state) && B('Demander des corrections', 'changes_requested')}{d.state === 'rejected' && B('Rouvrir', 'changes_requested')}{['pending', 'changes_requested'].includes(d.state) && B('Refuser', 'rejected', true)}{d.state === 'suspended' ? B('Réactiver', 'reinstated') : d.state !== 'draft' && d.state !== 'pending' && d.state !== 'rejected' && B('Suspendre', 'suspended', true)}</div>
        {p.review_note && <p className="muted">Dernier message envoyé : {p.review_note}</p>}{p.suspended_until && <p className="muted">Suspension jusqu'au {dateTime(p.suspended_until)}</p>}</div></Panel>}
      <Panel title="SIRET" action={<Tag tone={tone}>{text}</Tag>}><Facts rows={[['Numéro déclaré', p.siret], s && s.state !== 'not_found' && ['Nom officiel', s.masked ? 'Masqué à la demande de l\'entreprise' : s.name], s && ['Adresse', [s.street, [s.zip, s.city].filter(Boolean).join(' ')].filter(Boolean).join(', ') || null], s?.at && ['Vérifié le', dateTime(s.at)], p.siret_check === 'manual' && ['Contrôle', 'Fait à la main par un administrateur'], d.same_siret > 0 && ['Attention', `${d.same_siret} autre(s) profil(s) avec ce SIRET`], d.past_sanctions > 0 && ['Attention', 'Entreprise déjà refusée ou suspendue']]} />
        {p.siret && !d.own && <div className="head" style={{ marginTop: 12 }}><button className="btn sm" disabled={busy} onClick={siret}>{busy ? 'Vérification…' : s ? 'Vérifier de nouveau' : 'Vérifier auprès de l\'INSEE'}</button><a className="btn sm ghost" target="_blank" rel="noreferrer" href={`https://annuaire-entreprises.data.gouv.fr/etablissement/${encodeURIComponent(p.siret)}`}><Icon name="open" size={16} />Annuaire officiel</a></div>}</Panel>
      <Panel title="Justificatifs">{d.documents.length ? <div className="list">{d.documents.map((x) => <button key={x.id} className="row" onClick={() => open(x)}><Icon name="book" /><div className="grow"><div className="t">{label(DOCS, x.kind)}</div><div className="s">{x.file_name ?? 'Fichier'}, {date(x.created_at)}</div></div><span className="c-cyan">Ouvrir</span></button>)}</div> : <p className="muted">Aucun justificatif. Ils ne sont demandés qu'en cas d'anomalie.</p>}</Panel>
      <Panel title="Fiche publique"><div className="grid"><Facts rows={[['Présentation', p.bio], ['Savoir-faire', p.know_how], ['Autres activités', p.other_categories?.length ? p.other_categories.join(', ') : 'Aucune'], ['Rayon', p.intervention_radius && `${p.intervention_radius} km`], ['Tarif indicatif', p.price_indication], ['Site', p.website_url], ['Autorisation', p.authorization_number], ['Note', d.rating.count ? `${d.rating.average} sur 5 (${d.rating.count} avis)` : 'Pas encore d\'avis'], ['Formule', d.plan === 'plus' ? 'Presta+' : 'Gratuite']]} />
        {d.services.length > 0 && <div className="list">{d.services.map((x) => <div key={x.id} className="row"><div className="grow"><div className="t">{x.title}</div><div className="s">{x.description}</div></div><span>{x.price_indication}</span></div>)}</div>}
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto' }}>{d.media.filter((m) => m.path).map((m) => <Shot key={m.id} m={m} onOpen={setPhoto} />)}</div></div></Panel>
      {(d.reports.open > 0 || d.reports.action > 0) && <Panel title="Signalements"><p>{d.reports.open} en cours, {d.reports.action} suivi(s) d'une mesure. <Link className="c-cyan" to="/signalements">Ouvrir les signalements</Link></p></Panel>}
      <Panel title="Historique"><Wait q={log} rows={1} empty="Aucune action.">{(l) => <div className="list">{l.map((x) => <div key={x.id} className="row"><div className="grow"><div className="t">{label(ACTIONS, x.action)}</div><div className="s">{[x.message, x.note && `Note : ${x.note}`].filter(Boolean).join(' ')}</div><div className="faint small">{x.admin_name ?? 'Administrateur'}</div></div><span className="faint small">{dateTime(x.created_at)}</span></div>)}</div>}</Wait></Panel>
      {ask && <Decision kind={ask} d={d} manual={manual} auth={auth} onClose={(ok) => { setAsk(null); if (ok) reload() }} onConflict={reload} />}
      {photo && <Photo m={photo} onClose={() => setPhoto(null)} />}
      {doc && <DocView doc={doc} onClose={() => { URL.revokeObjectURL(doc.url); setDoc(null) }} />}
    </>
  }}</Wait>
}
function DocView({ doc, onClose }) {
  return <Modal title={label(DOCS, doc.kind)} onClose={onClose}>{doc.mime.startsWith('image/') ? <img src={doc.url} alt="Justificatif" style={{ width: '100%', borderRadius: 12 }} /> : <div className="grid"><object data={doc.url} type="application/pdf" style={{ width: '100%', height: '62dvh' }} aria-label="Justificatif"><p className="muted">Ce navigateur n'affiche pas les PDF ici.</p></object><a className="btn" href={doc.url} target="_blank" rel="noreferrer">Ouvrir en grand</a></div>}</Modal>
}
const TEXTS = {
  approved: ['Valider cette fiche ?', 'Valider', 'Fiche validée.', 'La vitrine devient visible des commerçants.'], changes_requested: ['Demander des corrections', 'Envoyer la demande', 'Demande envoyée.', 'Le prestataire reçoit ce message.'], rejected: ['Refuser cette fiche', 'Refuser', 'Fiche refusée.', 'Le prestataire reçoit ce motif et peut le contester.'],
  suspended: ['Suspendre ce prestataire', 'Suspendre', 'Espace suspendu.', 'Sa vitrine disparaît et sa messagerie est bloquée. Il reçoit ce motif.'], reinstated: ['Réactiver ce prestataire ?', 'Réactiver', 'Espace réactivé.', 'Sa vitrine et ses messages redeviennent accessibles.'],
}
const DURATION = { id: 'days', label: 'Durée', options: [['', 'Sans limite'], ['7', '7 jours'], ['30', '30 jours'], ['90', '3 mois']] }, until = (v) => (v.days ? new Date(Date.now() + v.days * 86400_000).toISOString() : null)
function Decision({ kind, d, manual, auth, onClose, onConflict }) {
  const [title, action, done, text] = TEXTS[kind], msg = ['changes_requested', 'rejected', 'suspended'].includes(kind)
  return <Ask title={title} action={action} done={done} text={text} danger={['rejected', 'suspended'].includes(kind)} onClose={onClose}
    fields={[...(msg ? [{ id: 'message', label: 'Message envoyé au prestataire', area: true, required: true, min: 10 }] : []), ...(kind === 'suspended' ? [DURATION] : []), { id: 'note', label: 'Note interne (facultatif)' }]}
    run={async (v) => { try { await rpc('b2b_admin_decide', { p_provider_id: d.profile.user_id, p_decision: kind, p_review_key: d.review_key, p_message: v.message || null, p_note: v.note || null, p_siret_manual: kind === 'approved' && manual && !d.profile.siret_check, p_authorization_checked: kind === 'approved' && auth, p_until: until(v) }) } catch (e) { if (['review_changed', 'already_handled'].includes(e.code)) onConflict(); throw e } }} />
}

export function Reports() {
  const [tab, setTab] = useState('presta'), [status, setStatus] = useState('todo'), [ask, setAsk] = useState(null)
  const p = usePages((l) => (tab === 'presta' ? rpc('b2b_admin_reports', { p_status: status, p_after: l?.sort_key ?? null, p_after_id: l?.id ?? null, p_limit: PAGE }) : rpc('cockpit_inbox', { p_kind: 'user_report' }).then((r) => (l ? [] : r.filter((x) => status === 'all' || (status === 'todo') === ['open', 'in_review'].includes(x.status))))), [tab, status], PAGE)
  return <div className="page"><Head title="Signalements" /><Chips label="Origine" value={tab} onChange={setTab} options={[['presta', 'Espace professionnel'], ['user', 'Entre utilisateurs']]} /><Chips label="État" value={status} onChange={setStatus} options={[['todo', 'À traiter'], ['closed', 'Traités'], ['all', 'Tous']]} />
    <Panel><Pages p={p} empty="Aucun signalement.">{(x) => tab === 'presta' ? <Link key={x.id} className="row" to={`/signalements/${x.id}`}><Icon name="flag" /><div className="grow"><div className="t">{label(REASONS, x.reason)}</div><div className="s">{label(TARGETS, x.target)} : {(x.reporter_side === 'merchant' ? x.provider_name : x.establishment_name) ?? 'compte supprimé'}</div><div className="s faint">{x.excerpt}</div></div><div style={{ display: 'grid', gap: 5, justifyItems: 'end' }}><Tag tone={x.status === 'open' ? 'warn' : x.status === 'in_review' ? 'info' : ''}>{REPORT_STATUS[x.status]}</Tag><span className="faint small">{ago(x.created_at)}</span></div></Link>
      : <div key={x.id} className="row"><Icon name="flag" /><div className="grow"><div className="t">{label(REASONS, x.title)}</div><div className="s">{x.reported_id ? <Link className="c-cyan" to={`/clients/user/${x.reported_id}`}>{x.subject ?? 'Utilisateur'}</Link> : 'Compte supprimé'}, {ago(x.created_at)}</div><div className="s">{x.message}</div></div>{['open', 'in_review'].includes(x.status) ? <button className="btn sm" onClick={() => setAsk(x)}>Traiter</button> : <Tag>{label(REPORT_STATUS, x.status)}</Tag>}</div>}</Pages></Panel>
    {ask && <Ask title="Traiter ce signalement" text="Pour suspendre la personne, ouvrez d'abord son dossier." action="Enregistrer" onClose={(ok) => { setAsk(null); if (ok) p.reload() }} fields={[{ id: 'status', label: 'Décision', options: [['closed_no_action', 'Classer sans suite'], ['closed_action', 'Mesure prise'], ...(ask.status === 'open' ? [['in_review', 'Je m\'en occupe, à finir plus tard']] : [])] }, { id: 'reason', label: 'Motif, pour le journal', required: true }]} run={(v) => rpc('cockpit_set_user_report', { p_id: ask.id, p_status: v.status, p_reason: v.reason })} />}</div>
}

function Attachment({ a }) {
  const [url, set] = useState(null), [bad, setBad] = useState(false)
  useEffect(() => { let u, live = true; if (a.kind === 'image') privateFile('b2b-attachments', a.thumb_path ?? a.path).then((x) => { u = x; if (live) set(x); else URL.revokeObjectURL(x) }, () => live && setBad(true)); return () => { live = false; if (u) URL.revokeObjectURL(u) } }, [a])
  return url ? <img src={url} alt="Pièce jointe" style={{ maxWidth: 190, borderRadius: 10, marginTop: 6 }} /> : <div className="small muted"><Icon name="book" size={15} /> {a.file_name ?? (a.kind === 'image' ? 'Photo' : 'Document')} ({bytes(a.size_bytes)}){bad && ', illisible'}</div>
}
export function Report() {
  const { id } = useParams(), q = useLive(() => rpc('b2b_admin_report', { p_id: id }), [id]), [ask, setAsk] = useState(false), toast = useToast()
  const take = async (t) => { try { await rpc('b2b_admin_take_report', { p_id: id, p_take: t }); toast(t ? 'Signalement pris en charge.' : 'Remis en attente.') } catch (e) { toast(e.message, true) } q.refresh() }
  return <div className="page"><Wait q={q}>{(x) => {
    const r = x.report, open = ['open', 'in_review'].includes(r.status), byM = r.reporter_side === 'merchant', pr = x.provider, rv = x.review
    const measures = ['none', ...(byM && pr ? ['warning', ...(['live', 'offline', 'pending'].includes(pr.state) ? ['request_changes'] : []), ...(pr.state !== 'suspended' ? ['suspend'] : [])] : []), ...(rv && !rv.hidden ? ['hide_review'] : []), ...(!byM && !rv && x.establishment ? ['hide_establishment'] : [])]
    return <><Head title={label(REASONS, r.reason)} back="/signalements"><Tag tone={open ? 'warn' : ''}>{REPORT_STATUS[r.status]}</Tag></Head>
      <div className="grid side"><div className="grid">
        <Panel title="Signalement"><Facts rows={[['Vise', label(TARGETS, x.target)], ['Reçu', dateTime(r.created_at)], ['Explication', r.description ?? 'Aucune'], r.message_copy && ['Message signalé', r.message_copy], !open && ['Décision', `${label(MEASURES, r.measure)}. ${r.decision_note ?? ''}`]]} />{x.others > 0 && <div style={{ marginTop: 12 }}><Note tone="warn">{x.others} autre(s) signalement(s) visent la même personne.</Note></div>}</Panel>
        {rv && <Panel title="Avis signalé"><Facts rows={[['Note', `${rv.rating} sur 5`], ['Commentaire', rv.comment], ['Réponse', rv.reply ?? 'Aucune'], ['Affichage', rv.hidden ? 'Masqué' : 'Visible']]} /></Panel>}
        {x.messages.length > 0 && <Panel title="Extrait de la conversation"><p className="muted small">Consultation inscrite au journal, possible seulement tant que le signalement est en cours.</p><div className="list">{x.messages.map((m) => <div key={m.id} className="row" style={m.reported ? { background: 'color-mix(in srgb, var(--bad) 12%, transparent)', borderRadius: 10 } : undefined}><div className="grow"><div className="faint small">{m.side === 'merchant' ? 'Établissement' : 'Prestataire'}, {dateTime(m.created_at)}{m.reported ? ', message signalé' : ''}</div><div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{m.body}</div>{m.attachments.map((a) => <Attachment key={a.id} a={a} />)}</div></div>)}</div></Panel>}
      </div><div className="grid">
        <Panel title="Personnes"><div className="list">{pr ? <Link className="row" to={`/clients/provider/${pr.user_id}`}><Logo path={pr.logo_path} name={pr.company_name} /><div className="grow"><div className="t">{pr.company_name}</div><div className="s">Prestataire {byM ? 'signalé' : 'à l\'origine du signalement'}</div></div></Link> : <p className="muted">Prestataire supprimé</p>}{x.establishment ? <Link className="row" to={`/clients/merchant/${x.establishment.id}`}><Avatar url={x.establishment.avatar_url} name={x.establishment.name} /><div className="grow"><div className="t">{x.establishment.name}</div><div className="s">Établissement {byM ? 'à l\'origine du signalement' : 'signalé'}</div></div></Link> : <p className="muted">Établissement supprimé</p>}</div></Panel>
        {open && <Panel title="Traitement"><div className="grid">{r.status === 'open' ? <button className="btn" onClick={() => take(true)}>Prendre en charge</button> : <button className="btn ghost" onClick={() => take(false)}>Remettre en attente</button>}<button className="btn main" onClick={() => setAsk(true)}>Décider</button></div></Panel>}
      </div></div>
      {ask && <Ask title="Décision" action="Clore le signalement" done="Signalement traité. Son auteur est prévenu." onClose={(ok) => { setAsk(false); if (ok) q.refresh() }} text="L'auteur du signalement est prévenu, sans détail sur l'autre partie."
        fields={[{ id: 'measure', label: 'Mesure', options: measures.map((m) => [m, MEASURES[m]]) }, ...(byM && pr ? [{ id: 'message', label: 'Message au prestataire', area: true, hint: 'Obligatoire pour un rappel, des corrections ou une suspension (10 caractères au moins).' }, { ...DURATION, label: 'Durée, en cas de suspension' }] : []), { id: 'note', label: 'Note interne', required: true, area: true, max: 2000 }]}
        run={(v) => rpc('b2b_admin_close_report', { p_id: id, p_measure: v.measure, p_note: v.note, p_message: ['warning', 'request_changes', 'suspend'].includes(v.measure) ? v.message || null : null, p_until: v.measure === 'suspend' ? until(v) : null, p_review_key: pr?.review_key ?? null })} />}
    </>
  }}</Wait></div>
}
