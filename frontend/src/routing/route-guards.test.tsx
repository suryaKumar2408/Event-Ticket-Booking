import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuth } from '../auth/AuthContext'
import { AdminRoute, ProtectedRoute } from './route-guards'

vi.mock('../auth/AuthContext', () => ({ useAuth: vi.fn() }))

const mockedUseAuth = vi.mocked(useAuth)

function setUser(role: 'USER' | 'ADMIN' | null) {
  mockedUseAuth.mockReturnValue({
    user: role ? { id: 'user-1', name: 'Ada Lovelace', role } : null,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  })
}

function renderRoutes(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route
          path="/account"
          element={
            <ProtectedRoute>
              <p>Account details</p>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <p>Admin controls</p>
            </AdminRoute>
          }
        />
        <Route path="/login" element={<p>Login page</p>} />
        <Route path="/" element={<p>Home page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('route guards', () => {
  beforeEach(() => setUser(null))

  it('redirects an unauthenticated visitor from a protected route to login', () => {
    renderRoutes('/account')

    expect(screen.getByText('Login page')).toBeInTheDocument()
    expect(screen.queryByText('Account details')).not.toBeInTheDocument()
  })

  it('denies a regular user access to an admin-only route', () => {
    setUser('USER')
    renderRoutes('/admin')

    expect(screen.getByText('Home page')).toBeInTheDocument()
    expect(screen.queryByText('Admin controls')).not.toBeInTheDocument()
  })

  it('allows an admin to access an admin-only route', () => {
    setUser('ADMIN')
    renderRoutes('/admin')

    expect(screen.getByText('Admin controls')).toBeInTheDocument()
  })
})