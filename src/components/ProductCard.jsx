import { memo, useEffect, useRef, useState } from 'react'
import { photoUrl } from '../lib/api'
import { isLow, unitLabel } from '../lib/format'
import { IconAlert, IconImage, IconMinus, IconPin, IconPlus } from './Icons'

export function Thumb({ path, className = 'thumb', alt = '' }) {
  const url = photoUrl(path)
  return (
    <div className={url ? className : `${className} no-photo`}>
      {url ? <img src={url} alt={alt} loading="lazy" decoding="async" /> : <IconImage />}
    </div>
  )
}

export function useBump(value) {
  const [bump, setBump] = useState(false)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    setBump(true)
    const t = setTimeout(() => setBump(false), 260)
    return () => clearTimeout(t)
  }, [value])
  return bump
}

function ProductCard({ product: p, categoryName, onOpen, onAdjust, onMulti }) {
  const low = isLow(p)
  const empty = p.quantity === 0
  const bump = useBump(p.quantity)
  const cls = ['card', low && 'low', empty && 'empty', p.archived && 'archived'].filter(Boolean).join(' ')

  return (
    <article className={cls} aria-label={p.name}>
      {low && !p.archived && (
        <div className="alert-strip" role="status">
          <IconAlert />
          {empty ? 'ESAURITO' : 'SCORTE IN ESAURIMENTO'} · soglia minima {p.min_quantity} {unitLabel(p.unit, p.min_quantity)}
        </div>
      )}
      <button className="card-body" onClick={() => onOpen(p)} aria-label={`Apri scheda ${p.name}`}>
        <Thumb path={p.photo_path} alt={p.name} />
        <div className="card-info">
          <h3 className="card-title">{p.name}</h3>
          <div className="meta">
            <span className="code">{p.code}</span>
            {p.brand && <span>{p.brand}</span>}
            {p.catalog_code && <span>Cat. {p.catalog_code}</span>}
          </div>
          <div className="card-tags">
            {categoryName && <span className="tag blue">{categoryName}</span>}
            {p.archived && <span className="tag">Archiviato</span>}
            {p.location && (
              <span className="meta loc"><IconPin />{p.location}</span>
            )}
          </div>
        </div>
      </button>

      <div className="stock">
        <div className="stock-qty">
          <div className="section-label">Disponibilità</div>
          <div className={`qty${bump ? ' bump' : ''}`} aria-live="polite">
            {p.quantity}<span className="unit">{unitLabel(p.unit, p.quantity)}</span>
          </div>
        </div>
        {!p.archived && (
          <div className="stock-actions">
            <button className="btn btn-secondary" onClick={() => onAdjust(p, -1)} disabled={p.quantity <= 0}
              aria-label={`Preleva una unità di ${p.name}`}>
              <IconMinus />Preleva
            </button>
            <button className="btn btn-primary" onClick={() => onAdjust(p, 1)} aria-label={`Aggiungi una unità di ${p.name}`}>
              <IconPlus />Aggiungi
            </button>
          </div>
        )}
        {!p.archived && (
          <button className="btn btn-ghost more-btn" onClick={() => onMulti(p)}>Preleva o aggiungi più unità…</button>
        )}
      </div>
    </article>
  )
}

export default memo(ProductCard)
