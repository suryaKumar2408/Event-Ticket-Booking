import { createContext } from 'react'

export type FlashlightContextValue = {
  enabled: boolean
  reducedMotion: boolean
  toggle: () => void
}

export const FlashlightContext = createContext<FlashlightContextValue | null>(null)