import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export function AccountPage() {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />

  return (
    <main className="account-page">
      <div className="ticket-office">
        <section className="page-heading">
          <p className="eyebrow">TICKET OFFICE / ACCOUNT</p>
          <h1>Your account</h1>
          <p className="page-deck">Your profile and the next step in your plans.</p>
        </section>
        <section className="profile-summary" aria-label="Profile summary">
          <div className="profile-name-block">
            <p className="eyebrow">ACCOUNT HOLDER</p>
            <h2>{user.name}</h2>
          </div>
          <dl className="profile-details">
            <div>
              <dt>Account ID</dt>
              <dd>{user.id}</dd>
            </div>
            <div>
              <dt>Access</dt>
              <dd>{user.role === 'ADMIN' ? 'Administrator' : 'Ticket holder'}</dd>
            </div>
          </dl>
        </section>
        <section className="account-quick-links" aria-labelledby="account-links-heading">
          <h2 id="account-links-heading">At the ticket office</h2>
          <Link className="account-quick-link" to="/">
            <span>Browse events</span>
            <span aria-hidden="true">01</span>
          </Link>
          <Link className="account-quick-link" to="/bookings">
            <span>View my bookings</span>
            <span aria-hidden="true">02</span>
          </Link>
        </section>
      </div>
    </main>
  )
}