// Tests de la logique de la rubrique « Réclamations NOYA+ » : `node --test src/lib/noyaPlusAppeals.test.js`
// (aucune dépendance, aucun réseau : client Supabase simulé).
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  confirmationText, decideAppeal, denialSummary, errorMessage, formatDate, listAppeals, loadDossier,
  reasonLabel, sharedIdentities, validateDecision,
} from './noyaPlusAppeals.js'

function fakeClient(responses) {
  const calls = []
  return {
    calls,
    rpc: async (fn, args) => {
      calls.push({ fn, args })
      const r = responses[fn]
      return typeof r === 'function' ? r(args) : r
    },
  }
}

test('validation : action connue et motif obligatoire', () => {
  assert.equal(validateDecision('accept', 'Vérifié'), null)
  assert.equal(validateDecision('refuse', '  '), 'Le motif est obligatoire.')
  assert.equal(validateDecision('peut-être', 'motif'), 'Action inconnue.')
  assert.match(validateDecision('refuse', 'x'.repeat(501)), /500/)
})

test('deux actions clairement distinctes et définitives', () => {
  assert.match(confirmationText('accept'), /^ACCEPTER/)
  assert.match(confirmationText('accept'), /attribué immédiatement/)
  assert.match(confirmationText('refuse'), /^REFUSER/)
  assert.match(confirmationText('refuse'), /fonctionnalités gratuites restent disponibles/)
  for (const d of ['accept', 'refuse']) assert.match(confirmationText(d), /définitive/)
})

test('appels serveur : file, dossier, décision (motif nettoyé)', async () => {
  const c = fakeClient({
    admin_noya_plus_list_appeals: { data: [{ appeal_id: 7 }], error: null },
    admin_noya_plus_appeal_dossier: { data: { appeal: { id: 7 } }, error: null },
    admin_noya_plus_decide_appeal: { data: { decision: 'accept' }, error: null },
  })
  assert.deepEqual(await listAppeals(c), [{ appeal_id: 7 }])
  assert.deepEqual(c.calls[0], { fn: 'admin_noya_plus_list_appeals', args: { p_status: 'pending', p_limit: 100 } })
  assert.equal((await loadDossier(c, 7)).appeal.id, 7)
  await decideAppeal(c, 7, 'accept', '  Vérifié  ')
  assert.deepEqual(c.calls[2].args, { p_appeal_id: 7, p_decision: 'accept', p_reason: 'Vérifié' })
})

test('décision invalide : aucun appel serveur', async () => {
  const c = fakeClient({})
  await assert.rejects(decideAppeal(c, 7, 'refuse', ''), /motif est obligatoire/)
  assert.equal(c.calls.length, 0)
})

test('erreurs serveur → messages clairs (accès, double traitement)', async () => {
  const c = fakeClient({ admin_noya_plus_list_appeals: { data: null, error: { message: 'forbidden' } } })
  await assert.rejects(listAppeals(c), (e) => errorMessage(e) === 'Accès refusé : compte administrateur requis.')
  assert.match(errorMessage({ message: 'already_decided' }), /déjà été traitée/)
  assert.match(errorMessage({ message: 'account_deleted' }), /supprimé/)
  assert.equal(errorMessage({ message: 'autre' }), 'Une erreur est survenue. Réessayez.')
})

test('lecture du dossier : dernier refus, signaux faibles, identités partagées', () => {
  const dossier = {
    decisions: [
      { outcome: 'deny', at: '2026-12-05T10:00:00Z', reasons: ['disposable_email', 'integrity_failed', 'weak_convergence', 'email_reused'] },
      { outcome: 'appeal_submitted', at: '2026-12-05T11:00:00Z', reasons: [] },
    ],
    identities: [
      { type: 'email', other_accounts: [{ user_id: null, deleted: true }] },
      { type: 'identity', other_accounts: [] },
    ],
  }
  const s = denialSummary(dossier)
  assert.deepEqual(s.weakSignals, ['disposable_email', 'integrity_failed'])
  assert.deepEqual(s.identityReuse, ['email_reused'])
  assert.equal(sharedIdentities(dossier).length, 1)
  assert.match(reasonLabel('weak_convergence'), /deux signaux faibles/)
  assert.match(reasonLabel('integrity_unavailable'), /jamais pénalisant/)
  assert.equal(reasonLabel('code_inconnu'), 'code_inconnu')
  assert.equal(formatDate(null), '—')
  assert.notEqual(formatDate('2026-12-05T10:00:00Z'), '—')
})
