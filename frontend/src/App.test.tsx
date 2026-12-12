import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'

describe('account navigation', () => {
  beforeEach(() => {
    localStorage.setItem('event-ticketing-token', 'test-token')
    localStorage.setItem('event-ticketing-user', JSON.stringify({
      id: 'user-1',
      name: 'Ada Lovelace',
      role: 'USER',
    }))
    window.history.replaceState({}, '', '/account')
  })

  it('shows the shared navigation and account summary with quick links', () => {
    render(<App />)

    const navigation = screen.getByRole('navigation', { name: 'Main navigation' })
    expect(within(navigation).getByRole('link', { name: 'Events' })).toBeInTheDocument()
    expect(within(navigation).getByRole('link', { name: 'My Bookings' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Your account' })).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Profile summary' })).getByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse events' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'View my bookings' })).toHaveAttribute('href', '/bookings')
  })

  it('signs out from the shared navigation and returns to sign in', () => {
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))

    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(localStorage.getItem('event-ticketing-token')).toBeNull()
  })
})

describe('shared visual controls', () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.replaceState({}, '', '/login')
  })

  it('starts Flashlight active on auth pages and allows it to be toggled', () => {
    render(<App />)

    const flashlight = screen.getByRole('button', { name: 'Flashlight' })
    expect(flashlight).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(flashlight)
    expect(flashlight).toHaveAttribute('aria-pressed', 'false')
  })

  it('shows a 16-shard transition when moving between auth routes', async () => {
    render(<App />)

    fireEvent.click(screen.getByRole('link', { name: 'Create an account' }))

    expect(await screen.findByRole('heading', { name: 'Create your account' })).toBeInTheDocument()
    expect(await screen.findByTestId('glass-shatter-overlay')).toHaveAttribute('data-shard-count', '16')
  })
})