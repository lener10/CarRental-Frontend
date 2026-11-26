import api from './api.js'

export async function getPayments({ page = 1, limit = 5, q } = {}) {
  const { data } = await api.get('/payments', { params: { page, limit, q } })
  return data
}

export async function getRentalBalance(rentalId) {
  const { data } = await api.get(`/payments/balance/${rentalId}`)
  return data
}

export async function createPayment(payload) {
  const { data } = await api.post('/payments', payload)
  return data
}

export async function refundRental(rentalId, payload) {
  const { data } = await api.post(`/payments/rental/${rentalId}/refund`, payload)
  return data
}
