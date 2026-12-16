import { useEffect, useState } from 'react'
import { fetchMovements } from '../lib/api'
import { formatDateTime, isLow, KIND_LABEL, unitLabel } from '../lib/format'
import { Thumb, useBump } from './ProductCard'
import { IconAlert, IconArchive, IconEdit, IconMinus, IconPlus, IconRestore, IconX } from './Icons'

export default function ProductDetail({ product: p, categoryName, onClose, onAdjust, onMulti, onEdit, onArchive, refreshKey }) {
  const [moves, setMoves] = useState(null)
  const bump = useBump(p.quantity)
  const low = isLow(p)

  useEffect(() => {
    let alive = true
    fetchMovements({ productId: p.id, limit: 15 }).then((m) => alive && setMoves(m)).catch(() => alive && setMoves([]))
    return () => { alive = false }
  }, [p.id, refreshKey])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const rows = [
    ['Codice interno', <span className="code">{p.code}</span>],
    ['Categoria', categoryName],
    ['Marca / produttore', p.brand],
    ['Codice catalogo', p.catalog_code],
    ['Unità di misura', p.unit],
    ['Posizione', p.location],
    ['Soglia minima', `${p.min_quantity} ${unitLabel(p.unit, p.min_quantity)}`],
    ['Note', p.notes],
    ['Ultimo aggiornamento', formatDateTime(p.updated_at)],
  ]

  return (
    <>
      <div className="overlay" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="pd-title">
        <div className="drawer-head">
          <h2 id="pd-title">{p.name}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Chiudi"><IconX /></button>
        </div>
        <div className="drawer-body">
          <Thumb path={p.photo_path} className="detail-photo" alt={p.name} />
          <div className={`detail-stock ${low ? 'card low' : ''}`} style={low ? { borderRadius: 0, border: 0 } : undefined}>
            {low && !p.archived && (
              <div className="notice" style={{ marginBottom: 12 }}>
                <IconAlert />
                <span>
                  <strong>{p.quantity === 0 ? 'Prodotto esaurito' : 'Scorte in esaurimento'}</strong> — disponibilità residua{' '}
                  {p.quantity} {unitLabel(p.unit, p.quantity)} (soglia {p.min_quantity})
                </span>
              </div>
            )}
            <div className="section-label">Disponibilità</div>
            <div className={`qty${bump ? ' bump' : ''}`}>
              {p.quantity}<span className="unit">{unitLabel(p.unit, p.quantity)}</span>
            </div>
            {!p.archived && (
              <>
                <div className="stock-actions">
                  <button className="btn btn-secondary" onClick={() => onAdjust(p, -1)} disabled={p.quantity <= 0}><IconMinus />Preleva</button>
                  <button className="btn btn-primary" onClick={() => onAdjust(p, 1)}><IconPlus />Aggiungi</button>
                </div>
                <button className="btn btn-ghost more-btn" style={{ marginTop: 8 }} onClick={() => onMulti(p)}>Preleva o aggiungi più unità…</button>
              </>
            )}
          </div>

          <dl className="dl">
            {rows.map(([k, val]) => (
              <div key={k} style={{ display: 'contents' }}>
                <dt>{k}</dt>
                <dd>{val || <span className="muted">—</span>}</dd>
              </div>
            ))}
          </dl>

          <div className="detail-section">
            <h3 className="section-label">Ultimi movimenti</h3>
            {!moves ? (
              <div className="skeleton" style={{ height: 120 }} />
            ) : moves.length === 0 ? (
              <p className="muted">Nessun movimento registrato.</p>
            ) : (
              <div className="table-wrap">
                <table className="data">
                  <tbody>
                    {moves.map((m) => (
                      <tr key={m.id}>
                        <td>{formatDateTime(m.created_at)}<div className="muted" style={{ fontSize: 12 }}>{m.user_name || '—'}</div></td>
                        <td>{KIND_LABEL[m.kind]}</td>
                        <td className={`num ${m.delta < 0 ? 'delta-neg' : 'delta-pos'}`}>{m.delta > 0 ? '+' : ''}{m.delta}</td>
                        <td className="num muted">{m.qty_before} → {m.qty_after}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
        <div className="drawer-foot">
          <button className="btn btn-secondary" onClick={() => onEdit(p)}><IconEdit />Modifica</button>
          {p.archived ? (
            <button className="btn btn-secondary" onClick={() => onArchive(p, false)}><IconRestore />Ripristina</button>
          ) : (
            <button className="btn btn-danger" onClick={() => onArchive(p, true)}><IconArchive />Archivia</button>
          )}
        </div>
      </aside>
    </>
  )
}
