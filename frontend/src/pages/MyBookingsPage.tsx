import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { PrimaryButton } from '../components/PrimaryButton'
import { useSunsetScroll } from '../hooks/useSunsetScroll'
import { ApiError, apiClient } from '../lib/api-client'
import { useOptionalToast } from '../toast/ToastContext'
import { ticketArtworkPath, ticketArtworkSlug } from '../lib/ticket-art'

type Booking = {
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

function messageFor(error: unknown) {
  return error instanceof ApiError ? error.message : 'Bookings could not be loaded. Please try again.'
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

function trackSpotlight(event: PointerEvent<HTMLElement>) {
  const bounds = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--flashlight-x', `${event.clientX - bounds.left}px`)
  event.currentTarget.style.setProperty('--flashlight-y', `${event.clientY - bounds.top}px`)
}

export function MyBookingsPage() {
  useSunsetScroll()
  const toast = useOptionalToast()
  const [bookings, setBookings] = useState<Booking[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [cancelError, setCancelError] = useState('')
  const [confirmation, setConfirmation] = useState<Booking | null>(null)
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [fracturingIds, setFracturingIds] = useState<Set<string>>(() => new Set())
  const [now, setNow] = useState(0)
  const requestLock = useRef(false)

  useEffect(() => {
    let active = true
    apiClient
      .get<Booking[]>('/bookings/me')
      .then((result) => {
        if (active) {
          setBookings(result)
          setNow(Date.now())
        }
      })
      .catch((error: unknown) => {
        if (active) setLoadError(messageFor(error))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!confirmation) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && cancellingId === null) setConfirmation(null)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [confirmation, cancellingId])

  async function confirmCancellation() {
    if (!confirmation || requestLock.current) return
    const booking = confirmation
    requestLock.current = true
    setCancellingId(booking.id)
    setCancelError('')
    try {
      await apiClient.post(`/bookings/${booking.id}/cancel`, {})
      toast?.notify('Booking cancelled')
      setFracturingIds((current) => new Set(current).add(booking.id))
      const refreshed = await apiClient.get<Booking[]>('/bookings/me')
      setBookings(refreshed)
      setNow(Date.now())
      setConfirmation(null)
      window.setTimeout(() => {
        setFracturingIds((current) => {
          const next = new Set(current)
          next.delete(booking.id)
          return next
        })
      }, 460)
    } catch (error) {
      setCancelError(messageFor(error))
    } finally {
      requestLock.current = false
      setCancellingId(null)
    }
  }

  return (
    <main className="account-page">
      <div className="ticket-office">
        <section className="page-heading">
          <p className="eyebrow">YOUR ACCOUNT / BOOKING HISTORY</p>
          <h1>My bookings</h1>
          <p className="page-deck">A record of the nights you have planned.</p>
        </section>
        {loadError && <p className="state-banner error-banner" role="alert">{loadError}</p>}
        {cancelError && <p className="state-banner error-banner" role="alert">{cancelError}</p>}
        {isLoading && <p className="state-panel" role="status">Loading your bookings...</p>}
        {!isLoading && !loadError && bookings.length === 0 && (
          <section className="state-panel empty-panel">
            <h2>No bookings yet.</h2>
            <p>Your next event is waiting to be found.</p>
            <Link to="/">Browse events</Link>
          </section>
        )}
        {!isLoading && bookings.length > 0 && (
          <div className="history-list">
            {bookings.map((booking, index) => {
              const canCancel = booking.status === 'CONFIRMED' && new Date(booking.event.startsAt).getTime() > now
              const isFracturing = fracturingIds.has(booking.id)
              const artworkPath = ticketArtworkPath(booking.event.category)
              return (
                <article
                  key={booking.id}
                  aria-label={booking.event.name}
                  className={`history-ticket ticket-art-${ticketArtworkSlug(booking.event.category)} ${isFracturing ? 'ticket-fracture' : ''} ${booking.status === 'CANCELLED' ? 'ticket-past' : ''}`}
                  data-ticket-art={artworkPath}
                  onPointerMove={trackSpotlight}
                  style={{ '--card-order': index, '--ticket-artwork': `url("${artworkPath}")` } as React.CSSProperties}
                >
                  <div className="history-ticket-main">
                    <div className="ticket-perforation" aria-hidden="true"><span>{booking.id.slice(0, 8).toUpperCase()}</span><span>BOOKING RECORD</span></div>
                    <div className="history-ticket-content">
                      <div className="history-title-row">
                        <div>
                          <p className="eyebrow">{booking.event.venue}</p>
                          <h2>{booking.event.name}</h2>
                        </div>
                      </div>
                      <dl className="history-metadata">
                        <div><dt>Event date</dt><dd className="tabular-data">{formatTimestamp(booking.event.startsAt)}</dd></div>
                        <div><dt>Booked</dt><dd className="tabular-data">{formatTimestamp(booking.bookedAt)}</dd></div>
                        <div><dt>Tickets</dt><dd className="tabular-data">{booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}</dd></div>
                        <div><dt>Total</dt><dd className="history-total tabular-data">{formatPrice(booking.totalPrice)}</dd></div>
                      </dl>
                      {booking.status === 'CONFIRMED' && !canCancel && (
                        <p className="past-note">Event has started</p>
                      )}
                      {canCancel && (
                        <div className="history-actions">
                          <PrimaryButton
                            className="destructive-button"
                            type="button"
                            disabled={cancellingId === booking.id}
                            onClick={() => setConfirmation(booking)}
                          >
                            {cancellingId === booking.id ? 'Cancelling...' : 'Cancel booking'}
                          </PrimaryButton>
                        </div>
                      )}
                    </div>
                  </div>
                  <aside className="history-ticket-stub" aria-label="Booking ticket stub">
                    <span className="stub-admit-label">ADMIT ONE</span>
                    <span className={`booking-status ${booking.status === 'CONFIRMED' ? 'status-confirmed' : 'status-cancelled'}`}>
                      {booking.status === 'CONFIRMED' ? 'Confirmed' : 'Cancelled'}
                    </span>
                    <strong className="stub-ticket-count tabular-data">{booking.tickets} {booking.tickets === 1 ? 'TICKET' : 'TICKETS'}</strong>
                    <span className="ticket-barcode-lines" aria-hidden="true" />
                    <span className="ticket-barcode-serial" aria-hidden="true">{booking.id.slice(0, 10).toUpperCase()}</span>
                  </aside>
                </article>
              )
            })}
          </div>
        )}
      </div>
      {confirmation && (
        <div className="dialog-backdrop">
          <section className="confirmation-dialog destructive-dialog" role="alertdialog" aria-modal="true" aria-labelledby="cancel-dialog-title" aria-describedby="cancel-dialog-description">
            <p className="eyebrow">CANCELLATION</p>
            <h2 id="cancel-dialog-title">Cancel this booking?</h2>
            <p id="cancel-dialog-description">This will return your tickets to available inventory.</p>
            {cancelError && <p className="dialog-error" role="alert">{cancelError}</p>}
            <div className="dialog-actions">
              <button type="button" className="secondary-action" onClick={() => setConfirmation(null)}>Keep booking</button>
              <PrimaryButton className="destructive-button" type="button" disabled={cancellingId !== null} onClick={() => void confirmCancellation()}>
                Confirm cancellation
              </PrimaryButton>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}