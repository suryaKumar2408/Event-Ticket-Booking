import { expect, test } from '@playwright/test'

test('registers, searches, books, cancels, and restores event availability', async ({ page }) => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const email = `ticket-flow-${suffix}@example.test`
  const screenshotDirectory = 'test-results/visual-checks'

  await page.emulateMedia({ reducedMotion: 'reduce' })

  async function expectNoHorizontalOverflow(width: number) {
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }

  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  await expectNoHorizontalOverflow(1280)
  const desktopNavWidth = await page.locator('.site-masthead').evaluate((nav) => nav.getBoundingClientRect().width)
  expect(desktopNavWidth).toBeLessThanOrEqual(1160)
  await page.screenshot({ path: `${screenshotDirectory}/login-desktop.png`, fullPage: true })

  await page.setViewportSize({ width: 360, height: 800 })
  await expectNoHorizontalOverflow(360)
  await page.screenshot({ path: `${screenshotDirectory}/login-mobile.png`, fullPage: true })

  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/register')
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible()
  await expectNoHorizontalOverflow(1280)
  await page.screenshot({ path: `${screenshotDirectory}/register-desktop.png`, fullPage: true })
  await page.setViewportSize({ width: 360, height: 800 })
  await expectNoHorizontalOverflow(360)
  await expect(page.getByRole('button', { name: 'Create account' })).toBeVisible()
  await page.screenshot({ path: `${screenshotDirectory}/register-mobile.png`, fullPage: true })
  await page.getByRole('button', { name: 'Create account' }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${screenshotDirectory}/register-mobile-form.png` })
  await page.setViewportSize({ width: 1280, height: 900 })

  await page.getByLabel('Full name').fill('Ticket Flow Guest')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill('local-e2e-password-123')
  await page.getByRole('button', { name: 'Create account' }).click()

  await expect(page).toHaveURL('/')
  await page.getByLabel('Name').fill('Harbor Lights Live')
  await page.getByRole('button', { name: 'Apply filters' }).click()

  const event = page.getByRole('article', { name: 'Harbor Lights Live' })
  await expect(event).toBeVisible()
  await expect(page.getByRole('region', { name: 'Upcoming events' })).toHaveAttribute('aria-busy', 'false')
  await expectNoHorizontalOverflow(1280)
  const artworkPath = await event.getAttribute('data-ticket-art')
  expect(artworkPath).toMatch(/^\/events\/(concert|conference|sports|theater)\.svg$/)
  const artworkPaths = ['/events/concert.svg', '/events/conference.svg', '/events/sports.svg', '/events/theater.svg']
  const artworkResponses = await Promise.all(
    artworkPaths.map((path) => page.request.get(new URL(path, page.url()).toString())),
  )
  expect(artworkResponses.every((response) => response.ok())).toBe(true)
  const ticketSurface = await event.evaluate((card) => {
    const main = card.querySelector('.event-ticket-main')
    const stub = card.querySelector('.event-ticket-stub')
    const cardStyle = getComputedStyle(card)
    return {
      clipPath: cardStyle.clipPath,
      maskImage: cardStyle.maskImage || cardStyle.webkitMaskImage,
      artwork: main ? getComputedStyle(main, '::before').backgroundImage : '',
      seam: stub ? getComputedStyle(stub).borderLeftStyle : '',
    }
  })
  expect(ticketSurface.clipPath).toContain('polygon')
  expect(ticketSurface.maskImage).toContain('radial-gradient')
  expect(ticketSurface.artwork).toContain(artworkPath!.split('/').pop()!)
  expect(ticketSurface.seam).toBe('dashed')
  await page.screenshot({ path: `${screenshotDirectory}/events-desktop.png`, fullPage: true })
  const desktopBarcodeClear = await event.evaluate((card) => {
    const barcode = card.querySelector('.ticket-stub-barcode')?.getBoundingClientRect()
    const controls = card.querySelector('.booking-controls')?.getBoundingClientRect()
    const price = card.querySelector('.event-stub-heading')?.getBoundingClientRect()
    if (!barcode || !controls || !price) return false
    const overlaps = (a: DOMRect, b: DOMRect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
    return !overlaps(barcode, controls) && !overlaps(barcode, price)
  })
  expect(desktopBarcodeClear).toBe(true)

  await page.setViewportSize({ width: 360, height: 800 })
  await expectNoHorizontalOverflow(360)
  const mobileTicketSeam = await event.evaluate((card) => {
    const stub = card.querySelector('.event-ticket-stub')
    const cardStyle = getComputedStyle(card)
    return {
      maskImage: cardStyle.maskImage || cardStyle.webkitMaskImage,
      seam: stub ? getComputedStyle(stub).borderTopStyle : '',
    }
  })
  expect(mobileTicketSeam.maskImage).toContain('radial-gradient')
  expect(mobileTicketSeam.seam).toBe('dashed')
  await page.screenshot({ path: `${screenshotDirectory}/events-mobile.png`, fullPage: true })
  const mobileBarcodeClear = await event.evaluate((card) => {
    const barcode = card.querySelector('.ticket-stub-barcode')?.getBoundingClientRect()
    const controls = card.querySelector('.booking-controls')?.getBoundingClientRect()
    if (!barcode || !controls) return false
    return !(barcode.left < controls.right && barcode.right > controls.left && barcode.top < controls.bottom && barcode.bottom > controls.top)
  })
  expect(mobileBarcodeClear).toBe(true)
  await page.setViewportSize({ width: 1280, height: 900 })

  const initialAvailability = Number((await event.locator('.available-seats').innerText()).match(/\d+/)?.[0])
  expect(initialAvailability).toBeGreaterThan(0)
  await event.getByRole('button', { name: 'Book tickets' }).click()
  await expect(page.getByText('Booking confirmed')).toBeVisible()
  await expect(event.locator('.available-seats')).toHaveText(`${initialAvailability - 1} available`)

  await page.getByRole('link', { name: 'My Bookings' }).click()
  const booking = page.getByRole('article', { name: 'Harbor Lights Live' })
  await expect(booking.getByText('Confirmed')).toBeVisible()
  await expectNoHorizontalOverflow(1280)
  await page.locator('.toast-dismiss').evaluateAll((buttons) => buttons.forEach((button) => button.click()))
  await page.screenshot({ path: `${screenshotDirectory}/bookings-desktop.png`, fullPage: true })
  await booking.getByRole('button', { name: 'Cancel booking' }).click()
  await page.getByRole('button', { name: 'Confirm cancellation' }).click()
  await expect(booking.getByText('Cancelled')).toBeVisible()
  await expect(booking).not.toHaveClass(/ticket-fracture/)
  await page.setViewportSize({ width: 360, height: 800 })
  await expectNoHorizontalOverflow(360)
  await page.locator('.toast-dismiss').evaluateAll((buttons) => buttons.forEach((button) => button.click()))
  await page.screenshot({ path: `${screenshotDirectory}/bookings-mobile.png`, fullPage: true })
  await page.setViewportSize({ width: 1280, height: 900 })

  await page.getByRole('link', { name: 'Events' }).click()
  await page.getByLabel('Name').fill('Harbor Lights Live')
  await page.getByRole('button', { name: 'Apply filters' }).click()
  await expect(page.getByRole('article', { name: 'Harbor Lights Live' }).locator('.available-seats'))
    .toHaveText(`${initialAvailability} available`)
})