import type { ReactNode } from 'react'
import { FeaturedStagePass } from './FeaturedStagePass'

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
    <main className="auth-experience">
      <section className="auth-spread">
        <div className="auth-editorial">
          <div className="auth-stage-copy">
            <p className="eyebrow">THE NIGHT IS YOURS / LIVE ACCESS</p>
            <h1>{title}</h1>
            <p className="editorial-note">A good night begins with a ticket.</p>
            <div className="auth-ticker" aria-label="Live venue and curated drop">
              <span>NOW BOOKING</span><strong>BLUE ROOM THEATRE</strong><span>CURATED DROP / 04</span>
            </div>
          </div>
          <FeaturedStagePass />
          <div className="edition-line"><span>LIVE EVENTS</span><span>01 / 01</span></div>
        </div>
        <section className="auth-panel" aria-label={eyebrow}>
          {children}
        </section>
      </section>
    </main>
  )
}