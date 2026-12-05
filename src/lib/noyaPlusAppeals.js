// NOYA+ — réclamations contre un refus automatique de l'essai (décision du 05/12/2026, 5ᵉ série).
// Logique pure de la rubrique du back-office : appels RPC (client injecté), validation, libellés, lecture du
// dossier. Toutes les vérifications d'habilitation sont faites par le SERVEUR (profiles.is_admin via le JWT) :
// l'interface ne fait qu'afficher. Testé par noyaPlusAppeals.test.js (`node --test`, sans dépendance).

export const APPEAL_STATUSES = ['pending', 'accepted', 'refused']

export const STATUS_LABELS = {
  pending: 'En attente',
  accepted: 'Acceptée',
  refused: 'Refusée',
}

// Motifs codés du journal antifraude → libellés pour l'administrateur (jamais montrés à l'utilisateur).
export const REASON_LABELS = {
  weak_convergence: 'Au moins deux signaux faibles concordants (refus automatique)',
  disposable_email: 'Adresse e-mail jetable (signal faible)',
  device_reused: 'Appareil ayant déjà servi à obtenir un essai (signal faible)',
  integrity_failed: 'Contrôle d\'intégrité de l\'appareil défaillant (signal faible)',
  signup_burst: 'Rafale d\'inscriptions depuis le même appareil (signal faible)',
  integrity_unavailable: 'Contrôle d\'intégrité indisponible (technique, jamais pénalisant)',
  claims_unavailable: 'Empreintes indisponibles (technique, jamais pénalisant)',
  email_reused: 'E-mail déjà utilisé pour un essai',
  provider_identity_reused: 'Compte Google ou Apple déjà utilisé pour un essai',
  identity_fraud_confirmed: 'Identité marquée après une fraude confirmée',
  identity_excluded: 'Identité exclue après une réclamation refusée',
}

export const WEAK_SIGNALS = ['disposable_email', 'device_reused', 'integrity_failed', 'signup_burst']

export function reasonLabel(code) {
  return REASON_LABELS[code] ?? code
}

export function isWeakSignal(code) {
  return WEAK_SIGNALS.includes(code)
}

export const MIN_REASON_LENGTH = 3
export const MAX_REASON_LENGTH = 500

/** Validation avant envoi (le serveur revalide : motif obligatoire, action connue). */
export function validateDecision(decision, reason) {
  if (decision !== 'accept' && decision !== 'refuse') return 'Action inconnue.'
  const r = (reason ?? '').trim()
  if (r.length < MIN_REASON_LENGTH) return 'Le motif est obligatoire.'
  if (r.length > MAX_REASON_LENGTH) return `Le motif ne doit pas dépasser ${MAX_REASON_LENGTH} caractères.`
  return null
}

/** Texte de confirmation : les deux actions sont clairement distinctes et irréversibles. */
export function confirmationText(decision) {
  return decision === 'accept'
    ? 'ACCEPTER la réclamation ?\n\nLe refus est levé et l\'essai gratuit est attribué immédiatement (durée complète). L\'utilisateur est informé. Cette décision est définitive.'
    : 'REFUSER la réclamation ?\n\nLe refus de l\'essai est maintenu ; le compte et les fonctionnalités gratuites restent disponibles. Les identités du compte sont exclues définitivement de l\'essai. L\'utilisateur est informé. Cette décision est définitive.'
}

/** Messages d'erreur du serveur → texte pour l'administrateur. */
export function errorMessage(error) {
  const m = `${error?.message ?? error ?? ''}`
  if (/forbidden/.test(m)) return 'Accès refusé : compte administrateur requis.'
  if (/already_decided/.test(m)) return 'Cette réclamation a déjà été traitée (par vous ou un autre administrateur).'
  if (/reason_required/.test(m)) return 'Le motif est obligatoire.'
  if (/account_deleted/.test(m)) return 'Le compte a été supprimé : aucune décision possible.'
  if (/appeal_not_found/.test(m)) return 'Réclamation introuvable.'
  if (/invalid_transition/.test(m)) return 'L\'essai de ce compte n\'est plus refusé : aucune attribution possible.'
  return 'Une erreur est survenue. Réessayez.'
}

// ---------- appels serveur (client supabase injecté) ----------
export async function listAppeals(client, status = 'pending', limit = 100) {
  const { data, error } = await client.rpc('admin_noya_plus_list_appeals', { p_status: status, p_limit: limit })
  if (error) throw error
  return data ?? []
}

export async function loadDossier(client, appealId) {
  const { data, error } = await client.rpc('admin_noya_plus_appeal_dossier', { p_appeal_id: appealId })
  if (error) throw error
  return data
}

export async function decideAppeal(client, appealId, decision, reason) {
  const invalid = validateDecision(decision, reason)
  if (invalid) throw new Error(invalid)
  const { data, error } = await client.rpc('admin_noya_plus_decide_appeal', {
    p_appeal_id: appealId, p_decision: decision, p_reason: reason.trim(),
  })
  if (error) throw error
  return data
}

// ---------- lecture du dossier ----------
/** Résumé du dernier refus automatique : motifs, signaux faibles concordants. */
export function denialSummary(dossier) {
  const deny = [...(dossier?.decisions ?? [])].reverse().find((d) => d.outcome === 'deny')
  const reasons = deny?.reasons ?? []
  return {
    at: deny?.at ?? null,
    reasons,
    weakSignals: reasons.filter(isWeakSignal),
    identityReuse: reasons.filter((r) => ['email_reused', 'provider_identity_reused', 'identity_fraud_confirmed', 'identity_excluded'].includes(r)),
  }
}

/** Identités partagées avec d'autres comptes (actifs ou supprimés). */
export function sharedIdentities(dossier) {
  return (dossier?.identities ?? []).filter((i) => (i.other_accounts ?? []).length > 0)
}

export function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Paris' })
}
