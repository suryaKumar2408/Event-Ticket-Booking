import { http, HttpResponse } from 'msw'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from '../auth/AuthContext'
import { LoginPage } from './LoginPage'
import { RegisterPage } from './RegisterPage'
import { server } from '../test/server'

function renderAuthPage(page: React.ReactNode) {
  return render(
    <MemoryRouter>
      <AuthProvider>{page}</AuthProvider>
    </MemoryRouter>,
  )
}

describe('RegisterPage', () => {
  it('shows validation errors and does not submit invalid registration details', async () => {
    const user = userEvent.setup()
    renderAuthPage(<RegisterPage />)

    await user.type(screen.getByLabelText('Full name'), 'Ada Lovelace')
    await user.type(screen.getByLabelText('Email'), 'not-an-email')
    await user.type(screen.getByLabelText('Password'), 'short')
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
    expect(screen.getByText('Password must be at least 8 characters.')).toBeInTheDocument()
  })

  it('renders the registration error returned by the server', async () => {
    server.use(
      http.post('*/api/auth/register', () =>
        HttpResponse.json(
          {
            error: {
              code: 'EMAIL_ALREADY_REGISTERED',
              message: 'An account with this email already exists',
              details: null,
            },
          },
          { status: 409 },
        ),
      ),
    )
    renderAuthPage(<RegisterPage />)

    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Ada Lovelace' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ada@example.test' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'An account with this email already exists',
    )
  })
})

describe('LoginPage', () => {
  it('uses the functional auth showcase copy without decorative placeholders', () => {
    renderAuthPage(<LoginPage />)

    expect(screen.getByRole('heading', { name: 'Event ticketing made simple.' })).toBeInTheDocument()
    expect(screen.getByText('Find the event that will be yours.')).toBeInTheDocument()
    expect(screen.queryByText(/THE NIGHT IS YOURS|LIVE ACCESS|BLUE ROOM THEATRE|CURATED DROP/i)).not.toBeInTheDocument()
  })

  it('shows validation errors for an invalid email and missing password', async () => {
    const user = userEvent.setup()
    renderAuthPage(<LoginPage />)

    await user.type(screen.getByLabelText('Email'), 'not-an-email')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
    expect(screen.getByText('Password is required.')).toBeInTheDocument()
  })

  it('renders the login error returned by the server', async () => {
    server.use(
      http.post('*/api/auth/login', () =>
        HttpResponse.json(
          {
            error: {
              code: 'INVALID_CREDENTIALS',
              message: 'Invalid email or password',
              details: null,
            },
          },
          { status: 401 },
        ),
      ),
    )
    renderAuthPage(<LoginPage />)

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ada@example.test' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password')
  })
})