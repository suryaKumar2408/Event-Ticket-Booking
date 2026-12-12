import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PrimaryButton } from '../components/PrimaryButton'
import { ApiError, apiClient } from '../lib/api-client'
import { useOptionalToast } from '../toast/ToastContext'
import { useSunsetScroll } from '../hooks/useSunsetScroll'
import { ticketArtworkPath, ticketArtworkSlug } from '../lib/ticket-art'

type EventCategory = 'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE'

type TicketEvent = {
  id: string
  eventCode: string
  name: string
  venue: string
  category: EventCategory
  startsAt: string
  ticketPrice: string
  seatsAvailable: number
}

type EventFilters = {
  name: string
  venue: string
  category: string
  dateFrom: string
  dateTo: string
  minPrice: string
  maxPrice: string
}

const categoryLabels: Record<EventCategory, string> = {
  CONCERT: 'Concert',
  CONFERENCE: 'Conference',
  SPORTS: 'Sports',
  THEATRE: 'Theatre',
}

const quickCategories: Array<{ value: EventCategory | ''; label: string }> = [
  { value: '', label: 'All' },
  { value: 'CONCERT', label: 'Concert' },
  { value: 'CONFERENCE', label: 'Conference' },
  { value: 'SPORTS', label: 'Sports' },
  { value: 'THEATRE', label: 'Theater' },
]

function filtersFromParams(params: URLSearchParams): EventFilters {
  return {
    name: params.get('name') ?? '',
    venue: params.get('venue') ?? '',
    category: params.get('category') ?? '',
    dateFrom: params.get('date_from') ?? '',
    dateTo: params.get('date_to') ?? '',
    minPrice: params.get('min_price') ?? '',
    maxPrice: params.get('max_price') ?? '',
  }
}

function localDayBoundary(value: string, endOfDay: boolean): string {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(
    year,
    month - 1,
    day,
    endOfDay ? 23 : 0,
    endOfDay ? 59 : 0,
    endOfDay ? 59 : 0,
    endOfDay ? 999 : 0,
  ).toISOString()
}

function apiQueryFromParams(params: URLSearchParams): string {
  const query = new URLSearchParams()
  for (const key of ['name', 'venue', 'category', 'min_price', 'max_price']) {
    const value = params.get(key)?.trim()
    if (value) query.set(key, value)
  }

  const dateFrom = params.get('date_from')
  const dateTo = params.get('date_to')
  if (dateFrom) query.set('date_from', localDayBoundary(dateFrom, false))
  if (dateTo) query.set('date_to', localDayBoundary(dateTo, true))
  return query.toString()
}

function formatPrice(value: string | number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(Number(value))
}

function formatEventDate(value: string): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value))
}

function formatTicketDate(value: string): { month: string; day: string } {
  const date = new Date(value)
  return {
    month: new Intl.DateTimeFormat('en-US', { month: 'short' }).format(date).toUpperCase(),
    day: new Intl.DateTimeFormat('en-US', { day: '2-digit' }).format(date),
  }
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  return 'Events could not be loaded. Please try again.'
}

function preserveValidQuantities(
  current: Record<string, number>,
  result: TicketEvent[],
): Record<string, number> {
  const next = { ...current }
  for (const event of result) {
    next[event.id] = Math.min(next[event.id] ?? 1, Math.max(event.seatsAvailable, 1))
  }
  return next
}

