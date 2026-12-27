import { useEffect, useMemo, useState, type ReactNode, type FormEvent } from 'react'
import { BookOpen, ChevronLeft, ChevronRight, Search, Sparkles, AlertCircle, Loader2 } from 'lucide-react'
import {
  bibleApi, sanitizeHtml, parseReference, attribution, BIBLE_LANGUAGES, BibleError,
  type BibleVersion, type BibleIndex, type Passage,
} from '@/lib/bible'

export interface ReaderContext {
  version: BibleVersion
  passageId: string
  reference: string
  kind: 'chapter' | 'verse'
}

interface Props {
  /** YouVersion language tag to start with, e.g. "en". */
  defaultLanguage?: string
  /** Extra buttons shown next to a chapter or looked-up verse (used by the admin page). */
  extraActions?: (ctx: ReaderContext) => ReactNode
  /** Extra buttons shown next to the version picker. */
  versionActions?: (version: BibleVersion) => ReactNode
  /** Key for remembering the reader's place, so the website and admin don't share it. */
  storageKey?: string
}

const selectCls =
  'h-10 rounded-xl px-3 text-sm bg-white/[0.06] border border-violet-500/25 text-white/90 outline-none focus:border-violet-400/60 [&>option]:bg-[#0f0a1f]'

function load<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback } catch { return fallback }
}

