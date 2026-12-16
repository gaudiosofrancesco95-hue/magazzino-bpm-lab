import { useMemo, useState } from 'react'
import ProductCard from '../components/ProductCard'
import { isLow, normalize } from '../lib/format'
import { IconAlert, IconArchive, IconBox, IconDatabase, IconDownload, IconMore, IconPlus, IconSearch, IconTag, IconX } from '../components/Icons'

const SORTS = {
  name: { label: 'Nome (A–Z)', fn: (a, b) => a.name.localeCompare(b.name, 'it') },
  category: { label: 'Categoria', fn: null },
  qty_asc: { label: 'Disponibilità (crescente)', fn: (a, b) => a.quantity - b.quantity || a.name.localeCompare(b.name, 'it') },
  qty_desc: { label: 'Disponibilità (decrescente)', fn: (a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name, 'it') },
  recent: { label: 'Aggiornati di recente', fn: (a, b) => b.updated_at.localeCompare(a.updated_at) },
}

export default function Stock({ store, catName, ui, onNew, onOpen, onAdjust, onMulti, onExport, onCategories, goLow }) {
  const { products, categories, loading } = store
  const { query, setQuery, cat, setCat, sort, setSort, showArchived, setShowArchived } = ui
  const [menu, setMenu] = useState(false)

  const lowCount = useMemo(() => products.filter((p) => !p.archived && isLow(p)).length, [products])

  const list = useMemo(() => {
    const q = normalize(query.trim())
    const terms = q ? q.split(/\s+/) : []
    let l = products.filter((p) => p.archived === showArchived)
    if (cat === 'none') l = l.filter((p) => !p.category_id)
    else if (cat) l = l.filter((p) => p.category_id === cat)
    if (terms.length) {
      l = l.filter((p) => {
        const hay = normalize([p.name, p.code, p.catalog_code, p.brand, catName(p.category_id), p.location].join(' '))
        return terms.every((t) => hay.includes(t))
      })
    }
    const fn = sort === 'category'
      ? (a, b) => (catName(a.category_id) || '~').localeCompare(catName(b.category_id) || '~', 'it') || a.name.localeCompare(b.name, 'it')
      : SORTS[sort].fn
    return l.sort(fn)
  }, [products, query, cat, sort, showArchived, catName])

  const active = products.filter((p) => !p.archived)

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{showArchived ? 'Prodotti archiviati' : 'Magazzino'}</h1>
          <p className="page-sub">
            {showArchived
              ? 'I prodotti archiviati non compaiono nel magazzino; lo storico dei movimenti resta disponibile.'
              : `${active.length} prodotti attivi · ${list.length} visualizzati`}
          </p>
        </div>
      </div>

      {lowCount > 0 && !showArchived && (
        <div className="notice" role="status">
          <IconAlert />
          <span><strong>{lowCount} {lowCount === 1 ? 'prodotto' : 'prodotti'}</strong> sotto la soglia minima di sicurezza.</span>
          <button className="btn btn-secondary btn-sm" onClick={goLow}>Visualizza</button>
        </div>
      )}

      <div className="toolbar">
        <div className="search">
          <IconSearch />
          <input className="input" type="search" placeholder={window.innerWidth < 720 ? 'Cerca prodotto, codice, marca…' : 'Cerca per nome, codice, catalogo, marca o categoria'}
            value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Cerca prodotti" enterKeyHint="search" />
          {query && <button className="clear" onClick={() => setQuery('')} aria-label="Cancella ricerca"><IconX /></button>}
        </div>
        <select className="select" value={cat ?? ''} aria-label="Filtra per categoria"
          onChange={(e) => setCat(e.target.value === '' ? null : e.target.value === 'none' ? 'none' : Number(e.target.value))}>
          <option value="">Tutte le categorie</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          <option value="none">Senza categoria</option>
        </select>
        <select className="select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Ordina">
          {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>Ordina: {s.label}</option>)}
        </select>
        <div className="menu-wrap">
          <button className="icon-btn" onClick={() => setMenu((m) => !m)} aria-label="Altre azioni" aria-expanded={menu}><IconMore /></button>
          {menu && (
            <>
              <div style={{ position: 'fixed', inset: 0, zIndex: 39 }} onClick={() => setMenu(false)} />
              <div className="menu" role="menu" onClick={() => setMenu(false)}>
                <div className="menu-label">Esporta</div>
                <button role="menuitem" onClick={() => onExport('xlsx')}><IconDownload />Excel (.xlsx) – inventario e movimenti</button>
                <button role="menuitem" onClick={() => onExport('csv')}><IconDownload />CSV – inventario</button>
                <button role="menuitem" onClick={() => onExport('backup')}><IconDatabase />Backup completo (JSON)</button>
                <hr />
                <button role="menuitem" onClick={onCategories}><IconTag />Gestisci categorie</button>
                <button role="menuitem" onClick={() => setShowArchived(!showArchived)}>
                  <IconArchive />{showArchived ? 'Torna al magazzino' : 'Mostra prodotti archiviati'}
                </button>
              </div>
            </>
          )}
        </div>
        <button className="btn btn-primary new-btn" onClick={onNew}><IconPlus />Nuovo prodotto</button>
      </div>

      <div className="chips" role="group" aria-label="Categorie">
        <button className="chip" aria-pressed={cat == null} onClick={() => setCat(null)}>Tutti</button>
        {categories.map((c) => (
          <button key={c.id} className="chip" aria-pressed={cat === c.id} onClick={() => setCat(cat === c.id ? null : c.id)}>{c.name}</button>
        ))}
      </div>

      {loading ? (
        <div className="grid">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton" style={{ height: 196 }} />)}</div>
      ) : list.length === 0 ? (
        <div className="empty-state">
          <IconBox />
          {products.length === 0 ? (
            <>
              <h3>Il magazzino è vuoto</h3>
              <p>Inizia catalogando il primo prodotto.</p>
              <button className="btn btn-primary" onClick={onNew}><IconPlus />Nuovo prodotto</button>
            </>
          ) : (
            <>
              <h3>Nessun prodotto trovato</h3>
              <p>Modifica la ricerca o i filtri.</p>
              {(query || cat) && <button className="btn btn-secondary" onClick={() => { setQuery(''); setCat(null) }}>Azzera filtri</button>}
            </>
          )}
        </div>
      ) : (
        <div className="grid">
          {list.map((p) => (
            <ProductCard key={p.id} product={p} categoryName={catName(p.category_id)}
              onOpen={onOpen} onAdjust={onAdjust} onMulti={onMulti} />
          ))}
        </div>
      )}
    </>
  )
}
