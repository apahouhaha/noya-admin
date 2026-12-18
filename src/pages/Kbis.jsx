// Kbis des commerçants : contrôle manuel avant toute publication. Les règles (justificatif présent, motif, SIRET déjà validé,
// établissement de démonstration, propre établissement) sont revérifiées par le serveur. Les fiches de démonstration
// (exempt_test) ne sont jamais affichées ici et ne reçoivent aucune décision.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { privateFile, rpc, useLive } from '../lib/api'
import { ago, date, dateTime } from '../lib/format'
import { Ask, Chips, Head, Modal, Note, Panel, Tag, Wait, useToast } from '../ui/bits'
import Icon from '../ui/icons'

const STATUS = { pending: ['warn', 'À vérifier'], rejected: ['bad', 'Refusé'], approved: ['ok', 'Validé'], missing: ['', 'Sans document'] }
const EMPTY = { pending: 'Aucun Kbis à vérifier.', rejected: 'Aucun Kbis refusé.', approved: 'Aucun Kbis validé.', missing: 'Tous les établissements ont transmis un document.' }

export function Kbis() {
  const [status, setStatus] = useState('pending'), [ask, setAsk] = useState(null), [doc, setDoc] = useState(null), toast = useToast()
  const q = useLive(() => rpc('admin_kbis_list', { p_status: status }).then((l) => l.filter((x) => x.status !== 'exempt_test')), [status], 60_000)
  async function open(x, d) {
    try { const f = await rpc('admin_kbis_open_document', { p_document_id: d.id }); setDoc({ ...f, name: x.name, url: await privateFile(f.bucket, f.path) }) } catch (e) { toast(e.message, true) }
  }
  return <div className="page"><Head title="Kbis commerçants" />
    <Note icon="lock">Un établissement ne peut rien publier tant que son Kbis n'est pas validé ici. Chaque ouverture de document et chaque décision sont inscrites au journal.</Note>
    <Chips label="État" value={status} onChange={setStatus} options={[['pending', 'À vérifier', status === 'pending' ? q.data?.length : 0], ['rejected', 'Refusés'], ['approved', 'Validés'], ['missing', 'Sans document']]} />
    <Panel><Wait q={q} empty={EMPTY[status]}>{(l) => <div className="list">{l.map((x) => <Row key={x.establishment_id} x={x} onOpen={(d) => open(x, d)} onAsk={(kind) => setAsk({ kind, x })} />)}</div>}</Wait></Panel>
    {ask && <Decision {...ask} onClose={(ok) => { setAsk(null); if (ok) q.refresh() }} onConflict={() => q.refresh()} />}
    {doc && <DocView doc={doc} onClose={() => setDoc(null)} />}
  </div>
}

function Row({ x, onOpen, onAsk }) {
  const [tone, text] = STATUS[x.status] ?? ['', x.status], can = x.status !== 'exempt_test' && x.documents.length > 0
  return <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
    <Icon name="store" />
    <div className="grow" style={{ display: 'grid', gap: 6, minWidth: 240 }}>
      <div><Link className="t" to={`/clients/merchant/${x.establishment_id}`}>{x.name || 'Établissement sans nom'}</Link>
        <div className="s">{[[x.zip_code, x.city].filter(Boolean).join(' '), x.siret ? `SIRET ${x.siret}${x.siret_verified ? ' (contrôlé)' : ''}` : 'SIRET non renseigné'].filter(Boolean).join(', ')}</div></div>
      {x.siret_already_approved_elsewhere && <Note tone="bad">Ce SIRET est déjà validé sur une autre fiche</Note>}
      <div className="s">{x.managers.length ? `Gérant(s) : ${x.managers.map((m) => m.email + (m.role ? ` (${m.role})` : '')).join(', ')}` : 'Aucun gérant rattaché'}</div>
      <div className="s faint">{x.submitted_at ? `Transmis le ${dateTime(x.submitted_at)}` : `Inscrit ${ago(x.created_at)}, aucun Kbis transmis`}{x.reviewed_at ? `, décision du ${dateTime(x.reviewed_at)}` : ''}</div>
      {x.status === 'rejected' && x.rejection_reason && <div className="s">Motif du refus : {x.rejection_reason}</div>}
      {x.documents.length > 0 && <div className="list">{x.documents.map((d) => <button key={d.id} className="row" onClick={() => onOpen(d)}><Icon name="book" /><div className="grow"><div className="t">{d.file_name ?? 'Kbis'}</div><div className="s">{d.mime === 'application/pdf' ? 'PDF' : 'Image'}, {date(d.created_at)}</div></div><span className="c-cyan">Ouvrir</span></button>)}</div>}
    </div>
    <div style={{ display: 'grid', gap: 8, justifyItems: 'end' }}>
      <Tag tone={tone}>{text}</Tag>
      {can && <div className="head">
        {x.status !== 'approved' && <button className="btn main sm" disabled={x.siret_already_approved_elsewhere} title={x.siret_already_approved_elsewhere ? 'Ce SIRET est déjà validé sur une autre fiche' : undefined} onClick={() => onAsk('approved')}>Valider</button>}
        {x.status !== 'rejected' && <button className="btn danger sm" onClick={() => onAsk('rejected')}>{x.status === 'approved' ? 'Retirer la validation' : 'Refuser'}</button>}
      </div>}
    </div>
  </div>
}

function Decision({ kind, x, onClose, onConflict }) {
  const ok = kind === 'approved'
  return <Ask title={ok ? `Valider le Kbis de ${x.name ?? 'cet établissement'} ?` : `Refuser le Kbis de ${x.name ?? 'cet établissement'}`} action={ok ? 'Valider' : 'Refuser'} danger={!ok}
    done={ok ? 'Kbis validé.' : 'Kbis refusé.'} text={ok ? 'L\'établissement pourra publier. Vérifiez que le document correspond bien au nom et au SIRET.' : 'L\'établissement ne pourra pas publier tant qu\'un nouveau Kbis n\'est pas validé. Le motif lui est visible.'}
    fields={ok ? [] : [{ id: 'reason', label: 'Motif du refus', area: true, required: true, min: 5, max: 500 }]}
    run={async (v) => { try { await rpc('admin_kbis_decide', { p_establishment_id: x.establishment_id, p_decision: kind, p_reason: ok ? null : v.reason.trim() }) } catch (e) { if (['siret_already_approved_elsewhere', 'not_found', 'exempt_test', 'document_required'].includes(e.code)) onConflict(); throw e } }}
    onClose={onClose} />
}

function DocView({ doc, onClose }) {
  return <Modal title={doc.file_name ?? `Kbis de ${doc.name ?? 'l\'établissement'}`} onClose={onClose}>{doc.mime?.startsWith('image/') ? <img src={doc.url} alt="Kbis" style={{ width: '100%', borderRadius: 12 }} /> : <div className="grid"><object data={doc.url} type="application/pdf" style={{ width: '100%', height: '62dvh' }} aria-label="Kbis"><p className="muted">Ce navigateur n'affiche pas les PDF ici.</p></object><a className="btn" href={doc.url} target="_blank" rel="noreferrer"><Icon name="open" size={16} />Ouvrir en grand</a></div>}
    <p className="faint small" style={{ marginTop: 8 }}>Lien valable 5 minutes.</p></Modal>
}
