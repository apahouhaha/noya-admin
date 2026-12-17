// Entrée du cockpit : mot de passe, puis code à 6 chiffres. Ces écrans guident ; le serveur refuse de toute façon toute donnée sans les deux.
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { onAccessLost, rpc } from '../lib/api'
import { Note } from '../ui/bits'

const IDLE = 12 * 3600_000, KEY = 'cockpit-vu'
const seen = () => { try { localStorage.setItem(KEY, String(Date.now())) } catch { /* stockage refusé : pas de mémoire d'activité */ } }
const idle = () => { try { const v = Number(localStorage.getItem(KEY)); return v > 0 && Date.now() - v > IDLE } catch { return false } }

const Frame = ({ title, text, children }) => <div className="login"><div className="box">
  <img src="/icone-192.png" alt="" width="72" height="72" style={{ borderRadius: 18, justifySelf: 'center' }} />
  <div style={{ textAlign: 'center' }}><h1>{title}</h1>{text && <p className="muted" style={{ marginTop: 6 }}>{text}</p>}</div>{children}</div></div>
const SignOut = () => <button className="btn ghost" type="button" onClick={() => supabase.auth.signOut({ scope: 'local' })}>Changer de compte</button>

export default function Gate({ children }) {
  const [step, setStep] = useState('loading') // loading | login | reset | enroll | code | denied | offline | ok
  const check = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return setStep('login')
    if (idle()) { await supabase.auth.signOut({ scope: 'local' }); return setStep('login') }
    const { data: aal, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    if (error) return setStep('offline')
    if (aal.currentLevel !== 'aal2') return setStep(aal.nextLevel === 'aal2' ? 'code' : 'enroll')
    try { await rpc('cockpit_search', { p_query: '' }); seen(); setStep('ok') } catch (e) { setStep({ not_allowed: 'denied', mfa_required: 'code', missing: 'missing' }[e.code] ?? 'offline') }
  }, [])
  useEffect(() => {
    let recovery = location.hash.includes('type=recovery')
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') { recovery = true; setStep('reset') } else if (event === 'SIGNED_OUT') setStep('login')
    })
    if (!recovery) check()
    const off = onAccessLost((code) => setStep(code === 'mfa_required' ? 'code' : 'denied'))
    const t = setInterval(() => { if (idle()) supabase.auth.signOut({ scope: 'local' }) }, 60_000)
    addEventListener('pointerdown', seen); addEventListener('keydown', seen)
    return () => { data.subscription.unsubscribe(); off(); clearInterval(t); removeEventListener('pointerdown', seen); removeEventListener('keydown', seen) }
  }, [check])

  if (step === 'ok') return children
  if (step === 'login') return <Login onDone={() => { seen(); check() }} />
  if (step === 'reset') return <Reset onDone={check} />
  if (step === 'enroll') return <Enroll onDone={check} />
  if (step === 'code') return <Code onDone={check} />
  if (step === 'denied') return <Frame title="Accès refusé" text="Ce compte n'a pas le droit d'administrer NOYA LIVE."><SignOut /></Frame>
  if (step === 'missing') return <Frame title="Cockpit pas encore installé" text="La partie serveur du cockpit n'est pas installée sur cette base."><SignOut /></Frame>
  if (step === 'offline') return <Frame title="Connexion impossible" text="Le serveur ne répond pas. Vérifiez votre réseau."><button className="btn main" onClick={() => { setStep('loading'); check() }}>Réessayer</button><SignOut /></Frame>
  return <Frame title="NOYA LIVE" text="Ouverture du cockpit…" />
}

function Login({ onDone }) {
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [forgot, setForgot] = useState(false), [busy, setBusy] = useState(false), [msg, setMsg] = useState(null)
  async function submit(e) {
    e.preventDefault(); setBusy(true); setMsg(null)
    if (forgot) {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin })
      setMsg(error && error.status !== 400 ? { bad: 'Envoi impossible pour le moment. Réessayez dans quelques minutes.' } : { ok: 'Si ce compte existe, un e-mail vient de partir. Ouvrez le lien sur cet appareil.' })
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (!error) return onDone()
      setMsg({ bad: error.status === 400 ? 'E-mail ou mot de passe incorrect.' : error.status === 429 ? 'Trop d\'essais. Attendez quelques minutes.' : 'Connexion impossible. Vérifiez votre réseau.' })
    }
    setBusy(false)
  }
  return <Frame title="Cockpit NOYA LIVE" text={forgot ? 'Recevez un lien pour choisir un nouveau mot de passe.' : 'Réservé aux administrateurs.'}><form onSubmit={submit}>
    <label className="lab">E-mail<input className="field" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
    {!forgot && <label className="lab">Mot de passe<input className="field" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>}
    {msg?.bad && <Note tone="bad">{msg.bad}</Note>}{msg?.ok && <Note icon="check">{msg.ok}</Note>}
    <button className="btn main" disabled={busy}>{busy ? 'Un instant…' : forgot ? 'Envoyer le lien' : 'Se connecter'}</button>
    <button type="button" className="btn ghost" onClick={() => { setForgot(!forgot); setMsg(null) }}>{forgot ? 'Retour à la connexion' : 'Mot de passe oublié'}</button>
  </form></Frame>
}

