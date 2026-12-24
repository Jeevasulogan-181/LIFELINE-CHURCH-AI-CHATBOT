// Calls to the Lifeline Church API server (see server/). In development, Vite
// forwards /api/* to it.

export interface SiteInfo {
  name: string
  address: string
  phone: string
  email: string
  facebook: string
  instagram: string
  youtube: string
  serviceTimes: string[]
  bibleVersionId: number | null
}

export const DEFAULT_SITE: SiteInfo = {
  name: 'Lifeline Church',
  address: '123 Church Street, City, State, Country',
  phone: '+1 234 567 890',
  email: 'info@lifelinechurch.org',
  facebook: '#',
  instagram: '#',
  youtube: '#',
  serviceTimes: [
    'Sunday English Service: 9:00 AM',
    'Sunday Tamil Service: 11:00 AM',
    'Bible Study: Wednesday 7:30 PM',
  ],
  bibleVersionId: null,
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.')
  return data as T
}

export const getSite = () => request<SiteInfo>('/api/site')

export function postContact(data: { name: string; email: string; message: string }) {
  return request<{ success: boolean }>('/api/contact', { method: 'POST', body: JSON.stringify(data) })
}

export function postPrayer(data: { name?: string; request: string }) {
  return request<{ success: boolean }>('/api/prayer', { method: 'POST', body: JSON.stringify(data) })
}
