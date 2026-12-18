// Accès au serveur du cockpit. Aucun droit n'est décidé ici : chaque fonction serveur vérifie l'administrateur et la double
// vérification. Ce fichier traduit seulement les refus en phrases claires et relit les données à intervalle régulier.
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'

const MESSAGES = {
  not_allowed: 'Votre compte n\'a pas le droit d\'administrer NOYA LIVE.', mfa_required: 'Confirmez votre connexion avec le code à 6 chiffres.',
  reason_required: 'Indiquez un motif un peu plus précis.', already_handled: 'C\'est déjà fait. La page a été relue.', not_found: 'Cet élément n\'existe plus.',
  invalid_input: 'Une valeur n\'est pas valide. Vérifiez puis réessayez.', invalid_slug: 'Cette adresse est déjà prise ou contient un caractère interdit.', confirm_required: 'Recopiez le mot demandé pour confirmer.',
  own_profile: 'Impossible sur votre propre compte ou sur un autre administrateur.', rate_limited: 'Trop d\'essais. Réessayez dans quelques minutes.',
  review_changed: 'Cette fiche vient d\'être modifiée. Elle a été relue : vérifiez-la avant de décider.', siret_check_required: 'Contrôlez d\'abord le SIRET.',
  authorization_check_required: 'Contrôlez d\'abord l\'autorisation professionnelle.', authorization_document_required: 'Demandez d\'abord le justificatif de l\'autorisation.',
  self_review: 'C\'est un établissement que vous gérez : un autre administrateur doit le traiter.', exempt_test: 'Établissement de démonstration : aucune décision Kbis possible.',
  document_required: 'Aucun Kbis transmis : impossible de décider.', siret_already_approved_elsewhere: 'Ce SIRET est déjà validé sur une autre fiche. Vérifiez avant de valider.',
  network: 'Connexion impossible. Vérifiez votre réseau.', missing: 'Cette partie n\'est pas encore installée sur le serveur.',
}
export class ApiError extends Error {
  constructor(code) { super(MESSAGES[code] ?? 'Une erreur est survenue. Réessayez dans un instant.'); this.code = code }
}
const listeners = new Set()
export const onAccessLost = (f) => { listeners.add(f); return () => listeners.delete(f) }

export function codeOf(error) {
  if (!error) return null
  if (['PGRST202', '42883'].includes(error.code)) return 'missing'
  if (['PGRST301', 'PGRST303'].includes(error.code)) return 'mfa_required'
  if (/^[a-z][a-z_]{2,40}$/.test(error.message ?? '')) return error.message
  return /fetch|network/i.test(error.message ?? '') ? 'network' : 'server'
}
export async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args).then((r) => r, (e) => ({ error: e }))
  if (error) {
    const code = codeOf(error)
    if (code === 'mfa_required' || code === 'not_allowed') listeners.forEach((f) => f(code))
    throw new ApiError(code)
  }
  return data
}
export async function callFunction(name, body) {
  const { data, error } = await supabase.functions.invoke(name, { body })
  if (error) throw new ApiError({ 403: 'not_allowed', 404: 'not_found', 429: 'rate_limited' }[error.context?.status] ?? 'server')
  return data
}

/** Lecture relue toutes les `every` ms tant que l'onglet est visible. La dernière valeur reste affichée pendant une panne, avec l'erreur. */
export function useLive(load, deps, every = 0) {
  const [state, set] = useState({ data: null, error: null, loading: true, at: null })
  const run = useRef(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fn = useCallback(load, deps)
  const refresh = useCallback(async (quiet = true) => {
    const n = ++run.current
    if (!quiet) set((s) => ({ ...s, data: null, loading: true, error: null }))
    try { const data = await fn(); if (n === run.current) set({ data, error: null, loading: false, at: Date.now() }) }
    catch (error) { if (n === run.current) set((s) => ({ ...s, error, loading: false })) }
  }, [fn])
  useEffect(() => {
    refresh(false)
    if (!every) return () => { run.current++ }
    const t = setInterval(() => { if (!document.hidden) refresh() }, every)
    const back = () => { if (!document.hidden) refresh() }
    document.addEventListener('visibilitychange', back)
    return () => { run.current++; clearInterval(t); document.removeEventListener('visibilitychange', back) }
  }, [refresh, every])
  return { ...state, refresh }
}

/** Liste page par page ; une réponse arrivée après un changement de filtre est ignorée. */
export function usePages(fetchPage, deps, size) {
  const [s, set] = useState({ items: [], loading: true, error: null, more: false })
  const run = useRef(0), items = useRef([])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fn = useCallback(fetchPage, deps)
  const load = useCallback(async (reset) => {
    const n = ++run.current
    if (reset) items.current = []
    set((x) => ({ ...x, items: items.current, loading: true, error: null }))
    try {
      const page = await fn(items.current.at(-1) ?? null)
      if (n !== run.current) return
      items.current = [...items.current, ...page]
      set({ items: items.current, loading: false, error: null, more: page.length >= size })
    } catch (error) { if (n === run.current) set((x) => ({ ...x, loading: false, error })) }
  }, [fn, size])
  useEffect(() => { load(true); return () => { run.current++ } }, [load])
  return { ...s, next: () => load(false), reload: () => load(true) }
}


/** Fichier privé : lu avec l'identité de l'administrateur, gardé en mémoire seulement. */
export async function privateFile(bucket, path) {
  const { data, error } = await supabase.storage.from(bucket).download(path)
  if (error) throw new ApiError('not_found')
  return URL.createObjectURL(data)
}
