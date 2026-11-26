import api, { TOKEN_KEY } from './api.js'

export async function login(credentials = {}) {
  const { data } = await api.post('/auth/login', credentials)
  if (!data?.access_token) throw new Error('Jeton d’accès manquant')
  localStorage.setItem(TOKEN_KEY, data.access_token)
  return data
}

export async function getSetupStatus() {
  const { data } = await api.get('/auth/setup-status')
  if (typeof data?.setupRequired !== 'boolean')
    throw new Error('Réponse de configuration invalide')
  return data
}

export async function registerInitialAdmin(details) {
  const { data } = await api.post('/auth/register-admin', details)
  return data
}

export async function getProfile(token) {
  const activeToken = token || localStorage.getItem(TOKEN_KEY)
  if (!activeToken) throw new Error('No token available')
  const { data } = await api.get('/auth/me', {
    headers: { Authorization: `Bearer ${activeToken}` },
  })
  return data
}

export async function uploadProfilePhoto(imageFile) {
  const formData = new FormData()
  formData.append('image', imageFile)
  const { data } = await api.patch('/auth/profile/photo', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

export async function updateOwnProfile(profile) {
  const { data } = await api.patch('/auth/profile', profile)
  return data
}

export function getProfileImageUrl(imagePath) {
  if (!imagePath) return ''
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:4000/api'
  return new URL(imagePath, apiUrl).href
}

export function logout() {
  localStorage.removeItem(TOKEN_KEY)
}

export async function requestPasswordReset(email) {
  const { data } = await api.post('/auth/forgot-password', { email })
  return data
}

export async function resetForgottenPassword(token, password) {
  const { data } = await api.post('/auth/reset-password', { token, password })
  return data
}

export async function changeOwnPassword(currentPassword, newPassword) {
  const { data } = await api.patch('/auth/password', { currentPassword, newPassword })
  return data
}
