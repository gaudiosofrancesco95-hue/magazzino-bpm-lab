import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { errorMessage } from '../lib/format'
import { IconBox, IconShield, IconSync, IconAlert, IconCamera } from './Icons'

export default function Login() {
  const [mode, setMode] = useState('login') // login | signup | reset
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw new Error(/invalid/i.test(error.message) ? 'Email o password non corretti.' : error.message)
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email, password,
          options: { data: { full_name: name.trim() }, emailRedirectTo: window.location.origin },
        })
        if (error) throw error
        if (!data.session) setMsg({ type: 'info', text: 'Registrazione completata. Controlla la tua email per confermare l’account, poi accedi.' })
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
        if (error) throw error
        setMsg({ type: 'info', text: 'Se l’indirizzo è registrato, riceverai un’email per reimpostare la password.' })
      }
    } catch (err) {
      setMsg({ type: 'error', text: errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  const titles = {
    login: ['Accedi', 'Inserisci le tue credenziali per accedere al magazzino.'],
    signup: ['Crea un account', 'Registrati con l’email del laboratorio.'],
    reset: ['Recupera password', 'Ti invieremo un link per impostare una nuova password.'],
  }

  return (
    <div className="auth-wrap">
      <aside className="auth-side">
        <div>
          <h1>MAGAZZINO BPM lab<small>Gestione inventario di laboratorio</small></h1>
          <ul>
            <li><IconBox />Disponibilità aggiornata di reagenti, kit e consumabili</li>
            <li><IconAlert />Avviso automatico quando le scorte scendono sotto soglia</li>
            <li><IconCamera />Catalogazione rapida con la fotocamera dello smartphone</li>
            <li><IconSync />Dati condivisi e sincronizzati in tempo reale</li>
            <li><IconShield />Storico completo di prelievi e carichi</li>
          </ul>
        </div>
        <footer>BPM lab · Uso interno</footer>
      </aside>

      <main className="auth-main">
        <h2>{titles[mode][0]}</h2>
        <p>{titles[mode][1]}</p>
        {msg && (
          <div className={`notice ${msg.type}`} role="alert">
            {msg.type === 'error' ? <IconAlert /> : <IconShield />}
            <span>{msg.text}</span>
          </div>
        )}
        <form className="auth-form" onSubmit={submit}>
          {mode === 'signup' && (
            <div className="field">
              <label htmlFor="name">Nome e cognome</label>
              <input id="name" className="input" required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              <div className="hint">Comparirà nello storico dei movimenti.</div>
            </div>
          )}
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" className="input" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </div>
          {mode !== 'reset' && (
            <div className="field">
              <label htmlFor="pw">Password</label>
              <input id="pw" type="password" className="input" required minLength={6} value={password}
                onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
            </div>
          )}
          <button className="btn btn-primary btn-block" disabled={busy}>
            {busy && <span className="spinner" />}
            {mode === 'login' ? 'Accedi' : mode === 'signup' ? 'Registrati' : 'Invia link'}
          </button>
        </form>
        <div className="auth-switch">
          {mode === 'login' ? (
            <>
              Non hai un account? <button onClick={() => { setMode('signup'); setMsg(null) }}>Registrati</button>
              <br />
              <button style={{ marginTop: 8 }} onClick={() => { setMode('reset'); setMsg(null) }}>Password dimenticata?</button>
            </>
          ) : (
            <>Hai già un account? <button onClick={() => { setMode('login'); setMsg(null) }}>Accedi</button></>
          )}
        </div>
      </main>
    </div>
  )
}
