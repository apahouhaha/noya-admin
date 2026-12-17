// Fichiers lisibles directement par Excel en français : point-virgule, virgule décimale, accents. Une cellule qui commencerait comme une
// formule (=, +, -, @) est neutralisée : un nom saisi par un client ne doit jamais s'exécuter sur l'ordinateur de l'administrateur.
export function cell(v) {
  if (v === null || v === undefined) return ''
  if (v.safe !== undefined) return v.safe
  if (typeof v === 'number') return String(v).replace('.', ',')
  let s = Array.isArray(v) ? v.join(', ') : String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
export const toCsv = (columns, rows) => '\uFEFF' + [columns.map(([t]) => cell(t)), ...rows.map((r) => columns.map(([, f]) => cell(f(r))))].map((l) => l.join(';')).join('\r\n')
export function download(name, text) {
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
const day = (v) => (v ? new Date(v).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' }) : '')
const K = { user: 'Utilisateur', merchant: 'Commerçant', provider: 'Prestataire' }
// Texte (et non nombre) pour que le tableur ne transforme pas SIRET, téléphone et code postal.
const text = (v) => (v ? `="${String(v).replace(/[^0-9+ .]/g, '')}"` : '')
const raw = (v) => ({ safe: v ? `"${v.replace(/"/g, '""')}"` : '' })
export const CLIENT_COLUMNS = [
  ['N° client', (r) => `C-${r.no}`], ['Type', (r) => K[r.kind]], ['Nom', (r) => r.name], ['Contact', (r) => r.contact], ['E-mail', (r) => r.email], ['Téléphone', (r) => raw(text(r.phone))], ['Adresse', (r) => r.street], ['Code postal', (r) => raw(text(r.zip))], ['Ville', (r) => r.city],
  ['SIRET', (r) => raw(text(r.siret))], ['SIRET vérifié', (r) => (r.kind === 'user' ? '' : r.siret_verified ? 'Oui' : 'Non')], ['État', (r) => r.status], ['Activité ou rôle', (r) => r.role], ['Offre', (r) => r.plan], ['Encaissé (€)', (r) => r.paid], ['Client depuis', (r) => day(r.created_at)], ['Dernière activité', (r) => day(r.last_seen)],
  ['Étiquettes', (r) => r.tags], ['À rappeler le', (r) => day(r.follow_up)],
]
export const ACCOUNTING_COLUMNS = [['Code tiers', (r) => `C${r.no}`], ['Compte', () => raw('="411000"')], ['Raison sociale', (r) => r.name], ['SIRET', (r) => raw(text(r.siret))], ['Adresse', (r) => r.street], ['Code postal', (r) => raw(text(r.zip))], ['Ville', (r) => r.city], ['Pays', () => 'FR'], ['E-mail', (r) => r.email], ['Téléphone', (r) => raw(text(r.phone))]]
export const PAYMENT_COLUMNS = [['Date', (r) => day(r.at)], ['Code tiers', (r) => (r.no ? `C${r.no}` : '')], ['Client', (r) => r.client ?? 'Client supprimé'], ['SIRET', (r) => raw(text(r.siret))], ['Libellé', (r) => r.label], ['Référence', (r) => r.number], ['HT (€)', (r) => r.ht], ['TVA (€)', (r) => r.vat], ['TTC (€)', (r) => r.ttc], ['État', (r) => (r.status === 'refunded' ? 'Remboursé' : 'Payé')]]
