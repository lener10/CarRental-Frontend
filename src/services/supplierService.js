import api from './api.js'

export async function getSuppliers({ page = 1, limit = 5, q = '' } = {}) {
  const { data } = await api.get('/suppliers', { params: { page, limit, q: q || undefined } })
  return Array.isArray(data) ? { items: data, total: data.length, page, limit, pages: 1 } : data
}

export async function getAllSuppliers() {
  const first = await getSuppliers({ page: 1, limit: 100 })
  const items = [...(first.items || [])]
  for (let page = 2; page <= (first.pages || 1); page += 1) {
    const result = await getSuppliers({ page, limit: 100 })
    items.push(...(result.items || []))
  }
  return items
}

export async function createSupplier(payload) {
  const { data } = await api.post('/suppliers', payload)
  return data
}

export async function updateSupplier(id, payload) {
  const { data } = await api.patch(`/suppliers/${id}`, payload)
  return data
}

export async function deleteSupplier(id) {
  await api.delete(`/suppliers/${id}`)
  return true
}

