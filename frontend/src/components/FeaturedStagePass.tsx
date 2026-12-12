import { useState, type CSSProperties, type PointerEvent } from 'react'

export function FeaturedStagePass() {
  const [pointerStyle, setPointerStyle] = useState<CSSProperties>({})

  function trackPointer(event: PointerEvent<HTMLElement>) {
    const bounds = event.currentTarget.getBoundingClientRect()
    const horizontal = (event.clientX - bounds.left) / bounds.width
    const vertical = (event.clientY - bounds.top) / bounds.height
    setPointerStyle({
      '--mx': `${event.clientX - bounds.left}px`,
      '--my': `${event.clientY - bounds.top}px`,
      '--tilt-x': `${(0.5 - vertical) * 5}deg`,
      '--tilt-y': `${(horizontal - 0.5) * 7}deg`,
    } as CSSProperties)
  }

  function resetPointer() {
    setPointerStyle({ '--tilt-x': '0deg', '--tilt-y': '0deg' } as CSSProperties)
  }

  return (
    <article
      aria-label="Ticket preview"
      className="featured-stage-pass"
      onPointerMove={trackPointer}
      onPointerLeave={resetPointer}
      style={pointerStyle}
    >
      <span className="pass-stack-layer pass-stack-layer-back" aria-hidden="true" />
      <span className="pass-stack-layer pass-stack-layer-front" aria-hidden="true" />
      <div className="featured-pass-heading">
          <span>TICKET PREVIEW</span>
          <span className="pass-perforated-code">EVENT DETAILS</span>
      </div>
      <div className="featured-pass-content">
        <p className="featured-pass-eyebrow">TICKET DETAILS</p>
        <h2>Your event ticket</h2>
        <p>Event details appear here after booking.</p>
      </div>
      <div className="featured-pass-stub">
        <div>
          <span>ADMIT ONE</span>
          <strong>Ticket details</strong>
        </div>
        <div className="featured-barcode-column" aria-hidden="true">
          <span className="featured-barcode" />
          <span className="featured-serial tabular-data">BOOKING ID</span>
        </div>
      </div>
    </article>
  )
}