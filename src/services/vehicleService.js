import api from './api.js'

export async function getVehicles({ page = 1, limit = 5, q } = {}) {
  const { data } = await api.get('/vehicles/availability', { params: { page, limit, q } })
  return data
}

function toVehicleFormData(payload, imageFile) {
  const formData = new FormData()
  Object.entries(payload).forEach(([key, value]) => {
    if (value !== undefined && value !== null) formData.append(key, String(value))
  })
  if (imageFile) formData.append('image', imageFile)
  return formData
}

export async function createVehicle(payload, imageFile) {
  const { data } = await api.post('/vehicles', toVehicleFormData(payload, imageFile), {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

export async function updateVehicle(id, payload, imageFile) {
  const { data } = await api.patch(`/vehicles/${id}`, toVehicleFormData(payload, imageFile), {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

export async function deleteVehicle(id) {
  await api.delete(`/vehicles/${id}`)
  return true
}

export function getVehicleImageUrl(imagePath) {
  if (!imagePath) return ''
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:4000/api'
  return new URL(imagePath, apiUrl).href
}

export async function getDashboardStats() {
  const { data } = await api.get('/dashboard')
  return data
}
