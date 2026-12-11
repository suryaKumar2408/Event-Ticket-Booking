import { expect, test } from '@playwright/test'

test('registers, searches, books, cancels, and restores event availability', async ({ page }) => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const email = `ticket-flow-${suffix}@example.test`

  await page.goto('/register')
  await page.getByLabel('Full name').fill('Ticket Flow Guest')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill('local-e2e-password-123')
  await page.getByRole('button', { name: 'Create account' }).click()

  await expect(page).toHaveURL('/')
  await page.getByLabel('Name').fill('Harbor Lights Live')
  await page.getByRole('button', { name: 'Apply filters' }).click()

  const event = page.getByRole('article', { name: 'Harbor Lights Live' })
  await expect(event).toBeVisible()
  const initialAvailability = Number((await event.locator('.available-seats').innerText()).match(/\d+/)?.[0])
  expect(initialAvailability).toBeGreaterThan(0)
  await event.getByRole('button', { name: 'Book tickets' }).click()
  await expect(page.getByText('Booking confirmed')).toBeVisible()
  await expect(event.locator('.available-seats')).toHaveText(`${initialAvailability - 1} available`)

  await page.getByRole('link', { name: 'My Bookings' }).click()
  const booking = page.getByRole('article', { name: 'Harbor Lights Live' })
  await expect(booking.getByText('Confirmed')).toBeVisible()
  await booking.getByRole('button', { name: 'Cancel booking' }).click()
  await page.getByRole('button', { name: 'Confirm cancellation' }).click()
  await expect(booking.getByText('Cancelled')).toBeVisible()

  await page.getByRole('link', { name: 'Events' }).click()
  await page.getByLabel('Name').fill('Harbor Lights Live')
  await page.getByRole('button', { name: 'Apply filters' }).click()
  await expect(page.getByRole('article', { name: 'Harbor Lights Live' }).locator('.available-seats'))
    .toHaveText(`${initialAvailability} available`)
})