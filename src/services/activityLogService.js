import api from './api.js'

export async function getActivityLogs({ page = 1, limit = 20, q } = {}) {
  const { data } = await api.get('/activity-logs', { params: { page, limit, q } })
  return data
}
