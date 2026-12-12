import { http, HttpResponse, delay } from 'msw'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { DashboardPage } from './DashboardPage'
import { server } from '../test/server'

type EventFixture = {
  id: string
  eventCode: string
  name: string
  venue: string
  category: 'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE'
  startsAt: string
  ticketPrice: string
  seatsAvailable: number
}

function makeEvent(overrides: Partial<EventFixture> = {}): EventFixture {
  return {
    id: 'event-1',
    eventCode: 'NIGHT-001',
    name: 'The Late Set',
    venue: 'Foundry Hall',
    category: 'CONCERT',
    startsAt: '2030-06-15T20:00:00.000Z',
    ticketPrice: '24.00',
    seatsAvailable: 32,
    ...overrides,
  }
}

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location-search">{location.search}</output>
}

function renderDashboard(initialEntry = '/') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <DashboardPage />
      <LocationProbe />
    </MemoryRouter>,
  )
}

function searchHandler(response: EventFixture[] = [makeEvent()]) {
  return http.get('*/api/events/search', () => HttpResponse.json(response))
}

describe('DashboardPage search and filters', () => {
  it('uses whole currency units for minimum and maximum price filters', () => {
    server.use(searchHandler())
    renderDashboard()

    expect(screen.getByLabelText('Minimum price')).toHaveAttribute('step', '1')
    expect(screen.getByLabelText('Maximum price')).toHaveAttribute('step', '1')
  })

  it('synchronizes quick category filters with the select and resets all URL filters', async () => {
    const user = userEvent.setup()
    server.use(searchHandler())
    renderDashboard('/?name=Late&venue=Foundry&category=CONCERT&min_price=10&max_price=40')

    await screen.findByRole('heading', { name: 'The Late Set' })
    await user.click(screen.getByRole('button', { name: 'Sports' }))

    expect(screen.getByLabelText('Category')).toHaveValue('SPORTS')
    await user.click(screen.getByRole('button', { name: 'Reset filters' }))

    expect(screen.getByLabelText('Name')).toHaveValue('')
    expect(screen.getByLabelText('Venue')).toHaveValue('')
    expect(screen.getByLabelText('Category')).toHaveValue('')
    await waitFor(() => expect(screen.getByTestId('location-search')).toHaveTextContent(''))
  })

  it('restores search filters from the URL and keeps changed filters in the URL', async () => {
    const user = userEvent.setup()
    server.use(searchHandler())
    renderDashboard('/?name=Late&venue=Foundry&category=CONCERT&min_price=10&max_price=40')

    expect(await screen.findByRole('heading', { name: 'The Late Set' })).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Late')
    expect(screen.getByLabelText('Venue')).toHaveValue('Foundry')
    expect(screen.getByLabelText('Category')).toHaveValue('CONCERT')

    await user.clear(screen.getByLabelText('Name'))
    await user.type(screen.getByLabelText('Name'), 'Matinee')
    await user.click(screen.getByRole('button', { name: 'Apply filters' }))

    await waitFor(() => {
      const locationSearch = new URLSearchParams(screen.getByTestId('location-search').textContent ?? '')
      expect(locationSearch.get('name')).toBe('Matinee')
      expect(locationSearch.get('venue')).toBe('Foundry')
      expect(locationSearch.get('category')).toBe('CONCERT')
      expect(locationSearch.get('min_price')).toBe('10')
      expect(locationSearch.get('max_price')).toBe('40')
    })
  })

  it('sends date bounds as local start-of-day and end-of-day ISO timestamps', async () => {
    const user = userEvent.setup()
    let requestUrl = ''
    server.use(
      http.get('*/api/events/search', ({ request }) => {
        requestUrl = request.url
        return HttpResponse.json([makeEvent()])
      }),
    )
    renderDashboard()

    await screen.findByRole('heading', { name: 'The Late Set' })
    await user.type(screen.getByLabelText('From date'), '2030-06-15')
    await user.type(screen.getByLabelText('To date'), '2030-06-18')
    await user.click(screen.getByRole('button', { name: 'Apply filters' }))

    await waitFor(() => expect(requestUrl).not.toBe(''))
    const requestFilters = new URL(requestUrl).searchParams
    expect(requestFilters.get('date_from')).toBe(
      new Date(2030, 5, 15, 0, 0, 0, 0).toISOString(),
    )
    expect(requestFilters.get('date_to')).toBe(
      new Date(2030, 5, 18, 23, 59, 59, 999).toISOString(),
    )
    expect(requestFilters.get('min_price')).toBeNull()
    expect(requestFilters.get('max_price')).toBeNull()
  })

  it('includes name, venue, category, and price bounds in the search request', async () => {
    const user = userEvent.setup()
    let requestUrl = ''
    server.use(
      http.get('*/api/events/search', ({ request }) => {
        requestUrl = request.url
        return HttpResponse.json([makeEvent()])
      }),
    )
    renderDashboard()

    await screen.findByRole('heading', { name: 'The Late Set' })
    await user.type(screen.getByLabelText('Name'), 'Late')
    await user.type(screen.getByLabelText('Venue'), 'Foundry')
    await user.selectOptions(screen.getByLabelText('Category'), 'CONCERT')
    await user.type(screen.getByLabelText('Minimum price'), '12')
    await user.type(screen.getByLabelText('Maximum price'), '60')
    await user.click(screen.getByRole('button', { name: 'Apply filters' }))

    await waitFor(() => expect(requestUrl).not.toBe(''))
    const requestFilters = new URL(requestUrl).searchParams
    expect(requestFilters.get('name')).toBe('Late')
    expect(requestFilters.get('venue')).toBe('Foundry')
    expect(requestFilters.get('category')).toBe('CONCERT')
    expect(requestFilters.get('min_price')).toBe('12')
    expect(requestFilters.get('max_price')).toBe('60')
  })
})

