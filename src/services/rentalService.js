import api from './api.js'

export async function getRentals({ page = 1, limit = 5, q } = {}) {
  const { data } = await api.get('/rentals', { params: { page, limit, q } })
  return data
}

export async function createRental(payload) {
  const { data } = await api.post('/rentals', payload)
  return data
}

export async function completeRental(id, actualReturnAt) {
  const { data } = await api.patch(`/rentals/${id}/return`, { actualReturnAt })
  return data
}

export async function cancelRental(id) {
  const { data } = await api.patch(`/rentals/${id}/cancel`)
  return data
}
