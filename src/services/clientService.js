import api from './api.js'

export async function getClients({ page = 1, limit = 5, q } = {}) {
  const { data } = await api.get('/clients', { params: { page, limit, q } })
  return data
}

export async function getClientRentalHistory(id, { page = 1, limit = 5 } = {}) {
  const { data } = await api.get(`/clients/${id}/rentals`, { params: { page, limit } })
  return data
}

export async function createClient(payload) {
  const { data } = await api.post('/clients', payload)
  return data
}
export async function updateClient(id, payload) {
  const { data } = await api.patch(`/clients/${id}`, payload)
  return data
}
export async function deleteClient(id) {
  const { data } = await api.delete(`/clients/${id}`)
  return data
}

