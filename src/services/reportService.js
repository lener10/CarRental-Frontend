import api from './api.js'

export async function getReports({ from, to }) {
  const { data } = await api.get('/reports', { params: { from, to } })
  return data
}

