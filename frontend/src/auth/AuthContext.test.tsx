import { http, HttpResponse } from 'msw'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AuthProvider, useAuth } from './AuthContext'
import { server } from '../test/server'

function AuthProbe() {
  const { user, login, logout } = useAuth()

  return (
    <section>
      <p>{user ? `Signed in as ${user.name}` : 'Signed out'}</p>
      <button onClick={() => void login({ email: 'ada@example.test', password: 'password123' })}>
        Sign in
      </button>
      <button onClick={logout}>Sign out</button>
    </section>
  )
}

describe('AuthProvider', () => {
  it('stores the authenticated user and clears the session on logout', async () => {
    server.use(
      http.post('*/api/auth/login', () =>
        HttpResponse.json({
          token: 'signed.jwt.token',
          user: { id: 'user-1', name: 'Ada Lovelace', role: 'USER' },
        }),
      ),
    )
    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    await screen.findByText('Signed in as Ada Lovelace')
    expect(localStorage.getItem('event-ticketing-token')).toBe('signed.jwt.token')

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    await waitFor(() => expect(screen.getByText('Signed out')).toBeInTheDocument())
    expect(localStorage.getItem('event-ticketing-token')).toBeNull()
  })
})