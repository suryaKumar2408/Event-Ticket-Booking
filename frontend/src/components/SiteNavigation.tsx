import { Link, useLocation } from 'react-router-dom'
import { useOptionalAuth } from '../auth/AuthContext'

export function SiteNavigation() {
  const auth = useOptionalAuth()
  const location = useLocation()
  const isAdmin = auth?.user?.role === 'ADMIN'

  return (
    <header className="masthead site-masthead">
      <Link className="wordmark" to="/">EVENT TICKET BOOKING</Link>
      <nav className="dashboard-nav" aria-label="Main navigation">
        <Link aria-current={location.pathname === '/' ? 'page' : undefined} to="/">Events</Link>
        {auth?.user && (
          <Link aria-current={location.pathname === '/bookings' ? 'page' : undefined} to="/bookings">
            My bookings
          </Link>
        )}
        {auth?.user && <Link to="/account">Your account</Link>}
        {isAdmin && (
          <Link aria-current={location.pathname.startsWith('/admin') ? 'page' : undefined} to="/admin/events">
            Admin events
          </Link>
        )}
      </nav>
    </header>
  )
}