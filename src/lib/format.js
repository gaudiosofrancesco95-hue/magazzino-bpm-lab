export const UNITS = ['scatole', 'confezioni', 'flaconi', 'kit', 'pezzi', 'buste', 'rack', 'litri', 'ml', 'g']

// Singolare/plurale per le unità più comuni
const SINGULAR = {
  scatole: 'scatola', confezioni: 'confezione', flaconi: 'flacone', kit: 'kit',
  pezzi: 'pezzo', buste: 'busta', rack: 'rack',
}
export function unitLabel(unit, qty) {
  const u = (unit || 'scatole').toLowerCase()
  return qty === 1 && SINGULAR[u] ? SINGULAR[u] : u
}

export const isLow = (p) => p.quantity <= p.min_quantity

const dtf = new Intl.DateTimeFormat('it-IT', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
})
export const formatDateTime = (iso) => dtf.format(new Date(iso))

export const KIND_LABEL = {
  prelievo: 'Prelievo',
  carico: 'Carico',
  rettifica: 'Rettifica',
  creazione: 'Nuovo prodotto',
}

export function normalize(s) {
  return (s || '').toString().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

export function errorMessage(err) {
  if (!err) return 'Errore sconosciuto'
  const msg = err.message || String(err)
  if (/Failed to fetch|NetworkError|network/i.test(msg)) return 'Connessione assente. Controlla la rete e riprova.'
  if (/JWT|session|token/i.test(msg)) return 'Sessione scaduta. Effettua di nuovo l’accesso.'
  if (/duplicate key/i.test(msg)) return 'Esiste già un elemento con questo nome.'
  return msg
}