function Reset({ onDone }) {
  const [a, setA] = useState(''), [b, setB] = useState(''), [code, setCode] = useState(''), [factor, setFactor] = useState(null), [error, setError] = useState(null), [busy, setBusy] = useState(false)
  useEffect(() => { supabase.auth.mfa.listFactors().then(({ data }) => setFactor(data?.totp?.find((f) => f.status === 'verified')?.id ?? null)) }, [])
  async function submit(e) {
    e.preventDefault()
    if (a.length < 12) return setError('Choisissez au moins 12 caractères.')
    if (a !== b) return setError('Les deux mots de passe sont différents.')
    setBusy(true); setError(null)
    // Compte déjà protégé par un code : le serveur l'exige pour changer le mot de passe.
    if (factor) { const r = await supabase.auth.mfa.challengeAndVerify({ factorId: factor, code }); if (r.error) { setBusy(false); return setError('Code incorrect ou expiré.') } }
    const { error: x } = await supabase.auth.updateUser({ password: a })
    setBusy(false)
    if (x) return setError(x.code === 'same_password' ? 'Choisissez un mot de passe différent de l\'ancien.' : x.code === 'weak_password' ? 'Ce mot de passe est trop simple.' : 'Changement impossible. Demandez un nouveau lien.')
    history.replaceState(null, '', '/'); seen(); onDone()
  }
  return <Frame title="Nouveau mot de passe"><form onSubmit={submit}>
    <label className="lab">Nouveau mot de passe<input className="field" type="password" autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} /></label>
    <label className="lab">Confirmez<input className="field" type="password" autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} /></label>
    {factor && <CodeField value={code} onChange={setCode} />}
    {error && <Note tone="bad">{error}</Note>}<button className="btn main" disabled={busy}>Enregistrer</button></form></Frame>
}

const CodeField = ({ value, onChange }) => <label className="lab">Code à 6 chiffres<input className="field num" style={{ fontSize: 24, letterSpacing: 8, textAlign: 'center' }} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} /></label>

function Code({ onDone }) {
  const [code, setCode] = useState(''), [error, setError] = useState(null), [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError(null)
    const { data } = await supabase.auth.mfa.listFactors(), id = data?.totp?.find((f) => f.status === 'verified')?.id
    const r = id ? await supabase.auth.mfa.challengeAndVerify({ factorId: id, code }) : { error: true }
    setBusy(false); if (r.error) { setCode(''); setError('Code incorrect ou expiré. Essayez le suivant.') } else onDone()
  }
  return <Frame title="Vérification" text="Ouvrez votre application de codes et recopiez celui de NOYA LIVE."><form onSubmit={submit}><CodeField value={code} onChange={setCode} />{error && <Note tone="bad">{error}</Note>}
    <button className="btn main" disabled={busy || code.length !== 6}>Entrer</button><SignOut /></form></Frame>
}

function Enroll({ onDone }) {
  const [f, setF] = useState(null), [code, setCode] = useState(''), [error, setError] = useState(null), [show, setShow] = useState(false), [busy, setBusy] = useState(false)
  async function start() {
    setBusy(true); setError(null)
    const { data: old } = await supabase.auth.mfa.listFactors()
    for (const x of (old?.all ?? []).filter((y) => y.status === 'unverified')) await supabase.auth.mfa.unenroll({ factorId: x.id })
    const { data, error: x } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `Cockpit ${new Date().toISOString().slice(0, 16)}`, issuer: 'NOYA LIVE' })
    setBusy(false); if (x) setError('Activation impossible pour le moment.'); else setF(data)
  }
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError(null)
    const { error: x } = await supabase.auth.mfa.challengeAndVerify({ factorId: f.id, code })
    setBusy(false); if (x) { setCode(''); setError('Code incorrect ou expiré. Essayez le suivant.') } else onDone()
  }
  if (!f) return <Frame title="Protégez votre accès" text="Le cockpit donne accès à toutes les données. Un code, généré par votre téléphone, sera demandé en plus du mot de passe."><Note icon="lock">Installez une application de codes si vous n'en avez pas : Google Authenticator, Microsoft Authenticator ou celle de votre téléphone.</Note>
    {error && <Note tone="bad">{error}</Note>}<button className="btn main" disabled={busy} onClick={start}>J'ai mon application, continuer</button><SignOut /></Frame>
  return <Frame title="Scannez ce code" text="Dans votre application de codes : ajouter un compte, puis scanner."><form onSubmit={submit}>
    <img src={f.totp.qr_code} alt="Code à scanner" style={{ background: '#fff', padding: 10, borderRadius: 14, width: 210, justifySelf: 'center' }} />
    {show ? <p className="mono" style={{ textAlign: 'center', overflowWrap: 'anywhere' }}>{f.totp.secret}</p> : <button type="button" className="btn ghost sm" onClick={() => setShow(true)}>Je suis sur le même téléphone : afficher la clé à copier</button>}
    <CodeField value={code} onChange={setCode} />{error && <Note tone="bad">{error}</Note>}<button className="btn main" disabled={busy || code.length !== 6}>Activer la protection</button></form></Frame>
}
