import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Search, Pin, PinOff, Trash2, StickyNote, Check, Loader2 } from 'lucide-react'
import { api, send, type Note } from '../api'
import { PageHeader, Panel, Btn, TextInput, Spinner, Empty } from '../components/ui'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'

const ago = (iso: string) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

export function Notes() {
  const [notes, setNotes] = useState<Note[] | null>(null)
  const [params, setParams] = useSearchParams()
  const selectedId = params.get('id')
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<Note | null>(null)
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'dirty'>('saved')
  const timer = useRef<number | undefined>(undefined)
  const { toast } = useToast()

  useEffect(() => {
    api<Note[]>('/notes').then(setNotes).catch(e => toast({ title: 'Could not load notes', description: e.message, variant: 'destructive' }))
  }, [toast])

  // Open the selected note (or the first one) in the editor
  useEffect(() => {
    if (!notes) return
    const n = notes.find(x => x.id === selectedId) ?? null
    setDraft(d => (d?.id === n?.id ? d : n))
  }, [notes, selectedId])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = notes ?? []
    return q ? list.filter(n => `${n.title} ${n.content} ${n.tags.join(' ')}`.toLowerCase().includes(q)) : list
  }, [notes, query])

  async function persist(n: Note) {
    setSaveState('saving')
    try {
      const saved = await send('PUT', `/notes/${n.id}`, { title: n.title, content: n.content, pinned: n.pinned, tags: n.tags }) as Note
      setNotes(list => list?.map(x => (x.id === saved.id ? saved : x)) ?? null)
      setSaveState('saved')
    } catch (e) {
      setSaveState('dirty')
      toast({ title: 'Could not save note', description: (e as Error).message, variant: 'destructive' })
    }
  }

  // Autosave 700 ms after typing stops
  function edit(patch: Partial<Note>) {
    if (!draft) return
    const next = { ...draft, ...patch }
    setDraft(next)
    setSaveState('dirty')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => persist(next), 700)
  }

  async function create() {
    const n = await send('POST', '/notes', { title: '', content: '' }) as Note
    setNotes(list => [n, ...(list ?? [])])
    setParams({ id: n.id })
  }

  async function togglePin(n: Note) {
    const saved = await send('PUT', `/notes/${n.id}`, { pinned: !n.pinned }) as Note
    setNotes(list => [...(list ?? []).map(x => (x.id === saved.id ? saved : x))].sort((a, b) => (+b.pinned - +a.pinned) || b.updatedAt.localeCompare(a.updatedAt)))
    if (draft?.id === n.id) setDraft(d => (d ? { ...d, pinned: saved.pinned } : d))
  }

  async function remove(n: Note) {
    if (!confirm(`Delete the note "${n.title || 'Untitled'}"? This cannot be undone.`)) return
    window.clearTimeout(timer.current)
    await send('DELETE', `/notes/${n.id}`)
    setNotes(list => list?.filter(x => x.id !== n.id) ?? null)
    setParams({})
  }

  if (!notes) return <Spinner />

  return (
    <>
      <PageHeader title="Notes" description="Sermon outlines, meeting notes, prayer lists. Notes save automatically.">
        <Btn variant="primary" onClick={create}><Plus size={15} />New note</Btn>
      </PageHeader>

      <div className="grid md:grid-cols-[300px_1fr] gap-5 items-start">
        <Panel className="p-3">
          <div className="relative mb-3">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
            <TextInput value={query} onChange={e => setQuery(e.target.value)} placeholder="Search notes" className="pl-9" />
          </div>
          {filtered.length === 0 ? (
            <p className="text-sm text-white/40 px-2 py-6 text-center">{notes.length ? 'No notes match your search.' : 'No notes yet.'}</p>
          ) : (
            <ul className="space-y-1 max-h-[65vh] overflow-y-auto">
              {filtered.map(n => (
                <li key={n.id}>
                  <button onClick={() => setParams({ id: n.id })}
                    className={cn('w-full text-left rounded-xl px-3 py-2.5 transition border',
                      n.id === draft?.id ? 'bg-violet-600/20 border-violet-500/30' : 'border-transparent hover:bg-white/[0.04]')}>
                    <p className="text-sm font-medium text-white/90 truncate flex items-center gap-1.5">
                      {n.pinned && <Pin size={12} className="text-amber-300 shrink-0" />}{n.title || 'Untitled'}
                    </p>
                    <p className="text-xs text-white/40 truncate">{ago(n.updatedAt)} · {n.content.slice(0, 60) || 'Empty note'}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel className="min-h-[60vh]">
          {!draft ? (
            <Empty icon={<StickyNote size={20} />} title={notes.length ? 'Choose a note' : 'No notes yet'}>
              {notes.length ? 'Pick a note on the left to read or edit it.' : <>Click <b>New note</b> to write your first one, or save a verse from the Bible page.</>}
            </Empty>
          ) : (
            <div className="flex flex-col h-full">
              <div className="flex items-center gap-2 px-5 py-3 border-b border-violet-500/10">
                <span className="text-xs text-white/40 flex items-center gap-1.5 mr-auto">
                  {saveState === 'saving' ? <><Loader2 size={12} className="animate-spin" />Saving…</> : saveState === 'dirty' ? 'Unsaved changes' : <><Check size={12} />Saved</>}
                </span>
                <Btn size="sm" onClick={() => togglePin(draft)}>{draft.pinned ? <><PinOff size={13} />Unpin</> : <><Pin size={13} />Pin</>}</Btn>
                <Btn size="sm" variant="danger" onClick={() => remove(draft)} aria-label="Delete note"><Trash2 size={13} /></Btn>
              </div>
              <div className="p-5 space-y-3 flex-1 flex flex-col">
                <input value={draft.title} onChange={e => edit({ title: e.target.value })} placeholder="Title"
                  className="w-full bg-transparent text-xl font-semibold text-white outline-none placeholder:text-white/25" maxLength={200} />
                <input value={draft.tags.join(', ')} onChange={e => edit({ tags: e.target.value.split(',').map(t => t.trim()).filter(Boolean) })}
                  placeholder="Tags, separated by commas" className="w-full bg-transparent text-xs text-violet-300 outline-none placeholder:text-white/25" />
                <textarea value={draft.content} onChange={e => edit({ content: e.target.value })} placeholder="Start writing…"
                  className="w-full flex-1 min-h-[45vh] bg-transparent text-sm leading-relaxed text-white/85 outline-none resize-none placeholder:text-white/25" />
              </div>
            </div>
          )}
        </Panel>
      </div>
    </>
  )
}
