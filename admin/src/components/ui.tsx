// Small building blocks shared by the admin pages.
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold cosmic-text">{title}</h1>
        {description && <p className="text-white/50 text-sm mt-1.5 max-w-2xl">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  )
}

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('rounded-2xl border border-violet-500/15 bg-white/[0.03] backdrop-blur-sm', className)}>{children}</div>
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger'; loading?: boolean; size?: 'sm' | 'md' }
export function Btn({ variant = 'ghost', loading, size = 'md', className, children, disabled, ...rest }: BtnProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-xl font-medium transition disabled:opacity-40 disabled:cursor-not-allowed',
        size === 'sm' ? 'h-8 px-3 text-xs' : 'h-10 px-4 text-sm',
        variant === 'primary' && 'cosmic-button text-white',
        variant === 'ghost' && 'border border-violet-500/25 bg-white/[0.04] text-white/80 hover:bg-violet-900/30 hover:border-violet-400/50',
        variant === 'danger' && 'border border-rose-500/30 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20',
        className,
      )}
    >
      {loading && <Loader2 size={14} className="animate-spin" />}
      {children}
    </button>
  )
}

const field = 'w-full rounded-xl px-3 text-sm bg-white/[0.06] border border-violet-500/20 text-white/90 outline-none focus:border-violet-400/60 placeholder:text-white/30'

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(field, 'h-10', props.className)} />
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn(field, 'py-2.5 resize-y leading-relaxed', props.className)} />
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm text-white/70">{label}</span>
      {children}
      {hint && <span className="block text-xs text-white/40">{hint}</span>}
    </label>
  )
}

export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="text-center py-16 px-6">
      <div className="mx-auto mb-3 w-12 h-12 rounded-2xl flex items-center justify-center bg-violet-500/10 text-violet-300">{icon}</div>
      <p className="text-white/80 font-medium">{title}</p>
      {children && <div className="text-white/45 text-sm mt-1">{children}</div>}
    </div>
  )
}

export function Spinner() {
  return <div className="flex justify-center py-16 text-violet-300"><Loader2 className="animate-spin" /></div>
}
