import { useState, type FormEvent, type ReactNode } from 'react'
import { ShieldCheck, KeyRound, Smartphone, AlertCircle } from 'lucide-react'
import { api, send, type AuthStatus } from '../api'
import { Btn, Field, TextInput } from '../components/ui'

type Step = 'setup' | 'setup-qr' | 'login' | 'code'

export function Login({ status, onSignedIn }: { status: AuthStatus; onSignedIn: () => void }) {
  const [step, setStep] = useState<Step>(status.ready ? 'login' : 'setup')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [setupCode, setSetupCode] = useState('')
  const [code, setCode] = useState('')
  const [qr, setQr] = useState<{ qr: string; secret: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function run(fn: () => Promise<void>) {
    setError(null); setBusy(true)
    try { await fn() } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong.') } finally { setBusy(false) }
  }

  const onSetup = (e: FormEvent) => { e.preventDefault(); run(async () => {
    if (password !== confirm) throw new Error('The two passwords do not match.')
    setQr(await api<{ qr: string; secret: string }>('/auth/setup', { method: 'POST', body: JSON.stringify({ email, password, code: setupCode }) }))
    setStep('setup-qr')
  }) }

  const onSetupVerify = (e: FormEvent) => { e.preventDefault(); run(async () => {
    await send('POST', '/auth/setup/verify', { code }); onSignedIn()
  }) }

  const onLogin = (e: FormEvent) => { e.preventDefault(); run(async () => {
    await send('POST', '/auth/login', { email, password }); setCode(''); setStep('code')
  }) }

  const onCode = (e: FormEvent) => { e.preventDefault(); run(async () => {
    await send('POST', '/auth/login/verify', { code }); onSignedIn()
  }) }

  const codeInput = (
    <TextInput autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="123 456"
      value={code} onChange={e => setCode(e.target.value.replace(/[^\d ]/g, ''))}
      className="text-center text-2xl tracking-[0.4em] h-14 font-semibold" />
  )

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 rounded-2xl overflow-hidden border border-violet-500/30 bg-white mb-4 shadow-lg shadow-violet-900/40">
            <img src="/church-logo.jpg" alt="" className="w-full h-full object-contain p-0.5" />
          </div>
          <h1 className="text-2xl font-bold cosmic-text">Lifeline Church Admin</h1>
        </div>

        <div className="rounded-2xl border border-violet-500/20 bg-[#0b0a1c]/80 backdrop-blur p-7 shadow-2xl shadow-black/50">
          {!status.configured && (
            <p className="mb-5 flex gap-2 text-sm text-amber-200/90"><AlertCircle size={16} className="shrink-0 mt-0.5" />ADMIN_EMAIL is missing from server/.env. Add it and restart the API server.</p>
          )}

          {step === 'setup' && (
            <form onSubmit={onSetup} className="space-y-4">
              <Heading icon={<ShieldCheck size={18} />} title="Create the admin account" text="This only happens once. You'll need the setup code shown in the API server's console." />
              <Field label="Admin email"><TextInput type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} /></Field>
              <Field label="Password" hint="At least 10 characters."><TextInput type="password" required minLength={10} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /></Field>
              <Field label="Confirm password"><TextInput type="password" required autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} /></Field>
              <Field label="Setup code"><TextInput required value={setupCode} onChange={e => setSetupCode(e.target.value.toUpperCase())} placeholder="8 letters and numbers" className="uppercase tracking-widest" /></Field>
              <ErrorLine error={error} />
              <Btn variant="primary" className="w-full" loading={busy}>Continue</Btn>
            </form>
          )}

          {step === 'setup-qr' && qr && (
            <form onSubmit={onSetupVerify} className="space-y-4">
              <Heading icon={<Smartphone size={18} />} title="Turn on two-factor sign-in" text="Scan this with an authenticator app such as Google Authenticator or Microsoft Authenticator, then enter the 6-digit code it shows." />
              <div className="flex justify-center"><img src={qr.qr} alt="QR code for your authenticator app" className="rounded-xl bg-white p-2 w-[200px] h-[200px]" /></div>
              <p className="text-xs text-white/45 text-center">Can't scan? Enter this key in the app:<br /><code className="text-violet-200 tracking-wider break-all">{qr.secret.match(/.{1,4}/g)?.join(' ')}</code></p>
              {codeInput}
              <ErrorLine error={error} />
              <Btn variant="primary" className="w-full" loading={busy}>Finish setup</Btn>
            </form>
          )}

          {step === 'login' && (
            <form onSubmit={onLogin} className="space-y-4">
              <Heading icon={<KeyRound size={18} />} title="Sign in" />
              <Field label="Email"><TextInput type="email" required autoFocus autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} /></Field>
              <Field label="Password"><TextInput type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} /></Field>
              <ErrorLine error={error} />
              <Btn variant="primary" className="w-full" loading={busy}>Continue</Btn>
            </form>
          )}

          {step === 'code' && (
            <form onSubmit={onCode} className="space-y-4">
              <Heading icon={<Smartphone size={18} />} title="Enter your 6-digit code" text="Open your authenticator app and enter the code for Lifeline Church Admin." />
              {codeInput}
              <ErrorLine error={error} />
              <Btn variant="primary" className="w-full" loading={busy}>Sign in</Btn>
              <button type="button" className="w-full text-xs text-white/40 hover:text-white/70" onClick={() => { setStep('login'); setError(null) }}>Back</button>
            </form>
          )}
        </div>
        <p className="text-center text-xs text-white/30 mt-6">Lost your authenticator phone? Stop the API server and run <code>npm run reset-admin</code> in the server folder.</p>
      </div>
    </div>
  )
}

function Heading({ icon, title, text }: { icon: ReactNode; title: string; text?: string }) {
  return (
    <div className="mb-2">
      <div className="flex items-center gap-2 text-white font-semibold"><span className="text-violet-300">{icon}</span>{title}</div>
      {text && <p className="text-white/50 text-sm mt-1.5 leading-relaxed">{text}</p>}
    </div>
  )
}

function ErrorLine({ error }: { error: string | null }) {
  return error ? <p className="text-sm text-rose-300 flex gap-2"><AlertCircle size={15} className="shrink-0 mt-0.5" />{error}</p> : null
}
