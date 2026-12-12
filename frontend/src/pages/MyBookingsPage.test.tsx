import { http, HttpResponse, delay } from 'msw'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from '../auth/AuthContext'
import { MyBookingsPage } from './MyBookingsPage'
import { server } from '../test/server'

type BookingFixture = {
  id: string
  tickets: number
  totalPrice: string
  status: 'CONFIRMED' | 'CANCELLED'
  bookedAt: string
  event: {
    id: string
    name: string
    venue: string
    startsAt: string
    category: 'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE'
  }
}

function makeBooking(overrides: Partial<BookingFixture> = {}): BookingFixture {
  return {
    id: 'booking-1',
    tickets: 2,
    totalPrice: '72.00',
    status: 'CONFIRMED',
    bookedAt: '2026-12-01T10:00:00.000Z',
    event: {
      id: 'event-1',
      name: 'Winter Strings',
      venue: 'Foundry Hall',
      startsAt: '2030-01-15T20:00:00.000Z',
      category: 'CONCERT',
    },
    ...overrides,
  }
}

function renderBookings() {
  localStorage.setItem('event-ticketing-token', 'test.jwt.token')
  localStorage.setItem(
    'event-ticketing-user',
    JSON.stringify({ id: 'user-1', name: 'Avery', role: 'USER' }),
  )
  return render(
    <MemoryRouter>
      <AuthProvider>
        <MyBookingsPage />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('MyBookingsPage booking history', () => {
  it('renders booking event, status, ticket count, total price, and only eligible cancel actions', async () => {
    server.use(
      http.get('*/api/bookings/me', () =>
        HttpResponse.json([
          makeBooking(),
          makeBooking({
            id: 'booking-cancelled',
            status: 'CANCELLED',
            event: { id: 'event-2', name: 'Old Booking', venue: 'Civic Room', startsAt: '2030-02-01T18:00:00.000Z', category: 'THEATRE' },
          }),
          makeBooking({
            id: 'booking-started',
            event: { id: 'event-3', name: 'Started Show', venue: 'Open Arena', startsAt: '2020-02-01T18:00:00.000Z', category: 'SPORTS' },
          }),
        ]),
      ),
    )
    renderBookings()

    const confirmedCard = await screen.findByRole('article', { name: /winter strings/i })
    expect(confirmedCard).toHaveAttribute('data-ticket-art', '/events/concert.svg')
    expect(within(confirmedCard).getByText('Confirmed')).toBeInTheDocument()
    expect(within(confirmedCard).getByText('2 tickets')).toBeInTheDocument()
    expect(within(confirmedCard).getByText('$72.00')).toBeInTheDocument()
    expect(within(confirmedCard).getByRole('button', { name: 'Cancel booking' })).toBeInTheDocument()

    const cancelledCard = screen.getByRole('article', { name: /old booking/i })
    expect(within(cancelledCard).getByText('Cancelled')).toBeInTheDocument()
    expect(within(cancelledCard).queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()

    const startedCard = screen.getByRole('article', { name: /started show/i })
    expect(within(startedCard).queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
    expect(within(startedCard).getByText('Event has started')).toBeInTheDocument()
  })

  it('requires confirmation before posting cancellation and updates the booking status', async () => {
    const user = userEvent.setup()
    let cancellationCount = 0
    server.use(
      http.get('*/api/bookings/me', () =>
        HttpResponse.json([
          makeBooking({ status: cancellationCount ? 'CANCELLED' : 'CONFIRMED' }),
        ]),
      ),
      http.post('*/api/bookings/booking-1/cancel', () => {
        cancellationCount += 1
        return HttpResponse.json({ id: 'booking-1', status: 'CANCELLED' })
      }),
    )
    renderBookings()

    const card = await screen.findByRole('article', { name: /winter strings/i })
    await user.click(within(card).getByRole('button', { name: 'Cancel booking' }))

    const confirmation = screen.getByRole('alertdialog', { name: 'Cancel this booking?' })
    expect(cancellationCount).toBe(0)
    expect(within(confirmation).getByText(/return.*tickets/i)).toBeInTheDocument()

    await user.click(within(confirmation).getByRole('button', { name: 'Confirm cancellation' }))

    await waitFor(() => expect(within(card).getByText('Cancelled')).toBeInTheDocument())
    expect(cancellationCount).toBe(1)
    expect(within(card).queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
  })

  it('shows a loading state while booking history is being fetched', async () => {
    server.use(
      http.get('*/api/bookings/me', async () => {
        await delay(100)
        return HttpResponse.json([makeBooking()])
      }),
    )
    renderBookings()

    expect(screen.getByText('Loading your bookings...')).toBeInTheDocument()
    expect(await screen.findByRole('article', { name: /winter strings/i })).toBeInTheDocument()
  })

  it('shows an empty state when the user has not made any bookings', async () => {
    server.use(http.get('*/api/bookings/me', () => HttpResponse.json([])))
    renderBookings()

    expect(await screen.findByText('No bookings yet.')).toBeInTheDocument()
  })

  it('shows a clear error state when booking history cannot be loaded', async () => {
    server.use(
      http.get('*/api/bookings/me', () =>
        HttpResponse.json(
          { error: { code: 'BOOKINGS_UNAVAILABLE', message: 'Bookings could not be loaded', details: null } },
          { status: 503 },
        ),
      ),
    )
    renderBookings()

    expect(await screen.findByRole('alert')).toHaveTextContent('Bookings could not be loaded')
  })
})