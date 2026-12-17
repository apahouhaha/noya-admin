const tz = 'Europe/Paris'
const f = (o) => new Intl.DateTimeFormat('fr-FR', { timeZone: tz, ...o })
const D = f({ day: '2-digit', month: '2-digit', year: 'numeric' }), DT = f({ day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }), H = f({ hour: '2-digit', minute: '2-digit' })
const N = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }), E = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
export const date = (v) => (v ? D.format(new Date(v)) : '–')
export const dateTime = (v) => (v ? DT.format(new Date(v)) : '–')
export const time = (v) => (v ? H.format(new Date(v)) : '–')
export const num = (v) => (v === null || v === undefined ? '–' : N.format(v))
export const euros = (v) => (v === null || v === undefined ? '–' : E.format(v))
export const bytes = (v) => {
  if (v === null || v === undefined) return '–'
  const u = ['o', 'Ko', 'Mo', 'Go', 'To']; let i = 0, n = Number(v)
  while (n >= 1024 && i < 4) { n /= 1024; i++ }
  return `${N.format(n)} ${u[i]}`
}
export const ago = (v, now = Date.now()) => {
  if (!v) return 'jamais'
  const s = Math.max(0, Math.round((now - new Date(v)) / 1000))
  if (s < 45) return 'à l\'instant'
  if (s < 3600) return `il y a ${Math.max(1, Math.round(s / 60))} min`
  if (s < 86400) return `il y a ${Math.round(s / 3600)} h`
  if (s < 86400 * 31) return `il y a ${Math.round(s / 86400)} j`
  return `le ${date(v)}`
}
export const plural = (n, one, many = `${one}s`) => `${num(n)} ${Math.abs(n) > 1 ? many : one}`
/** Évolution par rapport à la période précédente. null : pas de base de comparaison, aucun pourcentage trompeur. */
export const trend = (now, before) => (before ? Math.round(((now - before) * 100) / before) : null)
