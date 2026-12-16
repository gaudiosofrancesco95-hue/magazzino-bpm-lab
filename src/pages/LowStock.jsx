import { useMemo } from 'react'
import ProductCard from '../components/ProductCard'
import { isLow } from '../lib/format'
import { IconCheck } from '../components/Icons'

export default function LowStock({ store, catName, onOpen, onAdjust, onMulti }) {
  const list = useMemo(
    () => store.products
      .filter((p) => !p.archived && isLow(p))
      .sort((a, b) => a.quantity - a.min_quantity - (b.quantity - b.min_quantity) || a.name.localeCompare(b.name, 'it')),
    [store.products],
  )
  const empty = list.filter((p) => p.quantity === 0).length

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Scorte basse</h1>
          <p className="page-sub">
            Prodotti con disponibilità pari o inferiore alla soglia minima. Escono automaticamente dall’elenco quando vengono riforniti.
          </p>
        </div>
        {list.length > 0 && (
          <div style={{ display: 'flex', gap: 8 }}>
            <span className="tag amber">{list.length} sotto soglia</span>
            {empty > 0 && <span className="tag red">{empty} esauriti</span>}
          </div>
        )}
      </div>
      {store.loading ? (
        <div className="skeleton" style={{ height: 196 }} />
      ) : list.length === 0 ? (
        <div className="empty-state">
          <IconCheck />
          <h3>Tutte le scorte sono sopra la soglia</h3>
          <p>Nessun prodotto da riordinare al momento.</p>
        </div>
      ) : (
        <div className="grid">
          {list.map((p) => (
            <ProductCard key={p.id} product={p} categoryName={catName(p.category_id)} onOpen={onOpen} onAdjust={onAdjust} onMulti={onMulti} />
          ))}
        </div>
      )}
    </>
  )
}
