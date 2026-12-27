import { useCallback, useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { Toaster } from '@/components/ui/toaster'
import { api, send, setUnauthorizedHandler, type AuthStatus } from './api'
import { Layout } from './components/Layout'
import { Login } from './pages/Login'
import { Dashboard } from './pages/Dashboard'
import { Website } from './pages/Website'
import { Inbox } from './pages/Inbox'
import { Bible } from './pages/Bible'
import { Notes } from './pages/Notes'
import { Drive } from './pages/Drive'
import { Account } from './pages/Account'

export default function App() {
  const [status, setStatus] = useState<AuthStatus | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(() => {
    api<AuthStatus>('/auth/status').then(s => { setStatus(s); setError(null) })
      .catch(() => setError('The API server is not reachable. Start it with "npm run dev" in the server folder.'))
  }, [])

  useEffect(() => {
    refresh()
    setUnauthorizedHandler(refresh) // session expired mid-use → back to sign-in
  }, [refresh])

  async function signOut() {
    await send('POST', '/auth/logout').catch(() => {})
    refresh()
  }

  return (
    <BrowserRouter>
      <div className="min-h-screen font-sans text-white" style={{
        background:
          'radial-gradient(ellipse 120% 80% at 50% -20%, rgba(76,29,149,0.28) 0%, transparent 60%),' +
          'radial-gradient(ellipse 70% 50% at 110% 70%, rgba(8,145,178,0.12) 0%, transparent 50%),' +
          'linear-gradient(180deg, #03050f 0%, #060c1e 50%, #08102a 100%)',
        backgroundAttachment: 'fixed',
      }}>
        {error ? (
          <div className="min-h-screen flex items-center justify-center p-6 text-center">
            <div><p className="text-rose-300 mb-4">{error}</p><button className="text-violet-300 underline" onClick={refresh}>Try again</button></div>
          </div>
        ) : !status ? (
          <div className="min-h-screen flex items-center justify-center text-violet-300"><Loader2 className="animate-spin" /></div>
        ) : !status.authenticated || !status.email ? (
          <Login key={String(status.ready)} status={status} onSignedIn={refresh} />
        ) : (
          <Layout email={status.email} onSignOut={signOut}>
            <Routes>
              <Route path="/" element={<Dashboard email={status.email} />} />
              <Route path="/website" element={<Website />} />
              <Route path="/inbox" element={<Inbox />} />
              <Route path="/bible" element={<Bible />} />
              <Route path="/notes" element={<Notes />} />
              <Route path="/drive" element={<Drive />} />
              <Route path="/account" element={<Account email={status.email} />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        )}
        <Toaster />
      </div>
    </BrowserRouter>
  )
}