export function BibleReader({ defaultLanguage = 'en', extraActions, versionActions, storageKey = 'bible' }: Props) {
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [defaultVersionId, setDefaultVersionId] = useState<number | null>(null)
  const [lang, setLang] = useState<string>(() => load(`${storageKey}.lang`, defaultLanguage))
  const [versions, setVersions] = useState<BibleVersion[]>([])
  const [versionId, setVersionId] = useState<number | null>(() => load(`${storageKey}.version`, null))
  const [index, setIndex] = useState<BibleIndex | null>(null)
  const [position, setPosition] = useState<{ book: string; chapter: string }>(() => load(`${storageKey}.position`, { book: 'JHN', chapter: '1' }))
  const [chapter, setChapter] = useState<Passage | null>(null)
  const [lookup, setLookup] = useState<{ passage: Passage; id: string } | null>(null)
  const [votd, setVotd] = useState<{ passage: Passage; id: string } | null>(null)
  const [query, setQuery] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [lookupError, setLookupError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const version = versions.find(v => v.id === versionId) ?? null

  useEffect(() => {
    bibleApi.config()
      .then(c => { setEnabled(c.enabled); setDefaultVersionId(c.defaultVersionId) })
      .catch(() => { setEnabled(false); setError('The Bible service could not be reached. Is the API server running?') })
  }, [])

  // Versions for the chosen language
  useEffect(() => {
    if (!enabled) return
    let live = true
    setError(null)
    bibleApi.versions(lang)
      .then(list => {
        if (!live) return
        setVersions(list)
        setVersionId(cur =>
          list.some(v => v.id === cur) ? cur
            : list.some(v => v.id === defaultVersionId) ? defaultVersionId
            : list[0]?.id ?? null)
        if (!list.length) setError('No Bible versions in this language are available for this church yet.')
      })
      .catch((e: Error) => live && setError(e.message))
    localStorage.setItem(`${storageKey}.lang`, JSON.stringify(lang))
    return () => { live = false }
  }, [enabled, lang, defaultVersionId, storageKey])

  // Books and chapters of the chosen version
  useEffect(() => {
    if (!versionId) return
    let live = true
    setIndex(null)
    bibleApi.index(versionId)
      .then(ix => {
        if (!live) return
        setIndex(ix)
        setPosition(p => {
          const book = ix.books.find(b => b.id === p.book) ?? ix.books.find(b => b.id === 'JHN') ?? ix.books[0]
          const ch = book?.chapters.find(c => c.id === p.chapter) ?? book?.chapters.find(c => /^\d+$/.test(c.id))
          return book && ch ? { book: book.id, chapter: ch.id } : p
        })
      })
      .catch((e: Error) => live && setError(e.message))
    localStorage.setItem(`${storageKey}.version`, JSON.stringify(versionId))
    return () => { live = false }
  }, [versionId, storageKey])

  // Chapter text
  useEffect(() => {
    if (!versionId || !index) return
    let live = true
    setLoading(true)
    setError(null)
    bibleApi.passage(versionId, `${position.book}.${position.chapter}`)
      .then(p => live && setChapter(p))
      .catch((e: Error) => { if (live) { setChapter(null); setError(e.message) } })
      .finally(() => live && setLoading(false))
    localStorage.setItem(`${storageKey}.position`, JSON.stringify(position))
    window.scrollTo?.({ top: 0, behavior: 'smooth' })
    return () => { live = false }
  }, [versionId, index, position, storageKey])

  // Verse of the day, in the chosen version
  useEffect(() => {
    if (!versionId) return
    let live = true
    bibleApi.verseOfTheDay()
      .then(v => bibleApi.passage(versionId, v.passage_id, 'text').then(p => live && setVotd({ passage: p, id: v.passage_id })))
      .catch(() => live && setVotd(null))
    return () => { live = false }
  }, [versionId])

  const book = index?.books.find(b => b.id === position.book)
  const chapters = useMemo(() => (book?.chapters ?? []).filter(c => /^\d+$/.test(c.id)), [book])
  const html = useMemo(() => (chapter ? sanitizeHtml(chapter.content) : ''), [chapter])

  // Previous / next chapter, crossing book boundaries
  function step(dir: -1 | 1) {
    if (!index || !book) return
    const i = chapters.findIndex(c => c.id === position.chapter)
    const next = chapters[i + dir]
    if (next) return setPosition({ book: book.id, chapter: next.id })
    const bi = index.books.findIndex(b => b.id === book.id) + dir
    const nb = index.books[bi]
    if (!nb) return
    const nbChapters = nb.chapters.filter(c => /^\d+$/.test(c.id))
    const target = dir === 1 ? nbChapters[0] : nbChapters[nbChapters.length - 1]
    if (target) setPosition({ book: nb.id, chapter: target.id })
  }

  async function onSearch(e: FormEvent) {
    e.preventDefault()
    if (!index || !versionId || !query.trim()) return
    setLookupError(null)
    const ref = parseReference(query, index.books)
    if (!ref) return setLookupError('Try a reference like "John 3:16", "Psalm 23" or "Romans 8:28-30".')
    if (!ref.hasVerse) { setLookup(null); return setPosition({ book: ref.bookId, chapter: ref.chapter }) }
    try {
      const p = await bibleApi.passage(versionId, ref.passageId, 'text')
      setLookup({ passage: p, id: ref.passageId })
    } catch (err) {
      setLookup(null)
      setLookupError(err instanceof Error ? err.message : 'That verse could not be loaded.')
    }
  }

  if (enabled === null) {
    return <div className="flex justify-center py-20 text-violet-300"><Loader2 className="animate-spin" /></div>
  }

  if (!enabled) {
    return (
      <div className="heaven-card rounded-2xl p-8 text-center max-w-xl mx-auto">
        <AlertCircle className="mx-auto mb-3 text-violet-300" />
        <p className="text-white/80 font-medium mb-1">The Bible is not available yet</p>
        <p className="text-white/50 text-sm">
          {error ?? 'The church still needs to connect its YouVersion account. Please check back soon.'}
        </p>
      </div>
    )
  }

  const card = 'heaven-card rounded-2xl'
  const btn = 'inline-flex items-center gap-1.5 h-10 px-4 rounded-xl text-sm border border-violet-500/25 bg-white/[0.04] text-white/80 hover:bg-violet-900/30 hover:border-violet-400/50 transition disabled:opacity-40'

  return (
    <div className="space-y-6">
      {/* Pickers */}
      <div className={`${card} p-4 flex flex-wrap items-center gap-3`}>
        <select aria-label="Language" className={selectCls} value={lang} onChange={e => setLang(e.target.value)}>
          {BIBLE_LANGUAGES.map(l => <option key={l.tag} value={l.tag}>{l.label}</option>)}
        </select>
        <select aria-label="Bible version" className={`${selectCls} max-w-[260px]`} value={versionId ?? ''} onChange={e => setVersionId(Number(e.target.value))} disabled={!versions.length}>
          {versions.map(v => <option key={v.id} value={v.id}>{v.localized_abbreviation || v.abbreviation} · {v.localized_title || v.title}</option>)}
        </select>
        {index && (
          <>
            <select aria-label="Book" className={selectCls} value={position.book}
              onChange={e => {
                const b = index.books.find(x => x.id === e.target.value)
                const first = b?.chapters.find(c => /^\d+$/.test(c.id))
                if (b && first) { setLookup(null); setPosition({ book: b.id, chapter: first.id }) }
              }}>
              {index.books.map(b => <option key={b.id} value={b.id}>{b.title}</option>)}
            </select>
            <select aria-label="Chapter" className={selectCls} value={position.chapter}
              onChange={e => { setLookup(null); setPosition(p => ({ ...p, chapter: e.target.value })) }}>
              {chapters.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </>
        )}
        {version && versionActions?.(version)}
        <form onSubmit={onSearch} className="flex items-center gap-2 ml-auto w-full sm:w-auto">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="John 3:16"
              className="h-10 w-full sm:w-48 rounded-xl pl-9 pr-3 text-sm bg-white/[0.06] border border-violet-500/25 text-white/90 outline-none focus:border-violet-400/60 placeholder:text-white/30" />
          </div>
          <button type="submit" className={btn} disabled={!index}>Go</button>
        </form>
      </div>

      {lookupError && <p className="text-sm text-rose-300/90 -mt-3 px-1">{lookupError}</p>}

      {/* Looked-up verse */}
      {lookup && version && (
        <div className={`${card} p-6`}>
          <div className="flex items-start justify-between gap-4 mb-3">
            <p className="text-violet-300 font-semibold">{lookup.passage.reference} <span className="text-white/40 font-normal text-sm">({version.localized_abbreviation || version.abbreviation})</span></p>
            <button className="text-white/40 hover:text-white/80 text-sm" onClick={() => setLookup(null)}>Close</button>
          </div>
          <p className="text-lg text-white/85 leading-relaxed font-serif">{lookup.passage.content}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className={btn} onClick={() => { const [b, c] = lookup.id.split('.'); setPosition({ book: b, chapter: c }); setLookup(null) }}>
              <BookOpen size={14} /> Read whole chapter
            </button>
            {extraActions?.({ version, passageId: lookup.id, reference: lookup.passage.reference, kind: 'verse' })}
          </div>
        </div>
      )}

      {/* Verse of the day */}
      {votd && version && !lookup && (
        <div className={`${card} p-6 relative overflow-hidden`}>
          <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-violet-600/20 blur-3xl pointer-events-none" />
          <p className="flex items-center gap-2 text-xs uppercase tracking-[0.3em] text-cyan-400 mb-3"><Sparkles size={13} /> Verse of the Day</p>
          <p className="text-lg text-white/85 leading-relaxed font-serif italic">“{votd.passage.content}”</p>
          <p className="text-violet-300 font-semibold mt-3">— {votd.passage.reference}</p>
          {extraActions && <div className="mt-4 flex flex-wrap gap-2">{extraActions({ version, passageId: votd.id, reference: votd.passage.reference, kind: 'verse' })}</div>}
        </div>
      )}

      {/* Chapter */}
      <div className={`${card} p-6 md:p-10`}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <h2 className="text-2xl md:text-3xl font-bold cosmic-text">{chapter?.reference ?? (book ? `${book.title} ${position.chapter}` : '')}</h2>
          <div className="flex gap-2">
            {chapter && version && extraActions?.({ version, passageId: `${position.book}.${position.chapter}`, reference: chapter.reference, kind: 'chapter' })}
            <button className={btn} onClick={() => step(-1)} aria-label="Previous chapter"><ChevronLeft size={16} /></button>
            <button className={btn} onClick={() => step(1)} aria-label="Next chapter"><ChevronRight size={16} /></button>
          </div>
        </div>

        {error && <p className="text-rose-300/90 text-sm mb-4 flex items-center gap-2"><AlertCircle size={15} />{error}</p>}
        {loading && !chapter && <div className="flex justify-center py-16 text-violet-300"><Loader2 className="animate-spin" /></div>}
        {chapter && (
          <div dir={index?.text_direction ?? 'ltr'} className={`bible-html ${loading ? 'opacity-50' : ''}`} dangerouslySetInnerHTML={{ __html: html }} />
        )}

        <div className="mt-8 pt-5 border-t border-violet-500/15 flex flex-wrap items-center justify-between gap-3">
          <button className={btn} onClick={() => step(-1)}><ChevronLeft size={16} /> Previous</button>
          <button className={btn} onClick={() => step(1)}>Next <ChevronRight size={16} /></button>
        </div>
        {version && (
          <p className="mt-6 text-xs text-white/35 leading-relaxed">
            {attribution(version) || `${version.title}.`} Scripture provided by YouVersion.
          </p>
        )}
      </div>
    </div>
  )
}

export { BibleError }
