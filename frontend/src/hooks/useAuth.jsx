import { createContext, useContext, useEffect, useState } from 'react'
import { useApi } from './useApi'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const api = useApi()
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem('defibridge_user')
    return raw ? JSON.parse(raw) : null
  })
  const [loading, setLoading] = useState(false)

  const logout = () => {
    localStorage.removeItem('defibridge_token')
    localStorage.removeItem('defibridge_user')
    setUser(null)
  }

  useEffect(() => {
    const token = localStorage.getItem('defibridge_token')
    if (!token) return
    api.me().then(currentUser => {
      localStorage.setItem('defibridge_user', JSON.stringify(currentUser))
      setUser(currentUser)
    }).catch(() => logout())
  }, [])

  const persist = (data) => {
    localStorage.setItem('defibridge_token', data.access_token)
    localStorage.setItem('defibridge_user', JSON.stringify(data.user))
    setUser(data.user)
  }

  const login = async (email, password) => {
    setLoading(true)
    try {
      const data = await api.login({ email, password })
      persist(data)
      return data.user
    } finally {
      setLoading(false)
    }
  }

  const requestOtp = async (email, password) => {
    return api.requestOtp({ email, password, purpose: 'login' })
  }

  const verifyOtp = async (email, otp) => {
    setLoading(true)
    try {
      const data = await api.verifyOtp({ email, otp, purpose: 'login' })
      persist(data)
      return data.user
    } finally {
      setLoading(false)
    }
  }

  const register = async (payload) => {
    setLoading(true)
    try {
      const data = await api.register(payload)
      persist(data)
      return data.user
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, requestOtp, verifyOtp, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
