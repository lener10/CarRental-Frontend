import api from './api.js'

export async function getExpenses({ page = 1, limit = 5, q = '' } = {}) {
  const { data } = await api.get('/expenses', { params: { page, limit, q: q || undefined } })
  return Array.isArray(data) ? { items: data, total: data.length, page, limit, pages: 1 } : data
}

export async function createExpense(payload) {
  const { data } = await api.post('/expenses', payload)
  return data
}

export async function updateExpense(id, payload) {
  const { data } = await api.patch(`/expenses/${id}`, payload)
  return data
}

export async function deleteExpense(id) {
  await api.delete(`/expenses/${id}`)
  return true
}

