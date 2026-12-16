import { useState } from 'react'
import * as api from '../lib/api'
import { errorMessage } from '../lib/format'
import { useToast } from './Toasts'
import { IconCheck, IconPlus, IconX } from './Icons'

export default function CategoriesDialog({ categories, products, onChanged, onClose }) {
  const toast = useToast()
  const [names, setNames] = useState(() => Object.fromEntries(categories.map((c) => [c.id, c.name])))
  const [newName, setNewName] = useState('')
  const [busy, setBusy] = useState(false)
  const count = (id) => products.filter((p) => p.category_id === id && !p.archived).length

  async function run(fn, okMsg) {
    setBusy(true)
    try {
      await fn()
      await onChanged()
      if (okMsg) toast(okMsg, { type: 'ok' })
    } catch (e) {
      toast(errorMessage(e), { type: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const add = (e) => {
    e.preventDefault()
    if (!newName.trim()) return
    const order = Math.max(0, ...categories.filter((c) => c.sort_order < 99).map((c) => c.sort_order)) + 1
    run(() => api.createCategory(newName, order), 'Categoria aggiunta').then(() => setNewName(''))
  }

  const remove = (c) => {
    const n = count(c.id)
    const msg = n ? `Eliminare la categoria "${c.name}"? I ${n} prodotti associati resteranno senza categoria.` : `Eliminare la categoria "${c.name}"?`
    if (window.confirm(msg)) run(() => api.deleteCategory(c.id), 'Categoria eliminata')
  }

  return (
    <>
      <div className="overlay" onClick={onClose} />
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="cat-title" style={{ width: 'min(520px, calc(100% - 24px))' }}>
        <div className="dialog-head">
          <h2 id="cat-title">Gestione categorie</h2>
          <p>Rinomina, aggiungi o elimina le categorie usate per filtrare i prodotti.</p>
        </div>
        <div className="dialog-body">
          <ul className="cat-list">
            {categories.map((c) => {
              const val = names[c.id] ?? c.name
              const changed = val.trim() && val.trim() !== c.name
              return (
                <li key={c.id}>
                  <input className="input" value={val} aria-label="Nome categoria"
                    onChange={(e) => setNames((s) => ({ ...s, [c.id]: e.target.value }))} />
                  <span className="count">{count(c.id)} prod.</span>
                  {changed && (
                    <button className="icon-btn" disabled={busy} title="Salva" aria-label="Salva nome"
                      onClick={() => run(() => api.renameCategory(c.id, val), 'Categoria rinominata')}><IconCheck /></button>
                  )}
                  <button className="icon-btn" disabled={busy} title="Elimina" aria-label={`Elimina ${c.name}`} onClick={() => remove(c)}><IconX /></button>
                </li>
              )
            })}
          </ul>
          <form onSubmit={add} style={{ display: 'flex', gap: 8, marginTop: 14 }}>
            <input className="input" placeholder="Nuova categoria" value={newName} onChange={(e) => setNewName(e.target.value)} />
            <button className="btn btn-secondary" disabled={busy || !newName.trim()}><IconPlus />Aggiungi</button>
          </form>
        </div>
        <div className="dialog-foot">
          <button className="btn btn-primary" onClick={onClose}>Chiudi</button>
        </div>
      </div>
    </>
  )
}
