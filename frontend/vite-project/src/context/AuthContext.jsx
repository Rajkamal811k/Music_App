import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { authAPI, usersAPI } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [userProfile, setUserProfile] = useState(null)
  const [token, setToken] = useState(() => localStorage.getItem('access_token'))
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('access_token')))

  const fetchAccount = useCallback(async () => {
    setLoading(true)
    try {
      const [meRes, profileRes] = await Promise.all([
        authAPI.getMe(),
        usersAPI.getProfile().catch(() => null),
      ])
      setUser(meRes.data)
      setUserProfile(profileRes?.data ?? null)
    } catch {
      localStorage.removeItem('access_token')
      setToken(null)
      setUser(null)
      setUserProfile(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (token) {
      fetchAccount()
    } else {
      setUser(null)
      setUserProfile(null)
      setLoading(false)
    }
  }, [token, fetchAccount])

  useEffect(() => {
    function handleUnauthorized() {
      setToken(null)
      setUser(null)
      setUserProfile(null)
    }
    window.addEventListener('auth:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized)
  }, [])

  async function login(credentials) {
    const res = await authAPI.login(credentials)
    const { access_token } = res.data
    localStorage.setItem('access_token', access_token)
    setToken(access_token)
    return res.data
  }

  async function register(data) {
    const res = await authAPI.register(data)
    return res.data
  }

  function logout() {
    localStorage.removeItem('access_token')
    setToken(null)
    setUser(null)
    setUserProfile(null)
  }

  const refreshProfile = useCallback(async () => {
    if (!token) return null
    const res = await usersAPI.getProfile()
    setUserProfile(res.data)
    return res.data
  }, [token])

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        token,
        loading,
        login,
        register,
        logout,
        refreshProfile,
        setUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
