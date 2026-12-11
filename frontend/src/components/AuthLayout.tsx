import type { ReactNode } from 'react'

export function AuthLayout({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string
  title: string
  children: ReactNode
}) {
  return (
    <main className="ticket-office">
      <header className="masthead">
        <a className="wordmark" href="/">EVENT TICKET BOOKING</a>
        <span>EST. 2026</span>
      </header>
      <section className="auth-spread">
        <div className="auth-editorial">
          <p className="eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          <p className="editorial-note">A good night begins with a ticket.</p>
          <div className="edition-line"><span>LIVE EVENTS</span><span>01 / 01</span></div>
        </div>
        <section className="auth-panel" aria-label={eyebrow}>
          {children}
        </section>
      </section>
    </main>
  )
}