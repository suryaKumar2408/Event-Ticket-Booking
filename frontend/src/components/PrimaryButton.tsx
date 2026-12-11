import type { ButtonHTMLAttributes, PointerEvent } from 'react'

type PrimaryButtonProps = ButtonHTMLAttributes<HTMLButtonElement>

function addRipple(event: PointerEvent<HTMLButtonElement>) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const button = event.currentTarget
  const bounds = button.getBoundingClientRect()
  const ripple = document.createElement('span')
  ripple.className = 'pond-ripple'
  ripple.setAttribute('aria-hidden', 'true')
  ripple.style.left = `${event.clientX - bounds.left}px`
  ripple.style.top = `${event.clientY - bounds.top}px`
  button.append(ripple)
  ripple.addEventListener('animationend', () => ripple.remove(), { once: true })
}

export function PrimaryButton({ className = '', onPointerDown, ...props }: PrimaryButtonProps) {
  return (
    <button
      {...props}
      className={`primary-button ${className}`.trim()}
      onPointerDown={(event) => {
        addRipple(event)
        onPointerDown?.(event)
      }}
    />
  )
}