import { useEffect, useMemo, useState } from 'react'
import { fetchMovements } from '../lib/api'
import { exportMovementsCsv } from '../lib/export'
import { errorMessage, formatDateTime, KIND_LABEL, normalize } from '../lib/format'
import { IconDownload, IconHistory, IconSearch, IconX } from '../components/Icons'

const PAGE = 200
const KIND_TAG = { prelievo: 'red', carico: 'green', rettifica: 'amber', creazione: 'blue' }

export default function Movements({ lastMovement, onOpenProduct }) {
  const [rows, setRows] = useState(null)
  const [more, setMore] = useState(false)
  const [error, setError] = useState(null)
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('')

  useEffect(() => {
    fetchMovements({ limit: PAGE })
      .then((r) => { setRows(r); setMore(r.length === PAGE) })
      .catch((e) => setError(errorMessage(e)))
  }, [])

  // nuovi movimenti in tempo reale (anche da altri dispositivi)
  useEffect(() => {
    if (lastMovement) setRows((r) => (r && !r.some((m) => m.id === lastMovement.id) ? [lastMovement, ...r] : r))
  }, [lastMovement])

  async function loadMore() {
    const last = rows[rows.length - 1]
    const r = await fetchMovements({ limit: PAGE, before: last.created_at })
    setRows((x) => [...x, ...r])
    setMore(r.length === PAGE)
  }

  const list = useMemo(() => {
    if (!rows) return []
    const t = normalize(q.trim())
    return rows.filter((m) => (!kind || m.kind === kind) &&
      (!t || normalize(`${m.product_name} ${m.product_code} ${m.user_name}`).includes(t)))
  }, [rows, q, kind])

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Movimenti</h1>
          <p className="page-sub">Storico di prelievi, carichi e rettifiche, dal più recente.</p>
        </div>
      </div>

      <div className="filters">
        <div className="search">
          <IconSearch />
          <input className="input" type="search" placeholder="Cerca prodotto, codice o utente" value={q} onChange={(e) => setQ(e.target.value)} />
          {q && <button className="clear" onClick={() => setQ('')} aria-label="Cancella"><IconX /></button>}
        </div>
        <select className="select" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Tipo operazione">
          <option value="">Tutte le operazioni</option>
          {Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <button className="btn btn-secondary" onClick={() => exportMovementsCsv(list)} disabled={!list.length}>
          <IconDownload />CSV
        </button>
      </div>

      {error ? (
        <div className="notice error"><span>{error}</span></div>
      ) : !rows ? (
        <div className="skeleton" style={{ height: 320 }} />
      ) : list.length === 0 ? (
        <div className="empty-state"><IconHistory /><h3>Nessun movimento</h3><p>I prelievi e i carichi compariranno qui.</p></div>
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Data e ora</th><th>Prodotto</th><th>Operazione</th>
                <th className="num">Variazione</th><th className="num">Precedente</th><th className="num">Successiva</th><th>Utente</th>
              </tr>
            </thead>
            <tbody>
              {list.map((m) => (
                <tr key={m.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(m.created_at)}</td>
                  <td>
                    <button className="btn-link" onClick={() => onOpenProduct(m.product_id)}>{m.product_name}</button>
                    <div className="code">{m.product_code}</div>
                  </td>
                  <td><span className={`tag ${KIND_TAG[m.kind]}`}>{KIND_LABEL[m.kind]}</span></td>
                  <td className={`num ${m.delta < 0 ? 'delta-neg' : 'delta-pos'}`}>{m.delta > 0 ? '+' : ''}{m.delta}</td>
                  <td className="num">{m.qty_before}</td>
                  <td className="num">{m.qty_after}</td>
                  <td>{m.user_name || <span className="muted">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="mv-list">
            {list.map((m) => (
              <li key={m.id} onClick={() => onOpenProduct(m.product_id)}>
                <span className="mv-name">{m.product_name}</span>
                <span className={`mv-delta ${m.delta < 0 ? 'delta-neg' : 'delta-pos'}`}>{m.delta > 0 ? '+' : ''}{m.delta}</span>
                <span className="mv-meta">
                  {KIND_LABEL[m.kind]} · {m.qty_before} → {m.qty_after} · {formatDateTime(m.created_at)}{m.user_name ? ` · ${m.user_name}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {more && !q && !kind && (
        <div style={{ textAlign: 'center', marginTop: 16 }}>
          <button className="btn btn-secondary" onClick={loadMore}>Carica movimenti precedenti</button>
        </div>
      )}
    </>
  )
}