function TicketCard({
  event,
  index,
  quantity,
  isBooking,
  now,
  onQuantityChange,
  onBook,
}: {
  event: TicketEvent
  index: number
  quantity: number
  isBooking: boolean
  now: number
  onQuantityChange: (quantity: number) => void
  onBook: () => void
}) {
  const hasStarted = new Date(event.startsAt).getTime() <= now
  const isSoldOut = event.seatsAvailable === 0
  const isUnavailable = isSoldOut || hasStarted
  const total = Number(event.ticketPrice) * quantity
  const ticketDate = formatTicketDate(event.startsAt)
  const artworkPath = ticketArtworkPath(event.category)

  function trackPointer(eventPointer: PointerEvent<HTMLElement>) {
    const bounds = eventPointer.currentTarget.getBoundingClientRect()
    eventPointer.currentTarget.style.setProperty(
      '--flashlight-x',
      `${eventPointer.clientX - bounds.left}px`,
    )
    eventPointer.currentTarget.style.setProperty(
      '--flashlight-y',
      `${eventPointer.clientY - bounds.top}px`,
    )
  }

  return (
    <article
      aria-label={event.name}
      className={`event-ticket event-ticket-${event.category.toLowerCase()} ticket-art-${ticketArtworkSlug(event.category)}`}
      data-ticket-art={artworkPath}
      onPointerMove={trackPointer}
      style={{ '--card-order': index, '--ticket-artwork': `url("${artworkPath}")` } as CSSProperties}
    >
      <div className="event-ticket-main">
        <div className="ticket-rule" aria-hidden="true">
          <span>{categoryLabels[event.category]}</span>
          <span>{event.eventCode}</span>
        </div>
        <div className="ticket-content">
          <div className="event-card-heading">
            <div className="ticket-date-block tabular-data" aria-label="Event date block">
              <span>{ticketDate.month}</span>
              <strong>{ticketDate.day}</strong>
            </div>
            <div className="event-heading">
              <div>
                <p className="event-category">{categoryLabels[event.category]}</p>
                <h2>{event.name}</h2>
              </div>
              <span className="available-seats">{event.seatsAvailable} available</span>
            </div>
          </div>
          <dl className="event-details">
            <div><dt>Venue</dt><dd>{event.venue}</dd></div>
            <div><dt>Date</dt><dd className="tabular-data">{formatEventDate(event.startsAt)}</dd></div>
            <div><dt>Ticket</dt><dd className="tabular-data">{formatPrice(event.ticketPrice)} per ticket</dd></div>
          </dl>
          {!isSoldOut && hasStarted && (
            <p className="availability-reason">This event has already started.</p>
          )}
        </div>
      </div>
      <aside className="event-ticket-stub" aria-label="Ticket purchase">
        <div className="event-stub-heading">
          <span>ADMIT ONE</span>
          <strong className="tabular-data">{formatPrice(event.ticketPrice)} / seat</strong>
        </div>
        <div className="booking-controls">
          <div className="quantity-control" aria-label="Ticket quantity controls">
            <PrimaryButton
              className="quantity-stepper"
              type="button"
              aria-label="Decrease tickets"
              disabled={quantity <= 1 || isUnavailable || isBooking}
              onClick={() => onQuantityChange(Math.max(1, quantity - 1))}
            >
              <span aria-hidden="true">−</span>
            </PrimaryButton>
            <label className="visually-hidden" htmlFor={`ticket-quantity-${event.id}`}>Ticket quantity</label>
            <input id={`ticket-quantity-${event.id}`} inputMode="numeric" readOnly type="text" value={quantity} />
            <PrimaryButton
              className="quantity-stepper"
              type="button"
              aria-label="Increase tickets"
              disabled={quantity >= event.seatsAvailable || isUnavailable || isBooking}
              onClick={() => onQuantityChange(Math.min(event.seatsAvailable, quantity + 1))}
            >
              <span aria-hidden="true">+</span>
            </PrimaryButton>
          </div>
          <div className="ticket-total">
            <span>Total</span>
            <strong className="tabular-data">{formatPrice(total)}</strong>
          </div>
          <PrimaryButton
            className="book-button"
            type="button"
            disabled={isUnavailable || isBooking || quantity > event.seatsAvailable}
            onClick={onBook}
          >
            {isSoldOut ? 'Sold out' : hasStarted ? 'Already started' : isBooking ? 'Booking...' : 'Book tickets'}
          </PrimaryButton>
        </div>
        <div className="ticket-stub-barcode" aria-hidden="true">
          <span className="ticket-barcode-lines" />
          <span className="ticket-barcode-serial">{event.eventCode}</span>
        </div>
      </aside>
    </article>
  )
}

