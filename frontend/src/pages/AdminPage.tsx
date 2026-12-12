import { useEffect, useRef, useState, type FormEvent } from 'react'
import { type PointerEvent } from 'react'
import { PrimaryButton } from '../components/PrimaryButton'
import { useSunsetScroll } from '../hooks/useSunsetScroll'
import { useAuth } from '../auth/AuthContext'
import { ApiError, apiClient } from '../lib/api-client'
import { useOptionalToast } from '../toast/ToastContext'

type EventCategory = 'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE'

type ManagedEvent = {
  id: string
  eventCode: string
  name: string
  venue: string
  category: EventCategory
  startsAt: string
  ticketPrice: string
  seatsAvailable: number
}

type EventFormValues = Omit<ManagedEvent, 'id' | 'ticketPrice' | 'startsAt'> & {
  ticketPrice: string
  startsAt: string
}

const emptyEvent: EventFormValues = {
  eventCode: '',
  name: '',
  venue: '',
  category: 'CONCERT',
  startsAt: '',
  ticketPrice: '',
  seatsAvailable: 0,
}

function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : 'The request could not be completed. Please try again.'
}

function formatPrice(value: string) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(value))
}

function formatTimestamp(value: string) {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value))
}

function localInputDate(value: string) {
  return new Date(value).toISOString().slice(0, 16)
}

