import { useState, type FormEvent } from 'react'
import { ShieldCheck, KeyRound } from 'lucide-react'
import { send } from '../api'
import { PageHeader, Panel, Btn, Field, TextInput } from '../components/ui'
import { useToast } from '@/hooks/use-toast'

export function Account({ email }: { email: string }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const { toast } = useToast()

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (next !== confirm) return toast({ title: 'The new passwords do not match', variant: 'destructive' })
    setBusy(true)
    try {
      await send('POST', '/account/password', { current, next })
      setCurrent(''); setNext(''); setConfirm('')
      toast({ title: 'Password changed', description: 'Any other signed-in browsers have been signed out.' })
    } catch (err) {
      toast({ title: 'Could not change password', description: (err as Error).message, variant: 'destructive' })
    } finally { setBusy(false) }
  }

  return (
    <>
      <PageHeader title="Account" description="Your admin sign-in." />
      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <Panel className="p-6 space-y-4">
          <h2 className="font-semibold text-white flex items-center gap-2"><ShieldCheck size={17} className="text-emerald-300" />Sign-in security</h2>
          <dl className="text-sm space-y-3">
            <div><dt className="text-white/40">Admin email</dt><dd className="text-white/85">{email}</dd></div>
            <div><dt className="text-white/40">Two-factor sign-in</dt><dd className="text-emerald-300">On · authenticator app</dd></div>
            <div><dt className="text-white/40">Sessions</dt><dd className="text-white/85">Sign-ins last 8 hours.</dd></div>
          </dl>
          <p className="text-xs text-white/40 leading-relaxed">
            Lost the phone with your authenticator app? On the server computer, stop the API server, run <code className="text-violet-200">npm run reset-admin</code> in
            the <code className="text-violet-200">server</code> folder, start it again, and set the account up with the new setup code it prints. Your notes, files and messages are kept.
          </p>
        </Panel>

        <Panel className="p-6">
          <form onSubmit={onSubmit} className="space-y-4">
            <h2 className="font-semibold text-white flex items-center gap-2"><KeyRound size={17} className="text-violet-300" />Change password</h2>
            <Field label="Current password"><TextInput type="password" required autoComplete="current-password" value={current} onChange={e => setCurrent(e.target.value)} /></Field>
            <Field label="New password" hint="At least 10 characters."><TextInput type="password" required minLength={10} autoComplete="new-password" value={next} onChange={e => setNext(e.target.value)} /></Field>
            <Field label="Confirm new password"><TextInput type="password" required autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} /></Field>
            <Btn variant="primary" loading={busy}>Change password</Btn>
          </form>
        </Panel>
      </div>
    </>
  )
}