function DashboardContent({
  locationQuery,
  initialFilters,
  setSearchParams,
}: {
  locationQuery: string
  initialFilters: EventFilters
  setSearchParams: ReturnType<typeof useSearchParams>[1]
}) {
  useSunsetScroll()
  const toast = useOptionalToast()
  const [filters, setFilters] = useState(initialFilters)
  const [events, setEvents] = useState<TicketEvent[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [bookingError, setBookingError] = useState('')
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [bookingIds, setBookingIds] = useState<Set<string>>(() => new Set())
  const bookingInFlight = useRef(new Set<string>())
  const [now, setNow] = useState(0)

  useEffect(() => {
    let active = true
    const apiQuery = apiQueryFromParams(new URLSearchParams(locationQuery))
    const path = `/events/search${apiQuery ? `?${apiQuery}` : ''}`

    apiClient
      .get<TicketEvent[]>(path)
      .then((result) => {
        if (active) {
          setEvents(result)
          setNow(Date.now())
          setQuantities((current) => preserveValidQuantities(current, result))
        }
      })
      .catch((error: unknown) => {
        if (active) setLoadError(errorMessage(error))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [locationQuery])

  function updateFilter(field: keyof EventFilters, value: string) {
    setFilters((current) => ({ ...current, [field]: value }))
  }

  function resetFilters() {
    setFilters({ name: '', venue: '', category: '', dateFrom: '', dateTo: '', minPrice: '', maxPrice: '' })
    setSearchParams(new URLSearchParams())
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next = new URLSearchParams()
    const values: Array<[keyof EventFilters, string]> = [
      ['name', filters.name],
      ['venue', filters.venue],
      ['category', filters.category],
      ['dateFrom', filters.dateFrom],
      ['dateTo', filters.dateTo],
      ['minPrice', filters.minPrice],
      ['maxPrice', filters.maxPrice],
    ]
    const queryNames: Record<keyof EventFilters, string> = {
      name: 'name',
      venue: 'venue',
      category: 'category',
      dateFrom: 'date_from',
      dateTo: 'date_to',
      minPrice: 'min_price',
      maxPrice: 'max_price',
    }
    for (const [field, value] of values) {
      if (value.trim()) next.set(queryNames[field], value.trim())
    }
    setSearchParams(next)
  }

  async function bookEvent(event: TicketEvent) {
    if (bookingInFlight.current.has(event.id)) return
    bookingInFlight.current.add(event.id)
    const tickets = quantities[event.id] ?? 1
    setBookingError('')
    setBookingIds((current) => new Set(current).add(event.id))
    try {
      await apiClient.post(`/events/${event.id}/book`, { tickets })
      toast?.notify('Booking confirmed')
      const apiQuery = apiQueryFromParams(new URLSearchParams(locationQuery))
      const path = `/events/search${apiQuery ? `?${apiQuery}` : ''}`
      const refreshedEvents = await apiClient.get<TicketEvent[]>(path)
      setEvents(refreshedEvents)
      setQuantities((current) => preserveValidQuantities(current, refreshedEvents))
    } catch (error) {
      setBookingError(errorMessage(error))
    } finally {
      bookingInFlight.current.delete(event.id)
      setBookingIds((current) => {
        const next = new Set(current)
        next.delete(event.id)
        return next
      })
    }
  }

  return (
    <main className="event-dashboard">
      <section className="dashboard-hero">
        <div className="dashboard-hero-inner">
          <section className="dashboard-heading">
            <h1>Find your next night out.</h1>
            <p className="dashboard-intro">Find concerts, conferences, sports, and theater events near you.</p>
          </section>
        </div>
      </section>
      <div className="ticket-office dashboard-content">
        <form className="event-filters" aria-label="Event filters" onSubmit={applyFilters}>
          <div className="quick-filter-row" aria-label="Quick category filters">
            {quickCategories.map(({ value, label }) => (
              <button
                key={label}
                type="button"
                className="quick-filter-pill"
                aria-pressed={filters.category === value}
                onClick={() => updateFilter('category', value)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="filter-fields">
            <label htmlFor="search-name" className={`filter-field filter-wide ${filters.name ? 'filter-active' : ''}`}>
              <span>Name</span>
              <input id="search-name" value={filters.name} onChange={(event) => updateFilter('name', event.target.value)} />
            </label>
            <label htmlFor="search-venue" className={`filter-field filter-wide ${filters.venue ? 'filter-active' : ''}`}>
              <span>Venue</span>
              <input id="search-venue" value={filters.venue} onChange={(event) => updateFilter('venue', event.target.value)} />
            </label>
            <label htmlFor="search-category" className={`filter-field ${filters.category ? 'filter-active' : ''}`}>
              <span>Category</span>
              <select id="search-category" value={filters.category} onChange={(event) => updateFilter('category', event.target.value)}>
                <option value="">All categories</option>
                {Object.entries(categoryLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label htmlFor="search-date-from" className={`filter-field ${filters.dateFrom ? 'filter-active' : ''}`}>
              <span>From date</span>
              <input id="search-date-from" type="date" value={filters.dateFrom} onChange={(event) => updateFilter('dateFrom', event.target.value)} />
            </label>
            <label htmlFor="search-date-to" className={`filter-field ${filters.dateTo ? 'filter-active' : ''}`}>
              <span>To date</span>
              <input id="search-date-to" type="date" value={filters.dateTo} onChange={(event) => updateFilter('dateTo', event.target.value)} />
            </label>
            <label htmlFor="search-min-price" className={`filter-field ${filters.minPrice ? 'filter-active' : ''}`}>
              <span>Minimum price</span>
              <input id="search-min-price" min="0" step="1" type="number" value={filters.minPrice} onChange={(event) => updateFilter('minPrice', event.target.value)} />
            </label>
            <label htmlFor="search-max-price" className={`filter-field ${filters.maxPrice ? 'filter-active' : ''}`}>
              <span>Maximum price</span>
              <input id="search-max-price" min="0" step="1" type="number" value={filters.maxPrice} onChange={(event) => updateFilter('maxPrice', event.target.value)} />
            </label>
          </div>
          <div className="filter-actions">
            <button className="reset-filters" type="button" onClick={resetFilters}>Reset filters</button>
            <PrimaryButton className="apply-filters" type="submit">Apply filters</PrimaryButton>
          </div>
        </form>
        {bookingError && <p className="dashboard-alert" role="alert">{bookingError}</p>}
        <section className="event-feed" aria-label="Upcoming events" aria-busy={isLoading}>
          <div className="feed-heading">
            <h2>Upcoming events</h2>
            {!isLoading && !loadError && <span className="feed-count tabular-data">{events.length} {events.length === 1 ? 'event' : 'events'}</span>}
          </div>
          {isLoading && <p className="feed-state" role="status">Loading events...</p>}
          {!isLoading && loadError && <p className="dashboard-alert" role="alert">{loadError}</p>}
          {!isLoading && !loadError && events.length === 0 && (
            <p className="feed-state empty-state">No upcoming events match your filters.</p>
          )}
          {!isLoading && !loadError && events.length > 0 && (
            <div className="event-grid">
              {events.map((event, index) => (
                <TicketCard
                  key={event.id}
                  event={event}
                  index={index}
                  quantity={quantities[event.id] ?? 1}
                  isBooking={bookingIds.has(event.id)}
                  now={now}
                  onQuantityChange={(quantity) => setQuantities((current) => ({ ...current, [event.id]: quantity }))}
                  onBook={() => void bookEvent(event)}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}

export function DashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const locationQuery = searchParams.toString()

  return (
    <DashboardContent
      key={locationQuery}
      locationQuery={locationQuery}
      initialFilters={filtersFromParams(searchParams)}
      setSearchParams={setSearchParams}
    />
  )
}