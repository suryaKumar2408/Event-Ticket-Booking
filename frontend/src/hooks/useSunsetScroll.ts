import { useEffect } from 'react'

export function useSunsetScroll() {
  useEffect(() => {
    const updateDepth = () => {
      const maximumScroll = document.documentElement.scrollHeight - window.innerHeight
      const progress = maximumScroll > 0 ? Math.min(window.scrollY / maximumScroll, 1) : 0
      document.documentElement.style.setProperty('--sunset-depth', `${(progress * 8).toFixed(2)}%`)
      document.documentElement.style.setProperty('--scroll-progress', progress.toFixed(3))
    }

    updateDepth()
    window.addEventListener('scroll', updateDepth, { passive: true })
    return () => {
      window.removeEventListener('scroll', updateDepth)
      document.documentElement.style.removeProperty('--sunset-depth')
      document.documentElement.style.removeProperty('--scroll-progress')
    }
  }, [])
}