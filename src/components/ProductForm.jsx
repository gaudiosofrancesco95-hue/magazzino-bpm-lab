import { useEffect, useRef, useState } from 'react'
import { compressImage } from '../lib/image'
import { deletePhoto, photoUrl, uploadPhoto } from '../lib/api'
import { errorMessage, UNITS } from '../lib/format'
import { useToast } from './Toasts'
import { IconCamera, IconImage, IconUpload, IconX } from './Icons'

const EMPTY = {
  name: '', brand: '', catalog_code: '', quantity: 0, unit: 'scatole',
  category_id: '', location: '', min_quantity: 2, notes: '',
}

export default function ProductForm({ product, categories, onSave, onSetQty, onDone }) {
  const toast = useToast()
  const editing = Boolean(product)
  const [v, setV] = useState(() => (product ? { ...EMPTY, ...nullsToEmpty(product) } : EMPTY))
  const [photo, setPhoto] = useState(null) // { blob, preview }
  const [removePhoto, setRemovePhoto] = useState(false)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  const cameraRef = useRef(null)
  const fileRef = useRef(null)
  const nameRef = useRef(null)

  useEffect(() => () => photo?.preview && URL.revokeObjectURL(photo.preview), [photo])

  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }))

  async function onFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const blob = await compressImage(file)
      setPhoto({ blob, preview: URL.createObjectURL(blob) })
      setRemovePhoto(false)
      setTimeout(() => nameRef.current?.focus(), 50)
    } catch (err) {
      toast(errorMessage(err), { type: 'error' })
    }
  }

  function validate() {
    const e = {}
    if (!v.name.trim()) e.name = 'Inserisci il nome del prodotto'
    const q = Number(v.quantity)
    if (!Number.isInteger(q) || q < 0) e.quantity = 'Inserisci un numero intero maggiore o uguale a 0'
    const m = Number(v.min_quantity)
    if (!Number.isInteger(m) || m < 0) e.min_quantity = 'Inserisci un numero intero maggiore o uguale a 0'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function submit(e, another = false) {
    e?.preventDefault()
    if (busy || !validate()) return
    setBusy(true)
    let uploaded = null
    try {
      if (photo) uploaded = await uploadPhoto(photo.blob)
      const values = {
        name: v.name.trim(),
        brand: v.brand.trim() || null,
        catalog_code: v.catalog_code.trim() || null,
        unit: v.unit.trim() || 'scatole',
        category_id: v.category_id ? Number(v.category_id) : null,
        location: v.location.trim() || null,
        min_quantity: Number(v.min_quantity),
        notes: v.notes.trim() || null,
      }
      if (uploaded) values.photo_path = uploaded
      else if (removePhoto) values.photo_path = null
      if (!editing) values.quantity = Number(v.quantity)

      let saved = await onSave(product?.id ?? null, values)
      if (editing && Number(v.quantity) !== product.quantity) {
        saved = await onSetQty({ ...product, quantity: product.quantity }, Number(v.quantity))
      }
      if (editing && (uploaded || removePhoto) && product.photo_path) deletePhoto(product.photo_path).catch(() => {})

      toast(editing ? 'Modifiche salvate' : `Prodotto ${saved.code} aggiunto al magazzino`, { type: 'ok' })
      if (another) {
        setV((s) => ({ ...EMPTY, category_id: s.category_id, location: s.location, unit: s.unit }))
        setPhoto(null)
        setErrors({})
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } else onDone(saved)
    } catch (err) {
      if (uploaded) deletePhoto(uploaded).catch(() => {})
      toast(errorMessage(err), { type: 'error', duration: 6000 })
    } finally {
      setBusy(false)
    }
  }

  const currentPhoto = photo?.preview || (!removePhoto && photoUrl(product?.photo_path))

  return (
    <form className="form-card" onSubmit={submit} noValidate>
      <section className="form-section">
        <h2>Fotografia</h2>
        <div className="photo-picker">
          <div className="photo-preview">
            {currentPhoto ? <img src={currentPhoto} alt="Anteprima prodotto" /> : <IconImage />}
          </div>
          <div className="photo-actions">
            {/* capture="environment" apre direttamente la fotocamera posteriore su smartphone */}
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />
            <button type="button" className="btn btn-primary" onClick={() => cameraRef.current.click()}>
              <IconCamera />Scatta foto
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => fileRef.current.click()}>
              <IconUpload />Carica immagine
            </button>
            {currentPhoto && (
              <button type="button" className="btn btn-ghost" onClick={() => { setPhoto(null); setRemovePhoto(true) }}>
                <IconX />Rimuovi foto
              </button>
            )}
            <p>Fotografa la confezione: l’immagine viene ottimizzata e salvata nel database condiviso.</p>
          </div>
        </div>
      </section>

      <section className="form-section">
        <h2>Dati prodotto</h2>
        <div className="fields">
          <Field label="Nome prodotto" error={errors.name} className="full">
            <input ref={nameRef} className="input" value={v.name} onChange={set('name')} placeholder="es. FBS – Fetal Bovine Serum" required />
          </Field>
          <Field label="Categoria" optional>
            <select className="select" value={v.category_id} onChange={set('category_id')}>
              <option value="">— Nessuna —</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Marca / produttore" optional>
            <input className="input" value={v.brand} onChange={set('brand')} placeholder="es. Gibco" />
          </Field>
          <Field label="Codice catalogo" optional>
            <input className="input" value={v.catalog_code} onChange={set('catalog_code')} placeholder="es. 10270-106" />
          </Field>
          <Field label="Codice interno" hint={editing ? undefined : 'Generato automaticamente al salvataggio.'}>
            <input className="input" value={product?.code || 'Automatico'} disabled />
          </Field>
        </div>
      </section>

      <section className="form-section">
        <h2>Scorte e posizione</h2>
        <div className="fields">
          <Field label={editing ? 'Quantità disponibile' : 'Quantità iniziale'} error={errors.quantity}
            hint={editing ? 'Una modifica qui viene registrata come rettifica nello storico.' : undefined}>
            <NumberStepper value={v.quantity} onChange={(n) => setV((s) => ({ ...s, quantity: n }))} />
          </Field>
          <Field label="Unità di misura">
            <input className="input" list="units" value={v.unit} onChange={set('unit')} />
            <datalist id="units">{UNITS.map((u) => <option key={u} value={u} />)}</datalist>
          </Field>
          <Field label="Soglia minima di sicurezza" error={errors.min_quantity}
            hint="Sotto o uguale a questo valore compare l’avviso di scorte in esaurimento.">
            <NumberStepper value={v.min_quantity} onChange={(n) => setV((s) => ({ ...s, min_quantity: n }))} />
          </Field>
          <Field label="Posizione in laboratorio" optional>
            <input className="input" value={v.location} onChange={set('location')} placeholder="es. Armadio A · Ripiano 2" />
          </Field>
          <Field label="Note" optional className="full">
            <textarea className="input" value={v.notes} onChange={set('notes')} placeholder="Lotto, scadenza, conservazione a −20 °C…" />
          </Field>
        </div>
      </section>

      <div className="form-actions">
        <button type="button" className="btn btn-secondary" onClick={() => onDone(null)} disabled={busy}>Annulla</button>
        {!editing && (
          <button type="button" className="btn btn-secondary" onClick={(e) => submit(e, true)} disabled={busy}>
            Salva e aggiungi altro
          </button>
        )}
        <button className="btn btn-primary" disabled={busy}>
          {busy && <span className="spinner" />}
          {editing ? 'Salva modifiche' : 'Salva prodotto'}
        </button>
      </div>
    </form>
  )
}

function Field({ label, optional, hint, error, className = '', children }) {
  return (
    <div className={`field ${error ? 'error' : ''} ${className}`}>
      <label>{label} {optional && <span className="opt">(facoltativo)</span>}</label>
      {children}
      {error ? <div className="err">{error}</div> : hint && <div className="hint">{hint}</div>}
    </div>
  )
}

function NumberStepper({ value, onChange }) {
  const n = Number(value) || 0
  return (
    <div className="stepper">
      <button type="button" onClick={() => onChange(Math.max(0, n - 1))} aria-label="Diminuisci">−</button>
      <input className="input" type="number" inputMode="numeric" min={0} value={value}
        onChange={(e) => onChange(e.target.value === '' ? '' : parseInt(e.target.value, 10))} />
      <button type="button" onClick={() => onChange(n + 1)} aria-label="Aumenta">+</button>
    </div>
  )
}

function nullsToEmpty(p) {
  const o = {}
  for (const k of Object.keys(EMPTY)) o[k] = p[k] ?? ''
  return o
}
