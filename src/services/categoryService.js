import api from './api.js'

export async function getCategories() {
  const { data } = await api.get('/categories', { params: { limit: 100 } })
  return data.items || data
}

export async function createCategory(payload) {
  const { data } = await api.post('/categories', payload)
  return data
}

export async function updateCategory(id, payload) {
  const { data } = await api.patch(`/categories/${id}`, payload)
  return data
}

export async function deleteCategory(id) {
  await api.delete(`/categories/${id}`)
  return true
}
