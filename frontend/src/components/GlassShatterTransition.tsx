import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'

const SHARD_COUNT = 16
const TRANSITION_DURATION = 650

function shardPath(row: number, column: number): string {
  const cellWidth = 100 / 4
  const cellHeight = 100 / 4
  const left = column * cellWidth
  const right = left + cellWidth
  const top = row * cellHeight
  const bottom = top + cellHeight
  const middleX = left + cellWidth / 2
  const middleY = top + cellHeight / 2
  const horizontalJitter = (row + column) % 2 === 0 ? 2.2 : -2.2
  const verticalJitter = (row * 3 + column) % 2 === 0 ? 1.8 : -1.8

  return `polygon(${left}% ${top}%, ${middleX}% ${top + horizontalJitter}%, ${right}% ${top}%, ${right + verticalJitter}% ${middleY}%, ${right}% ${bottom}%, ${middleX}% ${bottom - horizontalJitter}%, ${left}% ${bottom}%, ${left - verticalJitter}% ${middleY}%)`
}

function snapshotMarkup(element: HTMLElement): string {
  const snapshot = element.cloneNode(true) as HTMLElement
  snapshot.querySelectorAll('input, textarea, select').forEach((control) => {
    const original = element.querySelector(`#${CSS.escape(control.id)}`) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null
    if (original && 'value' in original) control.setAttribute('value', original.value)
  })
  snapshot.style.minHeight = '100vh'
  snapshot.style.width = '100%'
  snapshot.style.margin = '0'
  return snapshot.outerHTML
}

export function GlassShatterTransition({ children }: { children: ReactNode }) {
  const location = useLocation()
  const sceneRef = useRef<HTMLDivElement>(null)
  const previousMarkup = useRef<string | null>(null)
  const previousLocation = useRef<string | null>(null)
  const timeoutRef = useRef<number | null>(null)
  const scheduleRef = useRef<number | null>(null)
  const [shatteredMarkup, setShatteredMarkup] = useState<string | null>(null)

  useLayoutEffect(() => {
    const currentLocation = location.pathname
    if (previousLocation.current !== null && previousLocation.current !== currentLocation && previousMarkup.current) {
      if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        const outgoingMarkup = previousMarkup.current
        if (scheduleRef.current !== null) window.clearTimeout(scheduleRef.current)
        if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current)
        scheduleRef.current = window.setTimeout(() => {
          setShatteredMarkup(outgoingMarkup)
          timeoutRef.current = window.setTimeout(() => setShatteredMarkup(null), TRANSITION_DURATION + 260)
        }, 0)
      }
    }
    previousLocation.current = currentLocation
  }, [location.pathname])

  useEffect(() => {
    if (sceneRef.current) previousMarkup.current = snapshotMarkup(sceneRef.current)
  }, [location.pathname])

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current)
      if (scheduleRef.current !== null) window.clearTimeout(scheduleRef.current)
    }
  }, [])

  return (
    <>
      <div className="app-scene" ref={sceneRef}>
        {children}
      </div>
      {shatteredMarkup && (
        <div className="glass-shatter-overlay" data-testid="glass-shatter-overlay" data-shard-count={SHARD_COUNT} aria-hidden="true">
          {Array.from({ length: SHARD_COUNT }, (_, index) => {
            const row = Math.floor(index / 4)
            const column = index % 4
            const direction = index % 2 === 0 ? 1 : -1
            return (
              <div
                className="glass-shard"
                key={`${row}-${column}`}
                style={{
                  clipPath: shardPath(row, column),
                  '--shard-index': index,
                  '--shard-x': `${direction * (14 + (index % 4) * 9)}vw`,
                  '--shard-rotation': `${direction * (12 + index * 3)}deg`,
                } as React.CSSProperties}
                dangerouslySetInnerHTML={{ __html: shatteredMarkup }}
              />
            )
          })}
        </div>
      )}
    </>
  )
}