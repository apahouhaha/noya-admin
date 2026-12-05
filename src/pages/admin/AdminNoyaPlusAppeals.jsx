// Rubrique « Réclamations NOYA+ » du back-office (décision du 05/12/2026, 5ᵉ série).
// File des réclamations contre un refus automatique de l'essai, dossier antifraude complet, et deux actions
// distinctes : ACCEPTER (essai attribué par le serveur) ou REFUSER (refus maintenu, compte et gratuit maintenus).
// Habilitation, atomicité, unicité et traçabilité sont assurées par le SERVEUR (fonctions admin_noya_plus_*) ;
// chaque ouverture de dossier est tracée.
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import {
  APPEAL_STATUSES, STATUS_LABELS, confirmationText, decideAppeal, denialSummary, errorMessage, formatDate,
  isWeakSignal, listAppeals, loadDossier, reasonLabel, sharedIdentities, validateDecision,
} from '../../lib/noyaPlusAppeals'

const CYAN = '#00F2FF'
const SURFACE = '#0F0C1B'
const BORDER = 'rgba(255,255,255,0.06)'
const MUTED = 'rgba(255,255,255,0.5)'
const RED = '#FF5C7A'
const GREEN = '#3DDC97'

const card = { background: SURFACE, border: `1px solid ${BORDER}`, borderRadius: 10, padding: 16, marginBottom: 16 }
const th = { textAlign: 'left', padding: '8px 10px', fontSize: 11, color: MUTED, fontWeight: 600, borderBottom: `1px solid ${BORDER}` }
const td = { padding: '8px 10px', fontSize: 12, borderBottom: `1px solid ${BORDER}`, verticalAlign: 'top' }

function Section({ title, children }) {
  return (
    <div style={card}>
      <div style={{ fontSize: 12, color: CYAN, fontWeight: 700, marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5 }}>{title}</div>
      {children}
    </div>
  )
}

function Empty({ text }) {
  return <div style={{ color: MUTED, fontSize: 12 }}>{text}</div>
}

