import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { NotebookPen, Star } from 'lucide-react'
import { BibleReader } from '@/components/bible-reader'
import { bibleApi } from '@/lib/bible'
import { api, send, type Note, type Site } from '../api'
import { PageHeader, Btn } from '../components/ui'
import { useToast } from '@/hooks/use-toast'

export function Bible() {
  const { toast } = useToast()
  const navigate = useNavigate()
  const [defaultVersion, setDefaultVersion] = useState<number | null>(null)
  const [saving, setSaving] = useState<string | null>(null)

  useEffect(() => { api<Site>('/site').then(s => setDefaultVersion(s.bibleVersionId)).catch(() => {}) }, [])

  return (
    <>
      <PageHeader title="Bible" description="Read and look up scripture. Save verses or chapters to your notes, and choose which version the website opens with." />
      <BibleReader
        storageKey="admin.bible"
        versionActions={version => (
          defaultVersion === version.id
            ? <span className="text-xs text-emerald-300/90 flex items-center gap-1"><Star size={13} className="fill-current" />Website default</span>
            : <Btn type="button" size="sm" onClick={async () => {
                try {
                  await send('PUT', '/site', { bibleVersionId: version.id })
                  setDefaultVersion(version.id)
                  toast({ title: 'Website default updated', description: `The website's Bible page now opens with ${version.abbreviation}.` })
                } catch (e) { toast({ title: 'Could not save', description: (e as Error).message, variant: 'destructive' }) }
              }}><Star size={13} />Make website default</Btn>
        )}
        extraActions={ctx => (
          <Btn type="button" loading={saving === ctx.passageId} onClick={async () => {
            setSaving(ctx.passageId)
            try {
              const p = await bibleApi.passage(ctx.version.id, ctx.passageId, 'text')
              const abbr = ctx.version.localized_abbreviation || ctx.version.abbreviation
              const note = await send('POST', '/notes', {
                title: `${p.reference} (${abbr})`,
                content: `${p.content}\n\n— ${p.reference}, ${abbr}`,
                tags: ['bible'],
              }) as Note
              toast({ title: 'Saved to notes', description: p.reference })
              navigate(`/notes?id=${note.id}`)
            } catch (e) {
              toast({ title: 'Could not save', description: (e as Error).message, variant: 'destructive' })
            } finally { setSaving(null) }
          }}>
            <NotebookPen size={14} />Save to notes
          </Btn>
        )}
      />
    </>
  )
}