describe('DashboardPage event cards and booking', () => {
  it.each([
    ['CONCERT', '/events/concert.svg'],
    ['CONFERENCE', '/events/conference.svg'],
    ['SPORTS', '/events/sports.svg'],
    ['THEATRE', '/events/theater.svg'],
  ] as const)('uses local artwork for %s events', async (category, artworkPath) => {
    server.use(searchHandler([makeEvent({ category })]))
    renderDashboard()

    const card = await screen.findByRole('article', { name: /the late set/i })
    expect(card).toHaveAttribute('data-ticket-art', artworkPath)
  })

  it('shows the event date in a dedicated ticket date block', async () => {
    server.use(searchHandler([makeEvent({ startsAt: '2030-06-15T20:00:00.000Z' })]))
    renderDashboard()

    const card = await screen.findByRole('article', { name: /the late set/i })
    const displayedDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
      .format(new Date('2030-06-15T20:00:00.000Z'))
      .replace(',', '')
    expect(within(card).getByLabelText('Event date block')).toHaveTextContent(
      new RegExp(displayedDate.replace(' ', '\\s*'), 'i'),
    )
    expect(card.querySelector('.ticket-rule')).toHaveTextContent('Concert')
    expect(card).toHaveAttribute('data-ticket-art', '/events/concert.svg')
  })

  it('updates ticket quantity and live total price', async () => {
    const user = userEvent.setup()
    server.use(searchHandler([makeEvent({ ticketPrice: '24.50' })]))
    renderDashboard()

    const card = await screen.findByRole('article', { name: /the late set/i })
    expect(within(card).getByText('$24.50')).toBeInTheDocument()
    await user.click(within(card).getByRole('button', { name: 'Increase tickets' }))

    expect(within(card).getByLabelText('Ticket quantity')).toHaveValue('2')
    expect(within(card).getByText('$49.00')).toBeInTheDocument()
  })

  it('disables booking for sold-out events and explains why', async () => {
    server.use(searchHandler([makeEvent({ seatsAvailable: 0 })]))
    renderDashboard()

    const card = await screen.findByRole('article', { name: /the late set/i })
    expect(within(card).getByRole('button', { name: /sold out/i })).toBeDisabled()
    expect(within(card).getByText('Sold out')).toBeInTheDocument()
  })

  it('disables booking for events that have already started and explains why', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.setSystemTime(new Date('2029-01-01T12:00:00.000Z'))
    server.use(searchHandler([makeEvent({ startsAt: '2029-01-01T12:00:00.000Z' })]))

    try {
      renderDashboard()
      const card = await screen.findByRole('article', { name: /the late set/i })
      expect(within(card).getByRole('button', { name: /already started/i })).toBeDisabled()
      expect(within(card).getByText('This event has already started.')).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('refreshes available seats after a successful booking', async () => {
    const user = userEvent.setup()
    let searchCount = 0
    let bookingBody: unknown
    server.use(
      http.get('*/api/events/search', () => {
        searchCount += 1
        return HttpResponse.json([makeEvent({ seatsAvailable: searchCount === 1 ? 32 : 30 })])
      }),
      http.post('*/api/events/event-1/book', async ({ request }) => {
        bookingBody = await request.json()
        return HttpResponse.json({ id: 'booking-1' }, { status: 201 })
      }),
    )
    renderDashboard()

    const card = await screen.findByRole('article', { name: /the late set/i })
    await user.click(within(card).getByRole('button', { name: /book/i }))

    await waitFor(() => expect(within(card).getByText('30 available')).toBeInTheDocument())
    expect(bookingBody).toEqual({ tickets: 1 })
    expect(searchCount).toBeGreaterThanOrEqual(2)
  })

  it('shows the API error message when booking fails', async () => {
    const user = userEvent.setup()
    server.use(
      searchHandler(),
      http.post('*/api/events/event-1/book', () =>
        HttpResponse.json(
          { error: { code: 'EVENT_NOT_AVAILABLE', message: 'Only 2 seats remain', details: null } },
          { status: 409 },
        ),
      ),
    )
    renderDashboard()

    const card = await screen.findByRole('article', { name: /the late set/i })
    await user.click(within(card).getByRole('button', { name: /book/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Only 2 seats remain')
  })

  it('prevents a second booking submission while the first is in flight', async () => {
    const user = userEvent.setup()
    const bookingRequest = vi.fn()
    server.use(
      searchHandler(),
      http.post('*/api/events/event-1/book', async () => {
        bookingRequest()
        await delay(120)
        return HttpResponse.json({ id: 'booking-1' }, { status: 201 })
      }),
    )
    renderDashboard()

    const card = await screen.findByRole('article', { name: /the late set/i })
    const bookButton = within(card).getByRole('button', { name: /book/i })
    await user.click(bookButton)
    await user.click(bookButton)

    expect(bookingRequest).toHaveBeenCalledOnce()
    expect(bookButton).toBeDisabled()
  })
})

describe('DashboardPage request states', () => {
  it('shows a loading state while events are being fetched', async () => {
    server.use(
      http.get('*/api/events/search', async () => {
        await delay(120)
        return HttpResponse.json([makeEvent()])
      }),
    )

    renderDashboard()

    expect(screen.getByText('Loading events...')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'The Late Set' })).toBeInTheDocument()
  })

  it('shows an empty state when no upcoming events match', async () => {
    server.use(searchHandler([]))
    renderDashboard()

    expect(await screen.findByText('No upcoming events match your filters.')).toBeInTheDocument()
  })

  it('shows a clear error state when loading events fails', async () => {
    server.use(
      http.get('*/api/events/search', () =>
        HttpResponse.json(
          { error: { code: 'EVENTS_UNAVAILABLE', message: 'Events could not be loaded', details: null } },
          { status: 503 },
        ),
      ),
    )
    renderDashboard()

    expect(await screen.findByRole('alert')).toHaveTextContent('Events could not be loaded')
  })
})