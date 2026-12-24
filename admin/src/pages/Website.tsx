import { useEffect, useState, type FormEvent } from 'react'
import { Plus, Trash2, Save, ExternalLink } from 'lucide-react'
import { api, send, type Site } from '../api'
import { PageHeader, Panel, Btn, Field, TextInput, TextArea, Spinner } from '../components/ui'
import { WEBSITE_URL } from '../components/Layout'
import { useToast } from '@/hooks/use-toast'

export function Website() {
  const [site, setSite] = useState<Site | null>(null)
  const [saving, setSaving] = useState(false)
  const { toast } = useToast()

  useEffect(() => { api<Site>('/site').then(setSite).catch(e => toast({ title: 'Could not load settings', description: e.message, variant: 'destructive' })) }, [toast])

  if (!site) return <Spinner />
  const set = <K extends keyof Site>(k: K, v: Site[K]) => setSite({ ...site, [k]: v })

  async function onSave(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      setSite(await send('PUT', '/site', site) as Site)
      toast({ title: 'Website updated', description: 'The changes are live on the website now.' })
    } catch (err) {
      toast({ title: 'Could not save', description: (err as Error).message, variant: 'destructive' })
    } finally { setSaving(false) }
  }

  return (
    <form onSubmit={onSave}>
      <PageHeader title="Website" description="Church details shown on the Contact page and in the footer. The chatbot also uses them to answer questions about the church.">
        <a href={WEBSITE_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl text-sm font-medium border border-violet-500/25 bg-white/[0.04] text-white/80 hover:bg-violet-900/30"><ExternalLink size={15} />View website</a>
        <Btn variant="primary" loading={saving}><Save size={15} />Save changes</Btn>
      </PageHeader>

      <div className="grid lg:grid-cols-2 gap-6">
        <Panel className="p-6 space-y-4">
          <h2 className="font-semibold text-white">Contact details</h2>
          <Field label="Church name"><TextInput value={site.name} onChange={e => set('name', e.target.value)} required /></Field>
          <Field label="Address"><TextInput value={site.address} onChange={e => set('address', e.target.value)} /></Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Phone"><TextInput value={site.phone} onChange={e => set('phone', e.target.value)} /></Field>
            <Field label="Email"><TextInput type="email" value={site.email} onChange={e => set('email', e.target.value)} /></Field>
          </div>
        </Panel>

        <Panel className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-white">Service times</h2>
            <Btn type="button" size="sm" onClick={() => set('serviceTimes', [...site.serviceTimes, ''])} disabled={site.serviceTimes.length >= 12}><Plus size={13} />Add</Btn>
          </div>
          {site.serviceTimes.length === 0 && <p className="text-sm text-white/40">No service times yet.</p>}
          {site.serviceTimes.map((t, i) => (
            <div key={i} className="flex gap-2">
              <TextInput value={t} placeholder="Sunday English Service: 9:00 AM"
                onChange={e => set('serviceTimes', site.serviceTimes.map((x, j) => (j === i ? e.target.value : x)))} />
              <Btn type="button" variant="danger" aria-label="Remove" onClick={() => set('serviceTimes', site.serviceTimes.filter((_, j) => j !== i))}><Trash2 size={14} /></Btn>
            </div>
          ))}
        </Panel>

        <Panel className="p-6 space-y-4">
          <h2 className="font-semibold text-white">Social links</h2>
          <Field label="Facebook"><TextInput value={site.facebook} onChange={e => set('facebook', e.target.value)} placeholder="https://facebook.com/…" /></Field>
          <Field label="Instagram"><TextInput value={site.instagram} onChange={e => set('instagram', e.target.value)} placeholder="https://instagram.com/…" /></Field>
          <Field label="YouTube"><TextInput value={site.youtube} onChange={e => set('youtube', e.target.value)} placeholder="https://youtube.com/…" /></Field>
        </Panel>

        <Panel className="p-6 space-y-4">
          <h2 className="font-semibold text-white">Chatbot knowledge</h2>
          <Field label="About the church" hint="Pastors, beliefs, ministries, parking, events… The chatbot uses this to answer visitors. It is not shown on the website.">
            <TextArea rows={9} value={site.about} onChange={e => set('about', e.target.value)} maxLength={4000}
              placeholder="Lifeline Church is led by Pastor … We hold youth fellowship every Friday at 8 PM …" />
          </Field>
          <p className="text-xs text-white/35 text-right">{site.about.length} / 4000</p>
        </Panel>
      </div>
    </form>
  )
}
