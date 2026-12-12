import { useContext } from 'react'
import { FlashlightContext } from '../components/flashlight-context'
import type { FlashlightContextValue } from '../components/flashlight-context'

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

export function useFlashlight(): FlashlightContextValue {
  const context = useContext(FlashlightContext)
  return context ?? { enabled: false, reducedMotion: prefersReducedMotion(), toggle: () => undefined }
}