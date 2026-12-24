// Client for the server's YouVersion proxy (server/routes/bible.js).

export interface BibleVersion {
  id: number
  abbreviation: string
  localized_abbreviation?: string
  title: string
  localized_title?: string
  language_tag: string
  copyright?: string | null
  promotional_content?: string | null
  info?: string | null
}

export interface BibleChapterRef { id: string; passage_id: string; title: string }
export interface BibleBook {
  id: string
  title: string
  full_title?: string
  abbreviation?: string
  canon?: string
  chapters: BibleChapterRef[]
}
export interface BibleIndex { text_direction?: 'ltr' | 'rtl'; books: BibleBook[] }
export interface Passage { id: string; content: string; reference: string }

export class BibleError extends Error {
  constructor(message: string, public code?: string) { super(message) }
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`/api/bible${path}`)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new BibleError(data.error || 'The Bible could not be loaded.', data.code)
  return data as T
}

export const bibleApi = {
  config: () => get<{ enabled: boolean; defaultVersionId: number | null }>('/config'),
  versions: (lang: string) => get<{ data: BibleVersion[] }>(`/versions?lang=${encodeURIComponent(lang)}`).then(r => r.data ?? []),
  version: (id: number) => get<BibleVersion>(`/${id}`),
  index: (id: number) => get<BibleIndex>(`/${id}/index`),
  passage: (id: number, passageId: string, format: 'html' | 'text' = 'html') =>
    get<Passage>(`/${id}/passages/${encodeURIComponent(passageId)}?format=${format}`),
  verseOfTheDay: () => get<{ day: number; passage_id: string }>('/votd'),
}

export const BIBLE_LANGUAGES = [
  { tag: 'en', label: 'English' },
  { tag: 'ta', label: 'தமிழ் (Tamil)' },
  { tag: 'hi', label: 'हिन्दी (Hindi)' },
  { tag: 'bn', label: 'বাংলা (Bengali)' },
  { tag: 'ms', label: 'Bahasa Melayu' },
  { tag: 'zh', label: '中文 (Chinese)' },
]

/** Removes anything that could run code from the passage HTML before showing it. */
export function sanitizeHtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html')
  doc.querySelectorAll('script,style,iframe,object,embed,link,meta,form,input,button,textarea,select').forEach(el => el.remove())
  doc.querySelectorAll('*').forEach(el => {
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase()
      const value = attr.value.trim().toLowerCase()
      if (name.startsWith('on') || name === 'style' || name === 'srcset' ||
          ((name === 'href' || name === 'src' || name === 'xlink:href') && !/^(https?:|#|\/)/.test(value))) {
        el.removeAttribute(attr.name)
      }
    }
    if (el.tagName === 'A') { el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer') }
  })
  return doc.body.firstElementChild?.innerHTML ?? ''
}

/**
 * Reads a typed reference like "John 3:16", "jn 3", "1 Cor 13:4-7" or "Psalm 23"
 * against the books of the chosen version. Returns a YouVersion passage id.
 */
export function parseReference(input: string, books: BibleBook[]): { passageId: string; bookId: string; chapter: string; hasVerse: boolean } | null {
  const m = input.trim().match(/^(.+?)\s*(\d+)(?:\s*[:.]\s*(\d+)(?:\s*-\s*(\d+))?)?$/)
  if (!m) return null
  const [, rawBook, chapter, v1, v2] = m
  const key = rawBook.toLowerCase().replace(/[\s.]/g, '')
  const norm = (s?: string) => (s || '').toLowerCase().replace(/[\s.]/g, '')
  const book =
    books.find(b => norm(b.title) === key || norm(b.abbreviation) === key || norm(b.id) === key) ||
    books.find(b => norm(b.title).startsWith(key) || norm(b.full_title).includes(key))
  if (!book || !book.chapters.some(c => c.id === chapter)) return null
  let passageId = `${book.id}.${chapter}`
  if (v1) passageId += `.${v1}${v2 && Number(v2) > Number(v1) ? `-${v2}` : ''}`
  return { passageId, bookId: book.id, chapter, hasVerse: Boolean(v1) }
}

export const attribution = (v?: BibleVersion | null) => v?.copyright || v?.promotional_content || ''
