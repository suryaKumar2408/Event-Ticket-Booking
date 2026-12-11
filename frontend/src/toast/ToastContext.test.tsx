import { http, HttpResponse } from 'msw'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../auth/AuthContext'
import { DashboardPage } from '../pages/DashboardPage'
import { MyBookingsPage } from '../pages/MyBookingsPage'
import { AdminPage } from '../pages/AdminPage'
import { server } from '../test/server'
import { ToastProvider, useToast } from './ToastContext'

const eventFixture = {
  id: 'event-1',
  eventCode: 'NIGHT-001',
  name: 'The Late Set',
  venue: 'Foundry Hall',
  category: 'CONCERT',
  startsAt: '2030-06-15T20:00:00.000Z',
  ticketPrice: '24.00',
  seatsAvailable: 32,
}

function setUser(role: 'USER' | 'ADMIN') {
  localStorage.setItem('event-ticketing-token', 'test.jwt.token')
  localStorage.setItem('event-ticketing-user', JSON.stringify({ id: 'user-1', name: 'Avery', role }))
}

function renderWithProviders(children: React.ReactNode, role: 'USER' | 'ADMIN') {
  setUser(role)
  return render(
    <ToastProvider>
      <MemoryRouter>
        <AuthProvider>{children}</AuthProvider>
      </MemoryRouter>
    </ToastProvider>,
  )
}

function ToastTrigger() {
  const { notify } = useToast()
  return <button type="button" onClick={() => notify('A test ticket was added')}>Show toast</button>
}

afterEach(() => {
  vi.useRealTimers()
})

describe('ToastProvider', () => {
  it('announces toast messages in a polite status live region', async () => {
    const user = userEvent.setup()
    render(<ToastProvider><ToastTrigger /></ToastProvider>)

    await user.click(screen.getByRole('button', { name: 'Show toast' }))

    const notifications = screen.getByRole('status', { name: 'Notifications' })
    expect(notifications).toHaveAttribute('aria-live', 'polite')
    expect(within(notifications).getByText('A test ticket was added')).toBeInTheDocument()
    expect(within(notifications).getByRole('button', { name: 'Dismiss notification' })).toBeInTheDocument()
  })

  it('lets the user dismiss a toast manually', async () => {
    const user = userEvent.setup()
    render(<ToastProvider><ToastTrigger /></ToastProvider>)

    await user.click(screen.getByRole('button', { name: 'Show toast' }))
    const notifications = screen.getByRole('status', { name: 'Notifications' })
    await user.click(within(notifications).getByRole('button', { name: 'Dismiss notification' }))

    expect(within(notifications).queryByText('A test ticket was added')).not.toBeInTheDocument()
  })

  it('automatically dismisses a toast after its duration', async () => {
    vi.useFakeTimers()
    render(<ToastProvider duration={1500}><ToastTrigger /></ToastProvider>)
    fireEvent.click(screen.getByRole('button', { name: 'Show toast' }))

    const notifications = screen.getByRole('status', { name: 'Notifications' })
    expect(within(notifications).getByText('A test ticket was added')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(1500))
    await waitFor(() => expect(within(notifications).queryByText('A test ticket was added')).not.toBeInTheDocument())
  })
})

