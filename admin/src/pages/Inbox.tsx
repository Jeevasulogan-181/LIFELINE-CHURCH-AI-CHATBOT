import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Mail, Heart, Trash2, Check, Undo2, Inbox as InboxIcon, Reply } from 'lucide-react'
import { api, send, formatDate, type Message } from '../api'
import { PageHeader, Panel, Btn, Spinner, Empty } from '../components/ui'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'

const tabs = [
  { key: '', label: 'All' },
  { key: 'contact', label: 'Messages' },
  { key: 'prayer', label: 'Prayer requests' },
] as const

export function Inbox() {
  const [params, setParams] = useSearchParams()
  const type = params.get('type') || ''
  const [items, setItems] = useState<Message[] | null>(null)
  const { toast } = useToast()

  useEffect(() => {
    setItems(null)
    api<Message[]>(`/messages${type ? `?type=${type}` : ''}`).then(setItems)
      .catch(e => toast({ title: 'Could not load inbox', description: e.message, variant: 'destructive' }))
  }, [type, toast])

  async function setRead(m: Message, read: boolean) {
    const updated = await send('PATCH', `/messages/${m.id}`, { read }) as Message
    setItems(list => list?.map(x => (x.id === m.id ? updated : x)) ?? null)
  }

  async function remove(m: Message) {
    if (!confirm(`Delete this ${m.type === 'prayer' ? 'prayer request' : 'message'} from ${m.name || 'Anonymous'}? This cannot be undone.`)) return
    await send('DELETE', `/messages/${m.id}`)
    setItems(list => list?.filter(x => x.id !== m.id) ?? null)
  }

  return (
    <>
      <PageHeader title="Inbox" description="Messages and prayer requests sent from the website's Contact page." />
      <div className="flex gap-2 mb-5">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setParams(t.key ? { type: t.key } : {})}
            className={cn('h-9 px-4 rounded-full text-sm border transition',
              type === t.key ? 'bg-violet-600/30 border-violet-400/40 text-white' : 'border-violet-500/20 text-white/60 hover:text-white')}>
            {t.label}
          </button>
        ))}
      </div>

      {!items ? <Spinner /> : items.length === 0 ? (
        <Panel><Empty icon={<InboxIcon size={20} />} title="The inbox is empty">New messages from the website will appear here.</Empty></Panel>
      ) : (
        <div className="space-y-3">
          {items.map(m => (
            <Panel key={m.id} className={cn('p-5', !m.read && 'border-cyan-400/30')}>
              <div className="flex flex-wrap items-start gap-3 justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center', m.type === 'prayer' ? 'bg-rose-500/15 text-rose-300' : 'bg-cyan-500/15 text-cyan-300')}>
                    {m.type === 'prayer' ? <Heart size={16} /> : <Mail size={16} />}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white">
                      {m.name || 'Anonymous'} {!m.read && <span className="ml-2 text-[10px] uppercase tracking-wider text-cyan-300 bg-cyan-500/15 px-1.5 py-0.5 rounded">New</span>}
                    </p>
                    <p className="text-xs text-white/40">{m.type === 'prayer' ? 'Prayer request' : m.email} · {formatDate(m.createdAt)}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  {m.email && (
                    <a href={`mailto:${m.email}?subject=${encodeURIComponent('Re: your message to Lifeline Church')}`}
                      className="inline-flex items-center gap-1.5 h-8 px-3 text-xs rounded-xl border border-violet-500/25 bg-white/[0.04] text-white/80 hover:bg-violet-900/30">
                      <Reply size={13} />Reply
                    </a>
                  )}
                  <Btn size="sm" onClick={() => setRead(m, !m.read)}>{m.read ? <><Undo2 size={13} />Mark unread</> : <><Check size={13} />Mark read</>}</Btn>
                  <Btn size="sm" variant="danger" onClick={() => remove(m)} aria-label="Delete"><Trash2 size={13} /></Btn>
                </div>
              </div>
              <p className="text-sm text-white/75 whitespace-pre-wrap leading-relaxed">{m.message}</p>
            </Panel>
          ))}
        </div>
      )}
    </>
  )
}
