import type { ReactNode } from 'react'
import { FeaturedStagePass } from './FeaturedStagePass'

export function AuthLayout({
  eyebrow,
  children,
}: {
  eyebrow: string
  children: ReactNode
}) {
  return (
    <main className="auth-experience">
      <section className="auth-spread">
        <div className="auth-editorial">
          <div className="auth-stage-copy">
            <p className="eyebrow">EVENTS AND TICKETS</p>
            <h1>Event ticketing made simple.</h1>
            <p className="editorial-note">Find the event that will be yours.</p>
            <p className="auth-value-note">Browse live events, compare ticket prices, and keep every booking in one place.</p>
            <div className="auth-event-collage" aria-label="Event categories">
              <div className="auth-collage-tile auth-collage-concert"><span>Concert</span></div>
              <div className="auth-collage-tile auth-collage-theater"><span>Theater</span></div>
              <div className="auth-collage-tile auth-collage-sports"><span>Sports</span></div>
              <div className="auth-collage-tile auth-collage-conference"><span>Conference</span></div>
            </div>
          </div>
          <FeaturedStagePass />
        </div>
        <section className="auth-panel" aria-label={eyebrow}>
          {children}
        </section>
      </section>
    </main>
  )
}