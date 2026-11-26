import api from './api.js'

export async function getUsers(params = {}) {
  const { data } = await api.get('/users', { params })
  return data
}

export async function createUser(payload) {
  const { data } = await api.post('/users', payload)
  return data
}

export async function updateUser(id, payload) {
  const { data } = await api.patch(`/users/${id}`, payload)
  return data
}

export async function deleteUser(id) {
  const { data } = await api.delete(`/users/${id}`)
  return data
}

export async function resetUserPassword(id) {
  const { data } = await api.post(`/users/${id}/reset-password`)
  return data
}


