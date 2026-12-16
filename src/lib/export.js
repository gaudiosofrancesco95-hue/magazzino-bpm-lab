import { fetchAllMovements } from './api'
import { formatDateTime, KIND_LABEL } from './format'

const stamp = () => new Date().toISOString().slice(0, 10)

function productRows(products, categories) {
  const cat = Object.fromEntries(categories.map((c) => [c.id, c.name]))
  return products.map((p) => ({
    'Codice interno': p.code,
    Nome: p.name,
    Categoria: cat[p.category_id] || '',
    'Marca / produttore': p.brand || '',
    'Codice catalogo': p.catalog_code || '',
    Quantità: p.quantity,
    'Unità di misura': p.unit,
    'Soglia minima': p.min_quantity,
    Stato: p.archived ? 'Archiviato' : p.quantity <= p.min_quantity ? 'Scorta bassa' : 'Disponibile',
    Posizione: p.location || '',
    Note: p.notes || '',
    'Ultimo aggiornamento': formatDateTime(p.updated_at),
  }))
}

function movementRows(movements) {
  return movements.map((m) => ({
    'Data e ora': formatDateTime(m.created_at),
    'Codice prodotto': m.product_code,
    Prodotto: m.product_name,
    Operazione: KIND_LABEL[m.kind] || m.kind,
    Variazione: m.delta,
    'Quantità precedente': m.qty_before,
    'Quantità successiva': m.qty_after,
    Utente: m.user_name || '',
  }))
}

function download(blob, filename) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

// CSV con separatore ";" e BOM UTF-8: si apre correttamente in Excel italiano.
function toCsv(rows) {
  if (!rows.length) return ''
  const headers = Object.keys(rows[0])
  const esc = (v) => {
    const s = v == null ? '' : String(v)
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return [headers.join(';'), ...rows.map((r) => headers.map((h) => esc(r[h])).join(';'))].join('\r\n')
}

export function exportInventoryCsv(products, categories) {
  const csv = toCsv(productRows(products, categories))
  download(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }), `inventario-bpm-${stamp()}.csv`)
}

export async function exportMovementsCsv(movements) {
  const csv = toCsv(movementRows(movements))
  download(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }), `movimenti-bpm-${stamp()}.csv`)
}

function toSheet(rows, name) {
  const headers = rows.length ? Object.keys(rows[0]) : []
  const data = [
    headers.map((h) => ({ value: h, fontWeight: 'bold', backgroundColor: '#DCE6F2' })),
    ...rows.map((r) => headers.map((h) => ({ value: r[h] === '' ? null : r[h] }))),
  ]
  return {
    data,
    sheet: name,
    columns: headers.map((h) => ({ width: Math.min(40, Math.max(12, h.length + 4)) })),
    stickyRowsCount: 1,
  }
}

/** Excel con due fogli: Inventario e Movimenti. Libreria caricata solo al bisogno. */
export async function exportExcel(products, categories) {
  const [{ default: writeXlsxFile }, movements] = await Promise.all([
    import('write-excel-file/browser'),
    fetchAllMovements(),
  ])
  await writeXlsxFile([
    toSheet(productRows(products, categories), 'Inventario'),
    toSheet(movementRows(movements), 'Movimenti'),
  ]).toFile(`magazzino-bpm-${stamp()}.xlsx`)
}

/** Backup completo in JSON (prodotti, categorie, movimenti). */
export async function exportBackup(products, categories) {
  const movements = await fetchAllMovements()
  const payload = { app: 'MAGAZZINO BPM lab', exported_at: new Date().toISOString(), categories, products, movements }
  download(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), `backup-magazzino-bpm-${stamp()}.json`)
}
