import api from './api.js'

export async function getReservations({ page = 1, limit = 5, q } = {}) {
  const { data } = await api.get('/reservations', { params: { page, limit, q } })
  return data
}

export async function createReservation(payload) {
  const { data } = await api.post('/reservations', payload)
  return data
}

export async function updateReservationStatus(id, status) {
  const { data } = await api.patch(`/reservations/${id}/status`, { status })
  return data
}

export async function updateReservation(id, payload) {
  const { data } = await api.patch(`/reservations/${id}`, payload)
  return data
}

export async function deleteReservation(id) {
  const { data } = await api.delete(`/reservations/${id}`)
  return data
}
