// Client for the admin API (server/routes/admin.js).

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message) }
}

let onUnauthorized: () => void = () => {}
export const setUnauthorizedHandler = (fn: () => void) => { onUnauthorized = fn }

export async function api<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const isForm = init.body instanceof FormData
  const res = await fetch(`/api/admin${path}`, {
    credentials: 'same-origin',
    ...init,
    headers: {
      'X-Admin-Request': '1',
      ...(init.body && !isForm ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers || {}),
    },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/')) onUnauthorized()
    throw new ApiError(data.error || 'Something went wrong.', res.status)
  }
  return data as T
}

export const send = (method: string, path: string, body?: unknown) =>
  api(path, { method, body: body === undefined ? undefined : JSON.stringify(body) })

// ── Types ────────────────────────────────────────────────────────────────────
export interface AuthStatus { configured: boolean; ready: boolean; authenticated: boolean; email: string | null }

export interface Site {
  name: string; address: string; phone: string; email: string
  facebook: string; instagram: string; youtube: string
  serviceTimes: string[]; about: string; bibleVersionId: number | null
}

export interface Message {
  id: string; type: 'contact' | 'prayer'; name: string | null; email: string | null
  message: string; read: boolean; createdAt: string
}

export interface Note {
  id: string; title: string; content: string; pinned: boolean; tags: string[]
  createdAt: string; updatedAt: string
}

export interface DriveItem { name: string; type: 'file' | 'folder'; size: number | null; modified: string }
export interface DriveListing { path: string; items: DriveItem[]; usedBytes: number }

export interface Stats {
  unreadContact: number; unreadPrayer: number; totalMessages: number
  notes: number; files: number; recent: Message[]
}

export const formatBytes = (n: number) => {
  if (n < 1024) return `${n} B`
  const u = ['KB', 'MB', 'GB']; let i = -1
  do { n /= 1024; i++ } while (n >= 1024 && i < u.length - 1)
  return `${n.toFixed(n < 10 ? 1 : 0)} ${u[i]}`
}

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
