import { supabase, PHOTO_BUCKET } from './supabase'

const PRODUCT_FIELDS =
  'id,code,name,category_id,brand,catalog_code,quantity,unit,location,min_quantity,notes,photo_path,archived,created_at,updated_at'

function check({ data, error }) {
  if (error) throw error
  return data
}

export async function fetchProducts() {
  return check(await supabase.from('products').select(PRODUCT_FIELDS).order('name'))
}

export async function fetchCategories() {
  return check(await supabase.from('categories').select('*').order('sort_order').order('name'))
}

export async function fetchMovements({ limit = 200, before, productId } = {}) {
  let q = supabase.from('movements').select('*').order('created_at', { ascending: false }).limit(limit)
  if (before) q = q.lt('created_at', before)
  if (productId) q = q.eq('product_id', productId)
  return check(await q)
}

export async function fetchAllMovements() {
  const all = []
  const page = 1000
  for (let from = 0; ; from += page) {
    const rows = check(
      await supabase.from('movements').select('*').order('created_at', { ascending: false }).range(from, from + page - 1),
    )
    all.push(...rows)
    if (rows.length < page) return all
  }
}

/** Preleva (delta negativo) o aggiunge (delta positivo) in modo atomico sul server. */
export async function adjustQuantity(productId, delta) {
  return check(await supabase.rpc('adjust_quantity', { p_product_id: productId, p_delta: delta }))
}

/** Rettifica la quantità assoluta con controllo di concorrenza. */
export async function setQuantity(productId, newQty, expectedQty) {
  return check(
    await supabase.rpc('set_quantity', { p_product_id: productId, p_new: newQty, p_expected: expectedQty }),
  )
}

export async function createProduct(values) {
  return check(await supabase.from('products').insert(values).select(PRODUCT_FIELDS).single())
}

export async function updateProduct(id, values) {
  return check(await supabase.from('products').update(values).eq('id', id).select(PRODUCT_FIELDS).single())
}

export async function uploadPhoto(blob) {
  const path = `${new Date().getFullYear()}/${crypto.randomUUID()}.jpg`
  check(
    await supabase.storage.from(PHOTO_BUCKET).upload(path, blob, {
      contentType: 'image/jpeg',
      cacheControl: '31536000',
      upsert: false,
    }),
  )
  return path
}

export async function deletePhoto(path) {
  if (path) await supabase.storage.from(PHOTO_BUCKET).remove([path])
}

export function photoUrl(path) {
  if (!path) return null
  return supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl
}

export async function createCategory(name, sort_order) {
  return check(await supabase.from('categories').insert({ name: name.trim(), sort_order }).select().single())
}
export async function renameCategory(id, name) {
  return check(await supabase.from('categories').update({ name: name.trim() }).eq('id', id).select().single())
}
export async function deleteCategory(id) {
  return check(await supabase.from('categories').delete().eq('id', id))
}
