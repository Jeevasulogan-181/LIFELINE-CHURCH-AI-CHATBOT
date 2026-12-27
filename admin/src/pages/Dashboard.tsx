import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Mail, Heart, StickyNote, HardDrive, ArrowRight, Inbox } from 'lucide-react'
import { api, formatDate, type Stats } from '../api'
import { PageHeader, Panel, Spinner, Empty } from '../components/ui'

export function Dashboard({ email }: { email: string }) {
  const [stats, setStats] = useState<Stats | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => { api<Stats>('/stats').then(setStats).catch(e => setError(e.message)) }, [])

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  const tiles = stats ? [
    { label: 'New messages', value: stats.unreadContact, icon: Mail, to: '/inbox?type=contact', tone: 'from-cyan-500 to-blue-600' },
    { label: 'New prayer requests', value: stats.unreadPrayer, icon: Heart, to: '/inbox?type=prayer', tone: 'from-rose-500 to-pink-600' },
    { label: 'Notes', value: stats.notes, icon: StickyNote, to: '/notes', tone: 'from-amber-500 to-orange-600' },
    { label: 'Files in Drive', value: stats.files, icon: HardDrive, to: '/drive', tone: 'from-violet-500 to-indigo-600' },
  ] : []

  return (
    <>
      <PageHeader title={`${greeting}`} description={`Signed in as ${email}. Here's what's happening on the website.`} />
      {error && <p className="text-rose-300 text-sm mb-4">{error}</p>}
      {!stats ? <Spinner /> : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {tiles.map(t => (
              <Link key={t.label} to={t.to} className="group">
                <Panel className="p-5 h-full transition group-hover:border-violet-400/40">
                  <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${t.tone} flex items-center justify-center mb-4`}><t.icon size={18} className="text-white" /></div>
                  <p className="text-3xl font-bold text-white">{t.value}</p>
                  <p className="text-sm text-white/50 mt-1">{t.label}</p>
                </Panel>
              </Link>
            ))}
          </div>

          <Panel>
            <div className="flex items-center justify-between px-5 py-4 border-b border-violet-500/10">
              <h2 className="font-semibold text-white">Latest from the website</h2>
              <Link to="/inbox" className="text-sm text-violet-300 hover:text-violet-200 flex items-center gap-1">Open inbox <ArrowRight size={14} /></Link>
            </div>
            {stats.recent.length === 0 ? (
              <Empty icon={<Inbox size={20} />} title="Nothing yet">Messages and prayer requests from the Contact page show up here.</Empty>
            ) : (
              <ul className="divide-y divide-violet-500/10">
                {stats.recent.map(m => (
                  <li key={m.id} className="px-5 py-4 flex gap-4">
                    <span className={`mt-1 w-2 h-2 rounded-full shrink-0 ${m.read ? 'bg-white/15' : 'bg-cyan-400'}`} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-white/85">
                        <span className="font-medium">{m.name || 'Anonymous'}</span>
                        <span className="text-white/40"> · {m.type === 'prayer' ? 'Prayer request' : 'Message'} · {formatDate(m.createdAt)}</span>
                      </p>
                      <p className="text-sm text-white/50 truncate">{m.message}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </>
      )}
    </>
  )
}
