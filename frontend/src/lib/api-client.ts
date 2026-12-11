export type ApiErrorPayload = {
  code: string
  message: string
  details: unknown
}

export class ApiError extends Error {
  status: number
  code: string
  details: unknown

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message)
    this.name = 'ApiError'
    this.status = status
    this.code = payload.code
    this.details = payload.details
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
}

const apiBaseUrl = import.meta.env.VITE_API_URL ?? '/api'

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' })
  const token = localStorage.getItem('event-ticketing-token')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  if (options.body !== undefined) headers.set('Content-Type', 'application/json')

  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })

  const payload = response.status === 204 ? null : await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 401) {
      window.dispatchEvent(new Event('auth:unauthorized'))
    }
    const error = payload?.error
    throw new ApiError(response.status, {
      code: error?.code ?? 'REQUEST_FAILED',
      message: error?.message ?? 'The request could not be completed.',
      details: error?.details ?? null,
    })
  }

  return payload as T
}

export const apiClient = {
  get: <T = unknown>(path: string) => request<T>(path),
  post: <T = unknown>(path: string, body: unknown) =>
    request<T>(path, { method: 'POST', body }),
  put: <T = unknown>(path: string, body: unknown) =>
    request<T>(path, { method: 'PUT', body }),
  delete: (path: string) => request<null>(path, { method: 'DELETE' }),
}