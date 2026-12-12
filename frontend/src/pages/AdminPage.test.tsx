import { http, HttpResponse } from 'msw'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from '../auth/AuthContext'
import { SiteNavigation } from '../components/SiteNavigation'
import { DashboardPage } from './DashboardPage'
import { AdminPage } from './AdminPage'
import { server } from '../test/server'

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

function setRole(role: 'USER' | 'ADMIN') {
  localStorage.setItem('event-ticketing-token', 'test.jwt.token')
  localStorage.setItem(
    'event-ticketing-user',
    JSON.stringify({ id: 'user-1', name: 'Avery', role }),
  )
}

function renderAdmin(role: 'USER' | 'ADMIN' = 'ADMIN') {
  setRole(role)
  return render(
    <MemoryRouter>
      <AuthProvider>
        <AdminPage />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('AdminPage event management', () => {
  it('creates an event and submits the event details to the API', async () => {
    const user = userEvent.setup()
    let submittedEvent: unknown
    server.use(
      http.get('*/api/events', () => HttpResponse.json([])),
      http.post('*/api/events', async ({ request }) => {
        submittedEvent = await request.json()
        return HttpResponse.json({ ...eventFixture }, { status: 201 })
      }),
    )
    renderAdmin()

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

    await waitFor(() => expect(submittedEvent).toEqual({
      eventCode: 'NIGHT-001',
      name: 'The Late Set',
      venue: 'Foundry Hall',
      category: 'CONCERT',
      startsAt: '2030-06-15T20:00:00.000Z',
      ticketPrice: '24.00',
      seatsAvailable: 32,
    }))
  })

  it('edits an existing event and submits an update', async () => {
    const user = userEvent.setup()
    let updateBody: unknown
    server.use(
      http.get('*/api/events', () => HttpResponse.json([eventFixture])),
      http.put('*/api/events/event-1', async ({ request }) => {
        updateBody = await request.json()
        return HttpResponse.json({ ...eventFixture, name: 'The Early Set' })
      }),
    )
    renderAdmin()

    const row = await screen.findByRole('article', { name: /the late set/i })
    await user.click(within(row).getByRole('button', { name: 'Edit event' }))
    const nameInput = screen.getByLabelText('Event name')
    await user.clear(nameInput)
    await user.type(nameInput, 'The Early Set')
    await user.click(screen.getByRole('button', { name: 'Save event' }))

    await waitFor(() => expect(updateBody).toMatchObject({ name: 'The Early Set' }))
  })

  it('requires confirmation before deleting an event', async () => {
    const user = userEvent.setup()
    let deleteCount = 0
    server.use(
      http.get('*/api/events', () => HttpResponse.json([eventFixture])),
      http.delete('*/api/events/event-1', () => {
        deleteCount += 1
        return new HttpResponse(null, { status: 204 })
      }),
    )
    renderAdmin()

    const row = await screen.findByRole('article', { name: /the late set/i })
    await user.click(within(row).getByRole('button', { name: 'Delete event' }))
    const confirmation = screen.getByRole('alertdialog', { name: 'Delete this event?' })
    expect(deleteCount).toBe(0)

    await user.click(within(confirmation).getByRole('button', { name: 'Confirm delete' }))
    await waitFor(() => expect(deleteCount).toBe(1))
  })

  it('adds seats to an event', async () => {
    const user = userEvent.setup()
    let seatsBody: unknown
    server.use(
      http.get('*/api/events', () => HttpResponse.json([eventFixture])),
      http.post('*/api/events/event-1/add-seats', async ({ request }) => {
        seatsBody = await request.json()
        return HttpResponse.json({ ...eventFixture, seatsAvailable: 42 })
      }),
    )
    renderAdmin()

    const row = await screen.findByRole('article', { name: /the late set/i })
    await user.click(within(row).getByRole('button', { name: 'Add seats' }))
    await user.type(screen.getByLabelText('Seats to add'), '10')
    await user.click(screen.getByRole('button', { name: 'Confirm seat addition' }))

    await waitFor(() => expect(seatsBody).toEqual({ seats: 10 }))
    expect(await screen.findByText('42 available')).toBeInTheDocument()
  })

  it('shows the duplicate event code error from the server', async () => {
    const user = userEvent.setup()
    server.use(
      http.get('*/api/events', () => HttpResponse.json([])),
      http.post('*/api/events', () =>
        HttpResponse.json(
          { error: { code: 'DUPLICATE_EVENT_CODE', message: 'An event with this event code already exists', details: null } },
          { status: 409 },
        ),
      ),
    )
    renderAdmin()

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

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'An event with this event code already exists',
    )
  })

  it('sets the local start-time minimum and shows a create validation error', async () => {
    const user = userEvent.setup()
    server.use(
      http.get('*/api/events', () => HttpResponse.json([])),
      http.post('*/api/events', () =>
        HttpResponse.json(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Event start time must be in the future',
              details: [{ path: ['startsAt'], message: 'Event start time must be in the future' }],
            },
          },
          { status: 400 },
        ),
      ),
    )
    renderAdmin()

    await screen.findByText('No events to manage.')
    await user.click(screen.getByRole('button', { name: 'Add event' }))
    const startTime = screen.getByLabelText('Start date and time')
    const minimum = new Date(`${(startTime as HTMLInputElement).min}:00`)

    await user.type(screen.getByLabelText('Event code'), 'NIGHT-001')
    await user.type(screen.getByLabelText('Event name'), 'The Late Set')
    await user.type(screen.getByLabelText('Venue'), 'Foundry Hall')
    await user.selectOptions(screen.getByLabelText('Category'), 'CONCERT')
    await user.type(startTime, '2030-06-15T20:00')
    await user.type(screen.getByLabelText('Ticket price'), '24.00')
    await user.type(screen.getByLabelText('Available seats'), '32')
    await user.click(screen.getByRole('button', { name: 'Save event' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Event start time must be in the future',
    )
    expect((startTime as HTMLInputElement).min).not.toBe('')
    expect(minimum.getTime()).toBeLessThanOrEqual(Date.now())
    expect(Date.now() - minimum.getTime()).toBeLessThan(120_000)
  })
})

describe('admin role visibility', () => {
  it('shows the admin navigation link only to administrators', async () => {
    server.use(http.get('*/api/events/search', () => HttpResponse.json([])))

    setRole('USER')
    const userView = render(
      <MemoryRouter>
        <AuthProvider><><SiteNavigation /><DashboardPage /></></AuthProvider>
      </MemoryRouter>,
    )
    await screen.findByText('No upcoming events match your filters.')
    expect(screen.queryByRole('link', { name: 'Admin events' })).not.toBeInTheDocument()
    userView.unmount()

    setRole('ADMIN')
    render(
      <MemoryRouter>
        <AuthProvider><><SiteNavigation /><DashboardPage /></></AuthProvider>
      </MemoryRouter>,
    )
    expect(await screen.findByRole('link', { name: 'Admin events' })).toBeInTheDocument()
  })

  it('does not render admin event controls for a regular user', async () => {
    server.use(http.get('*/api/events', () => HttpResponse.json([])))
    renderAdmin('USER')

    expect(await screen.findByText('You do not have access to event administration.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add event' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit event' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete event' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add seats' })).not.toBeInTheDocument()
  })
})