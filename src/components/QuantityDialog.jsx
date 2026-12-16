import { useEffect, useRef, useState } from 'react'
import { unitLabel } from '../lib/format'

/** Prelievo / carico di più unità in un'unica operazione. */
export default function QuantityDialog({ product, initialMode = 'out', onConfirm, onClose }) {
  const [mode, setMode] = useState(initialMode)
  const [n, setN] = useState(1)
  const inputRef = useRef(null)
  const max = mode === 'out' ? product.quantity : 9999
  const valid = Number.isInteger(n) && n >= 1 && n <= max

  useEffect(() => { inputRef.current?.select() }, [mode])
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function submit(e) {
    e.preventDefault()
    if (!valid) return
    onConfirm(mode === 'out' ? -n : n)
  }

  const after = mode === 'out' ? product.quantity - (n || 0) : product.quantity + (n || 0)

  return (
    <>
      <div className="overlay" onClick={onClose} />
      <form className="dialog" role="dialog" aria-modal="true" aria-labelledby="qd-title" onSubmit={submit}>
        <div className="dialog-head">
          <h2 id="qd-title">{product.name}</h2>
          <p>Disponibili: {product.quantity} {unitLabel(product.unit, product.quantity)}</p>
        </div>
        <div className="dialog-body">
          <div className="seg">
            <button type="button" aria-pressed={mode === 'out'} onClick={() => setMode('out')}>Preleva</button>
            <button type="button" aria-pressed={mode === 'in'} onClick={() => setMode('in')}>Aggiungi</button>
          </div>
          <div className="field">
            <label htmlFor="qd-n">Quantità</label>
            <div className="stepper">
              <button type="button" onClick={() => setN((v) => Math.max(1, (v || 1) - 1))} aria-label="Diminuisci">−</button>
              <input id="qd-n" ref={inputRef} className="input" type="number" inputMode="numeric" min={1} max={max}
                value={Number.isNaN(n) ? '' : n} onChange={(e) => setN(parseInt(e.target.value, 10))} autoFocus />
              <button type="button" onClick={() => setN((v) => Math.min(max, (v || 0) + 1))} aria-label="Aumenta">+</button>
            </div>
            {mode === 'out' && n > product.quantity
              ? <div className="err">Non puoi prelevare più di {product.quantity} {unitLabel(product.unit, product.quantity)}.</div>
              : <div className="hint">Dopo l’operazione: {after} {unitLabel(product.unit, after)}</div>}
          </div>
          <div className="quick-qty">
            {[2, 3, 5, 10, 20].map((v) => (
              <button type="button" key={v} onClick={() => setN(v)} disabled={mode === 'out' && v > product.quantity}>{v}</button>
            ))}
          </div>
        </div>
        <div className="dialog-foot">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Annulla</button>
          <button className="btn btn-primary" disabled={!valid}>
            {mode === 'out' ? `Preleva ${valid ? n : ''}` : `Aggiungi ${valid ? n : ''}`}
          </button>
        </div>
      </form>
    </>
  )
}
