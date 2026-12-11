import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from './api-client'
import { server } from '../test/server'

describe('API client', () => {
  it('attaches the stored JWT as a bearer token', async () => {
    let authorization: string | null = null
    localStorage.setItem('event-ticketing-token', 'test.jwt.value')
    server.use(
      http.get('*/api/events', ({ request }) => {
        authorization = request.headers.get('authorization')
        return HttpResponse.json({ events: [] })
      }),
    )

    await expect(apiClient.get('/events')).resolves.toEqual({ events: [] })

    expect(authorization).toBe('Bearer test.jwt.value')
  })

  it('notifies the auth context when a response is unauthorized', async () => {
    const onUnauthorized = vi.fn()
    window.addEventListener('auth:unauthorized', onUnauthorized)
    server.use(
      http.get('*/api/private', () =>
        HttpResponse.json(
          { error: { code: 'UNAUTHORIZED', message: 'Unauthorized', details: null } },
          { status: 401 },
        ),
      ),
    )

    try {
      await expect(apiClient.get('/private')).rejects.toMatchObject({ status: 401 })
      expect(onUnauthorized).toHaveBeenCalledOnce()
    } finally {
      window.removeEventListener('auth:unauthorized', onUnauthorized)
    }
  })
})