function currentLocalDateTime() {
  const now = new Date()
  now.setSeconds(0, 0)
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}T${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

function valuesForEvent(event: ManagedEvent): EventFormValues {
  return {
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: localInputDate(event.startsAt),
    ticketPrice: event.ticketPrice,
    seatsAvailable: event.seatsAvailable,
  }
}

function payloadForEvent(values: EventFormValues) {
  return {
    ...values,
    eventCode: values.eventCode.trim(),
    name: values.name.trim(),
    venue: values.venue.trim(),
    startsAt: new Date(`${values.startsAt}:00Z`).toISOString(),
    ticketPrice: values.ticketPrice,
    seatsAvailable: Number(values.seatsAvailable),
  }
}

function trackEventPointer(event: PointerEvent<HTMLElement>) {
  const bounds = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--mx', `${event.clientX - bounds.left}px`)
  event.currentTarget.style.setProperty('--my', `${event.clientY - bounds.top}px`)
}

function AdminWorkspace() {
  useSunsetScroll()
  const toast = useOptionalToast()
  const [events, setEvents] = useState<ManagedEvent[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [editingEvent, setEditingEvent] = useState<ManagedEvent | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [formValues, setFormValues] = useState<EventFormValues>(emptyEvent)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<ManagedEvent | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [fracturingIds, setFracturingIds] = useState<Set<string>>(() => new Set())
  const [seatsTarget, setSeatsTarget] = useState<ManagedEvent | null>(null)
  const [seatsToAdd, setSeatsToAdd] = useState('')
  const [addingSeats, setAddingSeats] = useState(false)
  const inFlight = useRef(false)

  useEffect(() => {
    if (!isCreating && !editingEvent && !deleteTarget && !seatsTarget) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || inFlight.current) return
      setIsCreating(false)
      setEditingEvent(null)
      setDeleteTarget(null)
      setSeatsTarget(null)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [isCreating, editingEvent, deleteTarget, seatsTarget])

  useEffect(() => {
    let active = true
    apiClient
      .get<ManagedEvent[]>('/events')
      .then((result) => {
        if (active) setEvents(result)
      })
      .catch((error: unknown) => {
        if (active) setLoadError(errorMessage(error))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => { active = false }
  }, [])

  function startCreate() {
    setActionError('')
    setEditingEvent(null)
    setFormValues(emptyEvent)
    setIsCreating(true)
  }

  function startEdit(event: ManagedEvent) {
    setActionError('')
    setIsCreating(false)
    setEditingEvent(event)
    setFormValues(valuesForEvent(event))
  }

  function closeEventForm() {
    if (saving) return
    setEditingEvent(null)
    setIsCreating(false)
  }

  async function saveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inFlight.current) return
    inFlight.current = true
    setSaving(true)
    setActionError('')
    try {
      const payload = payloadForEvent(formValues)
      if (editingEvent) {
        const updated = await apiClient.put<ManagedEvent>(`/events/${editingEvent.id}`, payload)
        setEvents((current) => current.map((item) => item.id === editingEvent.id ? updated : item))
        toast?.notify('Event updated')
      } else {
        const created = await apiClient.post<ManagedEvent>('/events', payload)
        setEvents((current) => [created, ...current])
        toast?.notify('Event created')
      }
      setEditingEvent(null)
      setIsCreating(false)
    } catch (error) {
      setActionError(errorMessage(error))
    } finally {
      inFlight.current = false
      setSaving(false)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || inFlight.current) return
    const target = deleteTarget
    inFlight.current = true
    setDeletingId(target.id)
    setActionError('')
    try {
      await apiClient.delete(`/events/${target.id}`)
      toast?.notify('Event deleted')
      setFracturingIds((current) => new Set(current).add(target.id))
      setDeleteTarget(null)
      window.setTimeout(() => {
        setEvents((current) => current.filter((event) => event.id !== target.id))
        setFracturingIds((current) => {
          const next = new Set(current)
          next.delete(target.id)
          return next
        })
      }, 420)
    } catch (error) {
      setActionError(errorMessage(error))
    } finally {
      inFlight.current = false
      setDeletingId(null)
    }
  }

  async function confirmAddSeats(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!seatsTarget || inFlight.current) return
    const target = seatsTarget
    const seats = Number(seatsToAdd)
    if (!Number.isInteger(seats) || seats < 1) return
    inFlight.current = true
    setAddingSeats(true)
    setActionError('')
    try {
      const updated = await apiClient.post<ManagedEvent>(`/events/${target.id}/add-seats`, { seats })
      setEvents((current) => current.map((event) => event.id === target.id ? updated : event))
      toast?.notify('Seats added')
      setSeatsTarget(null)
      setSeatsToAdd('')
    } catch (error) {
      setActionError(errorMessage(error))
    } finally {
      inFlight.current = false
      setAddingSeats(false)
    }
  }

  return (
    <main className="admin-page">
      <div className="ticket-office">
        <section className="page-heading admin-page-heading">
          <p className="eyebrow">TICKET OFFICE / EVENT MANAGEMENT</p>
          <div className="admin-heading-row">
            <div>
              <h1>Admin events</h1>
              <p className="page-deck">Maintain the upcoming event register.</p>
            </div>
            <PrimaryButton type="button" onClick={startCreate}>Add event</PrimaryButton>
          </div>
        </section>
        {loadError && <p className="state-banner error-banner" role="alert">{loadError}</p>}
        {actionError && !isCreating && !editingEvent && !deleteTarget && !seatsTarget && (
          <p className="state-banner error-banner" role="alert">{actionError}</p>
        )}
        {isLoading && <p className="state-panel" role="status">Loading events...</p>}
        {!isLoading && !loadError && events.length === 0 && (
          <section className="state-panel empty-panel"><h2>No events to manage.</h2></section>
        )}
        {!isLoading && events.length > 0 && (
          <div className="admin-event-list">
            {events.map((event, index) => (
              <article
                key={event.id}
                aria-label={event.name}
                className={`admin-event-row ${fracturingIds.has(event.id) ? 'ticket-fracture' : ''}`}
                onPointerMove={trackEventPointer}
                style={{ '--card-order': index } as React.CSSProperties}
              >
                <div className="admin-event-copy">
                  <p className="event-category">{event.category}</p>
                  <h2>{event.name}</h2>
                  <p className="admin-event-meta">
                    {event.eventCode} <span aria-hidden="true">/</span> {event.venue} <span aria-hidden="true">/</span>
                    <time className="tabular-data" dateTime={event.startsAt}>{formatTimestamp(event.startsAt)}</time>
                  </p>
                </div>
                <div className="admin-event-numbers">
                  <span className="tabular-data">{formatPrice(event.ticketPrice)}</span>
                  <span className="tabular-data admin-seat-count">{event.seatsAvailable} available</span>
                </div>
                <div className="admin-event-actions">
                  <button type="button" className="text-action" onClick={() => startEdit(event)}>Edit event</button>
                  <button type="button" className="text-action" onClick={() => { setSeatsTarget(event); setSeatsToAdd(''); setActionError('') }}>Add seats</button>
                  <button type="button" className="text-action danger-text" disabled={deletingId === event.id} onClick={() => setDeleteTarget(event)}>Delete event</button>
                </div>
                {seatsTarget?.id === event.id && (
                  <form className="seat-add-form" onSubmit={confirmAddSeats}>
                    <label className="filter-field" htmlFor="seats-to-add">
                      <span>Seats to add</span>
                      <input id="seats-to-add" min="1" step="1" required type="number" value={seatsToAdd} onChange={(change) => setSeatsToAdd(change.target.value)} />
                    </label>
                    <PrimaryButton type="submit" disabled={addingSeats}>Confirm seat addition</PrimaryButton>
                    <button className="text-action" type="button" onClick={() => setSeatsTarget(null)}>Dismiss</button>
                  </form>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
      {(isCreating || editingEvent) && (
        <div className="dialog-backdrop">
          <section className="admin-form-dialog" role="dialog" aria-modal="true" aria-labelledby="event-form-title">
            <p className="eyebrow">EVENT REGISTER</p>
            <h2 id="event-form-title">{editingEvent ? 'Edit event' : 'Add event'}</h2>
            {actionError && <p className="state-banner error-banner" role="alert">{actionError}</p>}
            <form className="admin-event-form" onSubmit={(event) => void saveEvent(event)}>
              <label className="filter-field" htmlFor="event-code"><span>Event code</span><input id="event-code" required maxLength={64} value={formValues.eventCode} onChange={(event) => setFormValues((current) => ({ ...current, eventCode: event.target.value }))} /></label>
              <label className="filter-field" htmlFor="event-name"><span>Event name</span><input id="event-name" required maxLength={200} value={formValues.name} onChange={(event) => setFormValues((current) => ({ ...current, name: event.target.value }))} /></label>
              <label className="filter-field" htmlFor="event-venue"><span>Venue</span><input id="event-venue" required maxLength={200} value={formValues.venue} onChange={(event) => setFormValues((current) => ({ ...current, venue: event.target.value }))} /></label>
              <label className="filter-field" htmlFor="event-category"><span>Category</span><select id="event-category" value={formValues.category} onChange={(event) => setFormValues((current) => ({ ...current, category: event.target.value as EventCategory }))}>
                <option value="CONCERT">Concert</option><option value="CONFERENCE">Conference</option><option value="SPORTS">Sports</option><option value="THEATRE">Theatre</option>
              </select></label>
              <label className="filter-field" htmlFor="event-starts-at"><span>Start date and time</span><input id="event-starts-at" required min={isCreating ? currentLocalDateTime() : undefined} type="datetime-local" value={formValues.startsAt} onChange={(event) => setFormValues((current) => ({ ...current, startsAt: event.target.value }))} /></label>
              <label className="filter-field" htmlFor="event-price"><span>Ticket price</span><input id="event-price" required min="0" step="0.01" type="number" value={formValues.ticketPrice} onChange={(event) => setFormValues((current) => ({ ...current, ticketPrice: event.target.value }))} /></label>
              <label className="filter-field" htmlFor="event-seats"><span>Available seats</span><input id="event-seats" required min="0" step="1" type="number" value={formValues.seatsAvailable} onChange={(event) => setFormValues((current) => ({ ...current, seatsAvailable: Number(event.target.value) }))} /></label>
              <div className="dialog-actions">
                <button className="secondary-action" type="button" onClick={closeEventForm}>Cancel</button>
                <PrimaryButton type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save event'}</PrimaryButton>
              </div>
            </form>
          </section>
        </div>
      )}
      {deleteTarget && (
        <div className="dialog-backdrop">
          <section className="confirmation-dialog destructive-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-event-title" aria-describedby="delete-event-description">
            <p className="eyebrow">REMOVE FROM REGISTER</p>
            <h2 id="delete-event-title">Delete this event?</h2>
            <p id="delete-event-description">{deleteTarget.name} will be removed from the event register.</p>
            {actionError && <p className="dialog-error" role="alert">{actionError}</p>}
            <div className="dialog-actions">
              <button className="secondary-action" type="button" onClick={() => setDeleteTarget(null)}>Keep event</button>
              <PrimaryButton className="destructive-button" type="button" disabled={deletingId !== null} onClick={() => void confirmDelete()}>
                Confirm delete
              </PrimaryButton>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}

export function AdminPage() {
  const { user } = useAuth()
  if (user?.role !== 'ADMIN') {
    return (
      <main className="admin-page">
        <div className="ticket-office">
          <p className="state-panel access-denied">You do not have access to event administration.</p>
        </div>
      </main>
    )
  }
  return <AdminWorkspace />
}