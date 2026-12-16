import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase, isConfigured } from './lib/supabase'
import { useStore } from './lib/useStore'
import { errorMessage, isLow, unitLabel } from './lib/format'
import { exportBackup, exportExcel, exportInventoryCsv } from './lib/export'
import { useToast } from './components/Toasts'
import Login from './components/Login'
import ProductForm from './components/ProductForm'
import ProductDetail from './components/ProductDetail'
import QuantityDialog from './components/QuantityDialog'
import CategoriesDialog from './components/CategoriesDialog'
import Stock from './pages/Stock'
import LowStock from './pages/LowStock'
import Movements from './pages/Movements'
import { IconAlert, IconBox, IconHistory, IconLogout, IconPlus } from './components/Icons'

// Navigazione via hash: funziona su qualsiasi hosting statico senza configurazione
function useRoute() {
  const read = () => window.location.hash.replace(/^#\/?/, '') || 'magazzino'
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const on = () => { setRoute(read()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const go = useCallback((r) => { window.location.hash = `/${r}` }, [])
  return [route, go]
}

const NAV = [
  { id: 'magazzino', label: 'Magazzino', short: 'Magazzino', Icon: IconBox },
  { id: 'nuovo', label: 'Aggiungi prodotto', short: 'Aggiungi', Icon: IconPlus },
  { id: 'scorte', label: 'Scorte basse', short: 'Scorte', Icon: IconAlert },
  { id: 'movimenti', label: 'Movimenti', short: 'Movimenti', Icon: IconHistory },
]

export default function App() {
  const [session, setSession] = useState(undefined)
  const [recovery, setRecovery] = useState(false)

  useEffect(() => {
    if (!isConfigured) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (!isConfigured) return <NotConfigured />
  if (session === undefined) return <div className="center-screen"><span className="spinner" /></div>
  if (!session) return <Login />
  if (recovery) return <NewPassword onDone={() => setRecovery(false)} />
  return <Main session={session} />
}

function Main({ session }) {
  const toast = useToast()
  const store = useStore(session)
  const [route, go] = useRoute()
  const [openId, setOpenId] = useState(null)
  const [multi, setMulti] = useState(null)
  const [catsOpen, setCatsOpen] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)
  // stato filtri conservato tra le sezioni
  const [query, setQuery] = useState('')
  const [cat, setCat] = useState(null)
  const [sort, setSort] = useState('name')
  const [showArchived, setShowArchived] = useState(false)
  const ui = { query, setQuery, cat, setCat, sort, setSort, showArchived, setShowArchived }

  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false)
    window.addEventListener('online', on); window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])

  const catMap = useMemo(() => Object.fromEntries(store.categories.map((c) => [c.id, c.name])), [store.categories])
  const catName = useCallback((id) => catMap[id] || '', [catMap])
  const lowCount = useMemo(() => store.products.filter((p) => !p.archived && isLow(p)).length, [store.products])
  const openProduct = store.products.find((p) => p.id === openId)

  const userName = session.user.user_metadata?.full_name || session.user.email
  const initials = userName.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join('')

  const onAdjust = useCallback(async (p, delta) => {
    if (p.quantity + delta < 0) return
    try {
      const row = await store.adjust(p, delta)
      // Avviso solo nel momento in cui si scende sotto soglia (nessuna notifica ripetuta)
      if (delta < 0 && isLow(row) && row.quantity - delta > row.min_quantity) {
        toast(`Scorte in esaurimento: ${row.name} — disponibilità residua ${row.quantity} ${unitLabel(row.unit, row.quantity)}`,
          { type: 'warn', key: `low-${row.id}`, duration: 6000 })
      } else if (Math.abs(delta) > 1) {
        toast(`${delta < 0 ? 'Prelevate' : 'Aggiunte'} ${Math.abs(delta)} ${unitLabel(row.unit, Math.abs(delta))} · ${row.name}`, { type: 'ok' })
      }
    } catch (e) {
      const insufficient = e?.hint === 'INSUFFICIENT'
      toast(insufficient ? `Quantità non disponibile per ${p.name}: un altro utente l’ha appena prelevata.` : errorMessage(e),
        { type: 'error', key: `err-${p.id}` })
    }
  }, [store, toast])

  const onArchive = useCallback(async (p, archived) => {
    if (archived && !window.confirm(`Archiviare "${p.name}"?\nIl prodotto non comparirà più nel magazzino, ma lo storico dei movimenti resterà disponibile. Potrai ripristinarlo in qualsiasi momento.`)) return
    try {
      await store.save(p.id, { archived })
      setOpenId(null)
      toast(archived ? `${p.name} archiviato` : `${p.name} ripristinato`, {
        type: 'ok',
        action: archived ? { label: 'Annulla', onClick: () => store.save(p.id, { archived: false }) } : undefined,
      })
    } catch (e) {
      toast(errorMessage(e), { type: 'error' })
    }
  }, [store, toast])

  const onExport = useCallback(async (type) => {
    try {
      const products = store.products
      if (type === 'csv') exportInventoryCsv(products, store.categories)
      else {
        toast('Preparazione del file in corso…', { key: 'export' })
        if (type === 'xlsx') await exportExcel(products, store.categories)
        else await exportBackup(products, store.categories)
        toast('Esportazione completata', { type: 'ok', key: 'export' })
      }
    } catch (e) {
      toast(`Esportazione non riuscita: ${errorMessage(e)}`, { type: 'error', key: 'export' })
    }
  }, [store, toast])

  const editMatch = route.match(/^modifica\/(.+)$/)
  const editing = editMatch && store.products.find((p) => p.id === editMatch[1])
  const section = editMatch ? null : route

  const actions = { onOpen: (p) => setOpenId(p.id), onAdjust, onMulti: (p) => setMulti(p) }

  let page
  if (route === 'nuovo') {
    page = (
      <>
        <div className="page-head">
          <div><h1 className="page-title">Nuovo prodotto</h1><p className="page-sub">Scatta una foto della confezione e compila i dati essenziali. I campi facoltativi possono essere completati in seguito.</p></div>
        </div>
        <ProductForm categories={store.categories} onSave={store.save} onSetQty={store.setQty}
          onDone={(saved) => { go('magazzino'); if (saved) setOpenId(saved.id) }} />
      </>
    )
  } else if (editMatch) {
    page = store.loading ? <div className="skeleton" style={{ height: 400 }} /> : editing ? (
      <>
        <div className="page-head"><div><h1 className="page-title">Modifica prodotto</h1><p className="page-sub">{editing.code} · {editing.name}</p></div></div>
        <ProductForm key={editing.id} product={editing} categories={store.categories} onSave={store.save} onSetQty={store.setQty}
          onDone={(saved) => { window.history.back(); if (saved) setOpenId(saved.id) }} />
      </>
    ) : <div className="empty-state"><h3>Prodotto non trovato</h3></div>
  } else if (route === 'scorte') {
    page = <LowStock store={store} catName={catName} {...actions} />
  } else if (route === 'movimenti') {
    page = <Movements lastMovement={store.lastMovement} onOpenProduct={(id) => setOpenId(id)} />
  } else {
    page = <Stock store={store} catName={catName} ui={ui} {...actions} onNew={() => go('nuovo')}
      onExport={onExport} onCategories={() => setCatsOpen(true)} goLow={() => go('scorte')} />
  }

  return (
    <>
      <header className="appbar">
        {!online && <div className="offline-bar">Connessione assente: le modifiche non possono essere salvate.</div>}
        <div className="appbar-inner">
          <a className="brand" href="#/magazzino" style={{ color: 'inherit', textDecoration: 'none' }}>
            <img className="brand-mark" src="/icon.svg" alt="" />
            <span>MAGAZZINO BPM lab</span>
            <span className="brand-sep" />
            <small>Inventario di laboratorio</small>
          </a>
          <div className="appbar-spacer" />
          <button className="user-chip" title="Esci" onClick={() => window.confirm('Vuoi uscire dall’account?') && supabase.auth.signOut()}>
            <span className="user-name">{userName}</span>
            <span className="avatar">{initials}</span>
            <IconLogout style={{ width: 18, height: 18 }} />
          </button>
        </div>
      </header>

      <nav className="tabs" aria-label="Sezioni">
        <div className="tabs-inner">
          {NAV.map(({ id, label, Icon }) => (
            <button key={id} className="tab" aria-current={section === id ? 'page' : undefined} onClick={() => go(id)}>
              <Icon />{label}
              {id === 'scorte' && lowCount > 0 && <span className="count-badge">{lowCount}</span>}
            </button>
          ))}
        </div>
      </nav>

      <main className="page">
        {store.error && (
          <div className="notice error" role="alert">
            <IconAlert /><span>Impossibile caricare i dati: {errorMessage(store.error)}</span>
            <button className="btn btn-secondary btn-sm" onClick={store.reload}>Riprova</button>
          </div>
        )}
        {page}
      </main>

      <nav className="bottomnav" aria-label="Sezioni">
        {NAV.map(({ id, short, Icon }) => (
          <button key={id} aria-current={section === id ? 'page' : undefined} onClick={() => go(id)}>
            <Icon />{short}
            {id === 'scorte' && lowCount > 0 && <span className="count-badge">{lowCount}</span>}
          </button>
        ))}
      </nav>

      {openProduct && (
        <ProductDetail product={openProduct} categoryName={catName(openProduct.category_id)}
          refreshKey={`${openProduct.quantity}-${openProduct.updated_at}`}
          onClose={() => setOpenId(null)} onAdjust={onAdjust} onMulti={(p) => setMulti(p)}
          onEdit={(p) => { setOpenId(null); go(`modifica/${p.id}`) }} onArchive={onArchive} />
      )}
      {multi && (
        <QuantityDialog product={store.products.find((p) => p.id === multi.id) || multi}
          initialMode={multi.quantity === 0 ? 'in' : 'out'}
          onClose={() => setMulti(null)}
          onConfirm={(delta) => { const p = store.products.find((x) => x.id === multi.id) || multi; setMulti(null); onAdjust(p, delta) }} />
      )}
      {catsOpen && (
        <CategoriesDialog categories={store.categories} products={store.products}
          onChanged={() => store.reload()} onClose={() => setCatsOpen(false)} />
      )}
    </>
  )
}

function NewPassword({ onDone }) {
  const toast = useToast()
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password: pw })
    setBusy(false)
    if (error) toast(errorMessage(error), { type: 'error' })
    else { toast('Password aggiornata', { type: 'ok' }); onDone() }
  }
  return (
    <div className="center-screen">
      <form className="form-card" style={{ width: 'min(420px, 92vw)' }} onSubmit={submit}>
        <div className="form-section">
          <h2>Imposta una nuova password</h2>
          <div className="field">
            <label htmlFor="npw">Nuova password</label>
            <input id="npw" type="password" className="input" minLength={6} required value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
          </div>
        </div>
        <div className="form-actions"><button className="btn btn-primary" disabled={busy}>Salva password</button></div>
      </form>
    </div>
  )
}

function NotConfigured() {
  return (
    <div className="center-screen" style={{ padding: 20 }}>
      <div className="form-card" style={{ maxWidth: 560 }}>
        <div className="form-section">
          <h2>Configurazione richiesta</h2>
          <p>L’applicazione non è collegata al database. Imposta le variabili <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> (file <code>.env</code> in locale, oppure nelle impostazioni del servizio di hosting) e ripubblica.</p>
          <p className="muted">Le istruzioni complete sono nel file README.md del progetto.</p>
        </div>
      </div>
    </div>
  )
}
