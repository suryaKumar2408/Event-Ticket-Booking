import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useOptionalAuth } from '../auth/AuthContext'
import { useFlashlight } from '../hooks/useFlashlight'

export function SiteNavigation() {
  const auth = useOptionalAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const flashlight = useFlashlight()
  const isAdmin = auth?.user?.role === 'ADMIN'

  return (
    <header className="site-masthead">
      <div className="site-masthead-inner">
        <Link className="wordmark" to="/" aria-label="Event Ticket Booking home">
          <span className="brand-stub" aria-hidden="true">ETB</span>
          <span className="wordmark-text">EVENT TICKET BOOKING</span>
        </Link>
        <nav className="dashboard-nav" aria-label="Main navigation">
          <Link aria-current={location.pathname === '/' ? 'page' : undefined} to="/">Events</Link>
          {auth?.user && (
            <Link aria-current={location.pathname === '/bookings' ? 'page' : undefined} to="/bookings">
              My Bookings
            </Link>
          )}
          {isAdmin && (
            <Link aria-label="Admin events" aria-current={location.pathname.startsWith('/admin') ? 'page' : undefined} to="/admin/events">
              Admin
            </Link>
          )}
        </nav>
        <div className="nav-tools">
          <button
            aria-pressed={flashlight.enabled}
            className="flashlight-toggle"
            disabled={flashlight.reducedMotion}
            type="button"
            onClick={flashlight.toggle}
          >
            Flashlight
          </button>
          <div className="nav-account">
            {auth?.user ? (
              <>
                <Link className="user-badge" to="/account" aria-label={`Your account, ${auth.user.name}`}>
                  <span className="user-badge-name">{auth.user.name}</span>
                  <span className="user-badge-role">{isAdmin ? 'ADMIN' : 'ACCOUNT'}</span>
                </Link>
                <button
                  className="sign-out-button"
                  type="button"
                  onClick={() => {
                    auth.logout()
                    navigate('/login', { replace: true })
                  }}
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link className="nav-auth-link" to="/login">Sign in</Link>
                <Link className="nav-create-link" to="/register">Create account</Link>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}