export default function AdminNoyaPlusAppeals() {
  const [status, setStatus] = useState('pending')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selected, setSelected] = useState(null)

  const [reloadKey, setReloadKey] = useState(0)

  // L'état n'est mis à jour qu'à la réponse du serveur ; une réponse périmée (filtre changé entre-temps) est ignorée.
  useEffect(() => {
    let cancelled = false
    listAppeals(supabase, status === 'all' ? null : status)
      .then((r) => { if (!cancelled) { setRows(r); setError(null) } })
      .catch((e) => { if (!cancelled) setError(errorMessage(e)) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [status, reloadKey])

  function reload(nextStatus = status) {
    setLoading(true)
    setStatus(nextStatus)
    setReloadKey((k) => k + 1)
  }

  if (selected != null) {
    return <AppealDossier appealId={selected} onBack={() => { setSelected(null); reload() }} />
  }

  return (
    <div>
      <h1 style={{ fontSize: 20, fontWeight: 800, marginBottom: 4 }}>Réclamations NOYA+</h1>
      <p style={{ color: MUTED, fontSize: 12, marginBottom: 16 }}>
        Contestations d'un refus automatique de l'essai gratuit (au moins deux signaux faibles concordants, ou identité déjà utilisée).
        Les signaux faibles ne sont jamais une preuve de fraude.
      </p>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {[...APPEAL_STATUSES, 'all'].map((s) => (
          <button key={s} onClick={() => reload(s)} style={{
            padding: '6px 12px', borderRadius: 6, fontSize: 12, cursor: 'pointer',
            border: `1px solid ${status === s ? CYAN : 'rgba(255,255,255,0.15)'}`,
            background: status === s ? 'rgba(0,242,255,0.08)' : 'transparent', color: status === s ? CYAN : MUTED,
          }}>{s === 'all' ? 'Toutes' : STATUS_LABELS[s]}</button>
        ))}
      </div>
      {error && <div style={{ color: RED, fontSize: 13, marginBottom: 12 }}>{error}</div>}
      <div style={card}>
        {loading ? <Empty text="Chargement…" /> : rows.length === 0 ? <Empty text="Aucune réclamation." /> : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr>
              <th style={th}>N°</th><th style={th}>Reçue le</th><th style={th}>Attente</th><th style={th}>Signaux faibles</th>
              <th style={th}>Message</th><th style={th}>État</th><th style={th}></th>
            </tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.appeal_id}>
                  <td style={td}>#{r.appeal_id}</td>
                  <td style={td}>{formatDate(r.submitted_at)}</td>
                  <td style={td}>{r.waiting_hours} h</td>
                  <td style={td}>{r.weak_count}</td>
                  <td style={td}>{r.has_message ? 'Oui' : '—'}</td>
                  <td style={td}>{STATUS_LABELS[r.status]}</td>
                  <td style={td}>
                    <button onClick={() => setSelected(r.appeal_id)} style={{ background: 'transparent', border: `1px solid ${CYAN}`, color: CYAN, borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer' }}>
                      Ouvrir
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

function AppealDossier({ appealId, onBack }) {
  const [dossier, setDossier] = useState(null)
  const [error, setError] = useState(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)

  const [version, setVersion] = useState(0)

  // Consultation tracée côté serveur. Le rechargement n'efface pas un message d'erreur de décision.
  useEffect(() => {
    let cancelled = false
    loadDossier(supabase, appealId)
      .then((d) => { if (!cancelled) setDossier(d) })
      .catch((e) => { if (!cancelled) setError(errorMessage(e)) })
    return () => { cancelled = true }
  }, [appealId, version])

  async function decide(decision) {
    const invalid = validateDecision(decision, reason)
    if (invalid) { setError(invalid); return }
    if (!window.confirm(confirmationText(decision))) return
    try {
      setBusy(true); setError(null) // bouton désactivé : pas de double clic ; le serveur refuse tout second traitement
      setResult(await decideAppeal(supabase, appealId, decision, reason))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
      setVersion((v) => v + 1) // dossier rechargé : état réel après la décision ou après le refus du serveur
    }
  }

  if (!dossier) {
    return (
      <div>
        <button onClick={onBack} style={{ background: 'transparent', border: 'none', color: CYAN, cursor: 'pointer', marginBottom: 12 }}>← Retour</button>
        {error ? <div style={{ color: RED }}>{error}</div> : <Empty text="Chargement du dossier…" />}
      </div>
    )
  }

  const a = dossier.appeal
  const pending = a.status === 'pending'
  const summary = denialSummary(dossier)
  const shared = sharedIdentities(dossier)

  return (
    <div>
      <button onClick={onBack} style={{ background: 'transparent', border: 'none', color: CYAN, cursor: 'pointer', marginBottom: 12 }}>← Retour à la file</button>
      <h1 style={{ fontSize: 20, fontWeight: 800, marginBottom: 16 }}>
        Réclamation #{a.id} — {STATUS_LABELS[a.status]}
      </h1>
      {error && <div style={{ color: RED, fontSize: 13, marginBottom: 12 }}>{error}</div>}
      {result && <div style={{ color: GREEN, fontSize: 13, marginBottom: 12 }}>Décision enregistrée : {result.decision === 'accept' ? 'réclamation acceptée, essai attribué' : 'réclamation refusée'}.</div>}

      <Section title="Réclamation">
        <div style={{ fontSize: 13 }}>Reçue le {formatDate(a.submitted_at)}</div>
        <div style={{ fontSize: 13, marginTop: 8, whiteSpace: 'pre-wrap' }}>{a.message || <span style={{ color: MUTED }}>Aucun message.</span>}</div>
        {!pending && (
          <div style={{ fontSize: 12, color: MUTED, marginTop: 8 }}>
            Décidée le {formatDate(a.decided_at)} — motif : {a.decision_reason} — utilisateur informé : {formatDate(a.user_notified_at)}
          </div>
        )}
      </Section>

      <Section title="Compte">
        {dossier.account ? (
          <div style={{ fontSize: 13, lineHeight: 1.7 }}>
            <div>Identifiant : <code>{dossier.account.user_id}</code></div>
            <div>E-mail : {dossier.account.email ?? '—'}</div>
            <div>Rôle : {dossier.account.role ?? '—'} {dossier.account.is_merchant ? '(rattaché à un établissement)' : ''}</div>
            <div>Connexions : {(dossier.account.providers ?? []).map((p) => p.provider).join(', ') || '—'}</div>
          </div>
        ) : <Empty text="Compte supprimé." />}
      </Section>

      <Section title="Essai et droits">
        <div style={{ fontSize: 13, lineHeight: 1.7 }}>
          <div>Essai : {dossier.trial?.status ?? '—'} — demandé le {formatDate(dossier.trial?.requested_at)} — durée {dossier.trial?.duration_days ?? '—'} jours</div>
          {dossier.trial?.started_at && <div>Actif du {formatDate(dossier.trial.started_at)} au {formatDate(dossier.trial.ends_at)}</div>}
          <div>Abonnement : {dossier.entitlement ? `${dossier.entitlement.status} (${dossier.entitlement.source})` : 'aucun'}</div>
        </div>
      </Section>

      <Section title="Refus automatique">
        <div style={{ fontSize: 12, color: MUTED, marginBottom: 8 }}>Le {formatDate(summary.at)}</div>
        {summary.reasons.length === 0 ? <Empty text="Aucun motif." /> : (
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.7 }}>
            {summary.reasons.map((r) => (
              <li key={r} style={{ color: isWeakSignal(r) ? '#FFC857' : 'white' }}>{reasonLabel(r)}</li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Signaux détectés (origine et date)">
        {dossier.signals.length === 0 ? <Empty text="Aucun signal conservé (90 jours au plus)." /> : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={th}>Date</th><th style={th}>Signal</th><th style={th}>Origine</th><th style={th}>Essais antérieurs sur l'appareil</th><th style={th}>Détails</th></tr></thead>
            <tbody>{dossier.signals.map((s, i) => (
              <tr key={i}>
                <td style={td}>{formatDate(s.at)}</td><td style={td}>{s.type}</td><td style={td}>{s.source}</td>
                <td style={td}>{s.device_prior_trials ?? '—'}</td>
                <td style={td}><code style={{ fontSize: 11 }}>{s.details ? JSON.stringify(s.details) : '—'}</code></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </Section>

      <Section title="Contrôles d'intégrité de l'appareil">
        {dossier.integrity_checks.length === 0 ? <Empty text="Aucun contrôle conservé." /> : (
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.7 }}>
            {dossier.integrity_checks.map((c, i) => (
              <li key={i}>{formatDate(c.at)} — {reasonLabel(c.result)} — {c.source}{c.details ? ` — ${JSON.stringify(c.details)}` : ''}</li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Identités déjà utilisées">
        {shared.length === 0 ? <Empty text="Aucune identité partagée avec un autre compte." /> : (
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.7 }}>
            {shared.map((i, k) => (
              <li key={k}>
                {i.type === 'email' ? 'E-mail' : 'Compte Google ou Apple'} — aussi utilisé par :{' '}
                {i.other_accounts.map((o) => (o.deleted ? 'un compte supprimé' : `${o.user_id} (essai : ${o.trial_status ?? '—'})`)
                  + (o.fraud_confirmed ? ', fraude confirmée' : '') + (o.excluded ? ', exclu' : '')).join(' ; ')}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Décisions antérieures (journal antifraude)">
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={th}>Date</th><th style={th}>Décision</th><th style={th}>Motifs</th><th style={th}>Auteur</th><th style={th}>Note</th></tr></thead>
          <tbody>{dossier.decisions.map((d, i) => (
            <tr key={i}>
              <td style={td}>{formatDate(d.at)}</td><td style={td}>{d.outcome}</td>
              <td style={td}>{(d.reasons ?? []).map(reasonLabel).join(' ; ') || '—'}</td>
              <td style={td}>{d.actor}</td><td style={td}>{d.note ?? '—'}</td>
            </tr>
          ))}</tbody>
        </table>
      </Section>

      <Section title="Historique des actions d'administration">
        {dossier.history.length === 0 ? <Empty text="Aucune action." /> : (
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.7, color: MUTED }}>
            {dossier.history.map((h, i) => (
              <li key={i}>{formatDate(h.at)} — {h.action} — administrateur {h.admin_id ?? '(supprimé)'}{h.reason ? ` — motif : ${h.reason}` : ''}</li>
            ))}
          </ul>
        )}
      </Section>

      {pending && (
        <Section title="Décision">
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} rows={3}
            placeholder="Motif de la décision (obligatoire, conservé dans l'historique)"
            style={{ width: '100%', background: '#050505', color: 'white', border: `1px solid ${BORDER}`, borderRadius: 6, padding: 8, fontSize: 13 }} />
          <div style={{ display: 'flex', gap: 12, marginTop: 12 }}>
            <button disabled={busy || !!result} onClick={() => decide('accept')} style={{ flex: 1, padding: '10px 14px', borderRadius: 8, border: 'none', cursor: busy ? 'wait' : 'pointer', background: GREEN, color: '#050505', fontWeight: 800 }}>
              ACCEPTER LA RÉCLAMATION — attribuer l'essai
            </button>
            <button disabled={busy || !!result} onClick={() => decide('refuse')} style={{ flex: 1, padding: '10px 14px', borderRadius: 8, border: `1px solid ${RED}`, cursor: busy ? 'wait' : 'pointer', background: 'transparent', color: RED, fontWeight: 800 }}>
              REFUSER LA RÉCLAMATION — maintenir le refus
            </button>
          </div>
        </Section>
      )}
    </div>
  )
}