describe('action toast messages', () => {
  it('announces a successful event booking', async () => {
    const user = userEvent.setup()
    server.use(
      http.get('*/api/events/search', () => HttpResponse.json([eventFixture])),
      http.post('*/api/events/event-1/book', () => HttpResponse.json({ id: 'booking-1' }, { status: 201 })),
    )
    renderWithProviders(<DashboardPage />, 'USER')

    const card = await screen.findByRole('article', { name: /the late set/i })
    await user.click(within(card).getByRole('button', { name: /book/i }))

    expect(await screen.findByText('Booking confirmed')).toBeInTheDocument()
  })

  it('announces a successful booking cancellation', async () => {
    const user = userEvent.setup()
    let cancelled = false
    const booking = {
      id: 'booking-1', tickets: 2, totalPrice: '48.00', status: cancelled ? 'CANCELLED' : 'CONFIRMED',
      bookedAt: '2026-12-01T10:00:00.000Z',
      event: { id: 'event-1', name: 'Winter Strings', venue: 'Foundry Hall', startsAt: '2030-06-15T20:00:00.000Z' },
    }
    server.use(
      http.get('*/api/bookings/me', () => HttpResponse.json([{ ...booking, status: cancelled ? 'CANCELLED' : 'CONFIRMED' }])),
      http.post('*/api/bookings/booking-1/cancel', () => {
        cancelled = true
        return HttpResponse.json({ id: 'booking-1', status: 'CANCELLED' })
      }),
    )
    renderWithProviders(<MyBookingsPage />, 'USER')

    const card = await screen.findByRole('article', { name: /winter strings/i })
    await user.click(within(card).getByRole('button', { name: 'Cancel booking' }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Confirm cancellation' }))

    expect(await screen.findByText('Booking cancelled')).toBeInTheDocument()
  })

  it('announces successful admin event creation', async () => {
    const user = userEvent.setup()
    server.use(
      http.get('*/api/events', () => HttpResponse.json([])),
      http.post('*/api/events', () => HttpResponse.json(eventFixture, { status: 201 })),
    )
    renderWithProviders(<AdminPage />, 'ADMIN')

    await screen.findByText('No events to manage.')
    await user.click(screen.getByRole('button', { name: 'Add event' }))
    await user.type(screen.getByLabelText('Event code'), 'NIGHT-001')
    await user.type(screen.getByLabelText('Event name'), 'The Late Set')
    await user.type(screen.getByLabelText('Venue'), 'Foundry Hall')
    await user.selectOptions(screen.getByLabelText('Category'), 'CONCERT')
    await user.type(screen.getByLabelText('Start date and time'), '2030-06-15T20:00')
    await user.type(screen.getByLabelText('Ticket price'), '24.00')
    await user.type(screen.getByLabelText('Available seats'), '32')
    await user.click(screen.getByRole('button', { name: 'Save event' }))

    expect(await screen.findByText('Event created')).toBeInTheDocument()
  })

  it('announces successful admin event updates', async () => {
    const user = userEvent.setup()
    server.use(
      http.get('*/api/events', () => HttpResponse.json([eventFixture])),
      http.put('*/api/events/event-1', () => HttpResponse.json({ ...eventFixture, name: 'The Early Set' })),
    )
    renderWithProviders(<AdminPage />, 'ADMIN')

    const row = await screen.findByRole('article', { name: /the late set/i })
    await user.click(within(row).getByRole('button', { name: 'Edit event' }))
    await user.clear(screen.getByLabelText('Event name'))
    await user.type(screen.getByLabelText('Event name'), 'The Early Set')
    await user.click(screen.getByRole('button', { name: 'Save event' }))

    expect(await screen.findByText('Event updated')).toBeInTheDocument()
  })

  it('announces event deletion after the confirmation step', async () => {
    const user = userEvent.setup()
    server.use(
      http.get('*/api/events', () => HttpResponse.json([eventFixture])),
      http.delete('*/api/events/event-1', () => new HttpResponse(null, { status: 204 })),
    )
    renderWithProviders(<AdminPage />, 'ADMIN')

    const row = await screen.findByRole('article', { name: /the late set/i })
    await user.click(within(row).getByRole('button', { name: 'Delete event' }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Confirm delete' }))

    expect(await screen.findByText('Event deleted')).toBeInTheDocument()
  })

  it('announces successful seat additions', async () => {
    const user = userEvent.setup()
    server.use(
      http.get('*/api/events', () => HttpResponse.json([eventFixture])),
      http.post('*/api/events/event-1/add-seats', () => HttpResponse.json({ ...eventFixture, seatsAvailable: 42 })),
    )
    renderWithProviders(<AdminPage />, 'ADMIN')

    const row = await screen.findByRole('article', { name: /the late set/i })
    await user.click(within(row).getByRole('button', { name: 'Add seats' }))
    await user.type(screen.getByLabelText('Seats to add'), '10')
    await user.click(screen.getByRole('button', { name: 'Confirm seat addition' }))

    expect(await screen.findByText('Seats added')).toBeInTheDocument()
  })
})