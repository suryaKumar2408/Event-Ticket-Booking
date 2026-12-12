import { useEffect, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { FlashlightContext } from './flashlight-context'

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

export function FlashlightProvider({ children }: { children: ReactNode }) {
  const location = useLocation()
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion)
  const [enabled, setEnabled] = useState(() =>
    (location.pathname === '/login' || location.pathname === '/register') && !prefersReducedMotion(),
  )

  useEffect(() => {
    const mediaQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mediaQuery) return
    const updateMotionPreference = () => {
      setReducedMotion(mediaQuery.matches)
      if (mediaQuery.matches) setEnabled(false)
    }
    mediaQuery.addEventListener('change', updateMotionPreference)
    return () => mediaQuery.removeEventListener('change', updateMotionPreference)
  }, [])

  useEffect(() => {
    if (reducedMotion || !enabled) return
    const trackPointer = (event: PointerEvent) => {
      document.documentElement.style.setProperty('--cursor-x', `${event.clientX}px`)
      document.documentElement.style.setProperty('--cursor-y', `${event.clientY}px`)
    }
    window.addEventListener('pointermove', trackPointer, { passive: true })
    return () => window.removeEventListener('pointermove', trackPointer)
  }, [enabled, reducedMotion])

  return (
    <FlashlightContext.Provider value={{ enabled: enabled && !reducedMotion, reducedMotion, toggle: () => setEnabled((current) => !current) }}>
      {children}
      {enabled && !reducedMotion && (
        <>
          <div className="flashlight-overlay" aria-hidden="true" />
          <div className="flashlight-corona" aria-hidden="true" />
        </>
      )}
    </FlashlightContext.Provider>
  )
}