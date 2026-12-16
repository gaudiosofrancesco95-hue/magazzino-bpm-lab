import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import * as api from './api'

/**
 * Stato condiviso di prodotti e categorie, sincronizzato in tempo reale
 * con Supabase Realtime. Le variazioni di quantità sono ottimistiche:
 * l'interfaccia si aggiorna subito e si allinea al valore del server.
 */
export function useStore(session) {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [lastMovement, setLastMovement] = useState(null)
  const pending = useRef(new Map()) // product id -> operazioni in corso

  const upsertLocal = useCallback((row) => {
    setProducts((list) => {
      const i = list.findIndex((p) => p.id === row.id)
      if (i === -1) return [...list, row]
      const copy = list.slice()
      copy[i] = { ...copy[i], ...row }
      return copy
    })
  }, [])

  const load = useCallback(async () => {
    try {
      setError(null)
      const [p, c] = await Promise.all([api.fetchProducts(), api.fetchCategories()])
      setProducts(p)
      setCategories(c)
    } catch (e) {
      setError(e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!session) return
    load()

    const channel = supabase
      .channel('magazzino')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, (msg) => {
        const row = msg.new
        if (!row?.id) return
        // Durante un'operazione locale in corso, il valore definitivo arriva dalla risposta RPC
        if (pending.current.get(row.id)) {
          const { quantity, ...rest } = row
          upsertLocal(rest)
        } else upsertLocal(row)
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, () => {
        api.fetchCategories().then(setCategories).catch(() => {})
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'movements' }, (msg) => {
        setLastMovement(msg.new)
      })
      .subscribe((status) => {
        // Alla riconnessione, riallinea tutto (es. dopo standby dello smartphone)
        if (status === 'SUBSCRIBED') load()
      })

    const onVisible = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', load)
    return () => {
      supabase.removeChannel(channel)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', load)
    }
  }, [session, load, upsertLocal])

  /** Variazione ottimistica e atomica. Restituisce il prodotto aggiornato dal server. */
  const adjust = useCallback(async (product, delta) => {
    const id = product.id
    pending.current.set(id, (pending.current.get(id) || 0) + 1)
    setProducts((list) => list.map((p) => (p.id === id ? { ...p, quantity: p.quantity + delta } : p)))
    try {
      const row = await api.adjustQuantity(id, delta)
      const left = pending.current.get(id) - 1
      pending.current.set(id, left)
      if (left === 0) upsertLocal(row)
      return row
    } catch (e) {
      const left = pending.current.get(id) - 1
      pending.current.set(id, left)
      // annulla la variazione locale e riallinea con il server
      setProducts((list) => list.map((p) => (p.id === id ? { ...p, quantity: p.quantity - delta } : p)))
      api.fetchProducts().then(setProducts).catch(() => {})
      throw e
    }
  }, [upsertLocal])

  const setQty = useCallback(async (product, newQty) => {
    const row = await api.setQuantity(product.id, newQty, product.quantity)
    upsertLocal(row)
    return row
  }, [upsertLocal])

  const save = useCallback(async (id, values) => {
    const row = id ? await api.updateProduct(id, values) : await api.createProduct(values)
    upsertLocal(row)
    return row
  }, [upsertLocal])

  return {
    products, categories, loading, error, lastMovement,
    reload: load, adjust, setQty, save, setCategories,
  }
}
