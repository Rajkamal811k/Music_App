import axios from 'axios'

const API_BASE_URL = '/api/v1'

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Attach auth token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Handle 401 responses globally without breaking login/register error feedback
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const reqUrl = error.config?.url || ''
    const isAuthAttempt = reqUrl.includes('/auth/login') || reqUrl.includes('/auth/register')

    if (status === 401 && !isAuthAttempt) {
      const hadToken = Boolean(localStorage.getItem('access_token'))
      localStorage.removeItem('access_token')
      window.dispatchEvent(new Event('auth:unauthorized'))
      if (hadToken && window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

// ── Authentication ───────────────────────────────────────────────

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  getMe: () => api.get('/auth/me'),
}

// ── Users ────────────────────────────────────────────────────────

export const usersAPI = {
  getProfile: () => api.get('/users/profile'),
  updateProfile: (data) => api.patch('/users/profile', data),
}

// ── Creators ─────────────────────────────────────────────────────

export const creatorsAPI = {
  getProfile: () => api.get('/creators/profile'),
  createProfile: (data) => api.post('/creators/profile', data),
  updateProfile: (data) => api.patch('/creators/profile', data),
}

// ── Albums ───────────────────────────────────────────────────────

export const albumsAPI = {
  getAll: ({ skip = 0, limit = 10 } = {}) =>
    api.get('/albums', { params: { skip, limit } }),
  getMyAlbums: () => api.get('/albums/my-albums'),
  getById: (albumId) => api.get(`/albums/${albumId}`),
  create: (data) => api.post('/albums', data),
  update: (albumId, data) => api.patch(`/albums/${albumId}`, data),
  delete: (albumId) => api.delete(`/albums/${albumId}`),
}

// ── Songs ────────────────────────────────────────────────────────

export const songsAPI = {
  getAll: ({ skip = 0, limit = 10 } = {}) =>
    api.get('/songs', { params: { skip, limit } }),
  getMySongs: ({ skip = 0, limit = 10 } = {}) =>
    api.get('/songs/my-songs', { params: { skip, limit } }),
  getById: (songId) => api.get(`/songs/${songId}`),
  create: (data) => api.post('/songs', data),
  update: (songId, data) => api.patch(`/songs/${songId}`, data),
  delete: (songId) => api.delete(`/songs/${songId}`),
  uploadAudio: (songId, file, onUploadProgress) => {
    const formData = new FormData()
    formData.append('file', file)
    return api.post(`/songs/${songId}/audio`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
    })
  },
  getPlaybackUrl: (songId) => api.get(`/songs/${songId}/playback-url`),
}

export default api
