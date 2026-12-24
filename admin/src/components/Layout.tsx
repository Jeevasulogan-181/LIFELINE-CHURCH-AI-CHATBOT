import { useState, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { LayoutDashboard, Globe, Inbox, BookOpen, StickyNote, HardDrive, UserCog, LogOut, Menu, X, ExternalLink } from 'lucide-react'
import { cn } from '@/lib/utils'

const nav = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/website', label: 'Website', icon: Globe },
  { to: '/inbox', label: 'Inbox', icon: Inbox },
  { to: '/bible', label: 'Bible', icon: BookOpen },
  { to: '/notes', label: 'Notes', icon: StickyNote },
  { to: '/drive', label: 'Drive', icon: HardDrive },
  { to: '/account', label: 'Account', icon: UserCog },
]

export const WEBSITE_URL = import.meta.env.VITE_WEBSITE_URL || 'http://localhost:5173'

export function Layout({ email, onSignOut, children }: { email: string; onSignOut: () => void; children: ReactNode }) {
  const [open, setOpen] = useState(false)

  const sidebar = (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 px-5 h-16 border-b border-violet-500/10">
        <div className="w-9 h-9 rounded-xl overflow-hidden border border-violet-500/30 bg-white shrink-0">
          <img src="/church-logo.jpg" alt="" className="w-full h-full object-contain p-0.5" />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-semibold text-white">Lifeline Church</p>
          <p className="text-[11px] uppercase tracking-[0.2em] text-violet-300/70">Admin</p>
        </div>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {nav.map(item => (
          <NavLink key={item.to} to={item.to} end={item.end} onClick={() => setOpen(false)}
            className={({ isActive }) => cn(
              'flex items-center gap-3 rounded-xl px-3 h-10 text-sm transition',
              isActive ? 'bg-violet-600/25 text-white border border-violet-500/30' : 'text-white/60 hover:text-white hover:bg-white/[0.04] border border-transparent',
            )}>
            <item.icon size={17} />{item.label}
          </NavLink>
        ))}
        <a href={WEBSITE_URL} target="_blank" rel="noreferrer"
          className="flex items-center gap-3 rounded-xl px-3 h-10 text-sm text-white/60 hover:text-white hover:bg-white/[0.04]">
          <ExternalLink size={17} />View website
        </a>
      </nav>
      <div className="p-3 border-t border-violet-500/10">
        <p className="px-3 text-xs text-white/40 truncate mb-2" title={email}>{email}</p>
        <button onClick={onSignOut} className="w-full flex items-center gap-3 rounded-xl px-3 h-10 text-sm text-white/60 hover:text-rose-200 hover:bg-rose-500/10">
          <LogOut size={17} />Sign out
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex">
      <aside className="hidden lg:block w-64 shrink-0 border-r border-violet-500/10 bg-[#060716]/80 backdrop-blur sticky top-0 h-screen">{sidebar}</aside>

      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="w-64 bg-[#060716] border-r border-violet-500/20">{sidebar}</div>
          <button aria-label="Close menu" className="flex-1 bg-black/60" onClick={() => setOpen(false)} />
        </div>
      )}

      <div className="flex-1 min-w-0">
        <header className="lg:hidden sticky top-0 z-40 h-14 flex items-center gap-3 px-4 border-b border-violet-500/10 bg-[#060716]/90 backdrop-blur">
          <button aria-label="Open menu" onClick={() => setOpen(true)} className="text-white/80">{open ? <X /> : <Menu />}</button>
          <span className="text-sm font-semibold text-white">Lifeline Church Admin</span>
        </header>
        <main className="px-4 md:px-8 py-8 max-w-6xl mx-auto">{children}</main>
      </div>
    </div>
  )
}
