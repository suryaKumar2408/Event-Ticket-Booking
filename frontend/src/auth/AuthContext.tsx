import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { apiClient } from '../lib/api-client'

export type AuthUser = {
  id: string
  name: string
  role: 'USER' | 'ADMIN'
}

type Credentials = { email: string; password: string }
type Registration = Credentials & { name: string }
type AuthResponse = { token: string; user: AuthUser }

type AuthContextValue = {
  user: AuthUser | null
  login: (credentials: Credentials) => Promise<void>
  register: (details: Registration) => Promise<void>
  logout: () => void
}

const tokenStorageKey = 'event-ticketing-token'
const userStorageKey = 'event-ticketing-user'
const AuthContext = createContext<AuthContextValue | null>(null)

function readStoredUser(): AuthUser | null {
  if (!localStorage.getItem(tokenStorageKey)) return null
  try {
    const value: unknown = JSON.parse(localStorage.getItem(userStorageKey) ?? 'null')
    if (
      typeof value === 'object' &&
      value !== null &&
      'id' in value &&
      'name' in value &&
      'role' in value &&
      (value.role === 'USER' || value.role === 'ADMIN')
    ) {
      return value as AuthUser
    }
  } catch {
    return null
  }
  return null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(readStoredUser)

  const logout = () => {
    localStorage.removeItem(tokenStorageKey)
    localStorage.removeItem(userStorageKey)
    setUser(null)
  }

  const saveSession = ({ token, user: authenticatedUser }: AuthResponse) => {
    localStorage.setItem(tokenStorageKey, token)
    localStorage.setItem(userStorageKey, JSON.stringify(authenticatedUser))
    setUser(authenticatedUser)
  }

  const login = async (credentials: Credentials) => {
    saveSession(await apiClient.post<AuthResponse>('/auth/login', credentials))
  }

  const register = async (details: Registration) => {
    saveSession(await apiClient.post<AuthResponse>('/auth/register', details))
  }

  useEffect(() => {
    window.addEventListener('auth:unauthorized', logout)
    return () => window.removeEventListener('auth:unauthorized', logout)
  }, [])

  return (
    <AuthContext.Provider value={{ user, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within an AuthProvider')
  return context
}

export function useOptionalAuth() {
  return useContext(AuthContext)
}