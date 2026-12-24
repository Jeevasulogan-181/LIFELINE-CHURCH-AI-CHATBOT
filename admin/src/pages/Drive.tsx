import { useCallback, useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { Folder, FileText, FileImage, FileVideo, FileAudio, File, Upload, FolderPlus, Download, Pencil, Trash2, ChevronRight, HardDrive, X, Eye } from 'lucide-react'
import { api, send, formatBytes, formatDate, type DriveItem, type DriveListing } from '../api'
import { PageHeader, Panel, Btn, Spinner, Empty } from '../components/ui'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'

const ext = (n: string) => n.split('.').pop()?.toLowerCase() ?? ''
const isImage = (n: string) => ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'].includes(ext(n))
const isPdf = (n: string) => ext(n) === 'pdf'

function iconFor(item: DriveItem) {
  if (item.type === 'folder') return <Folder size={18} className="text-amber-300" />
  const e = ext(item.name)
  if (isImage(item.name)) return <FileImage size={18} className="text-emerald-300" />
  if (['mp4', 'mov', 'webm', 'mkv'].includes(e)) return <FileVideo size={18} className="text-rose-300" />
  if (['mp3', 'wav', 'm4a', 'ogg'].includes(e)) return <FileAudio size={18} className="text-cyan-300" />
  if (['pdf', 'doc', 'docx', 'txt', 'ppt', 'pptx', 'xls', 'xlsx'].includes(e)) return <FileText size={18} className="text-sky-300" />
  return <File size={18} className="text-white/50" />
}

const join = (dir: string, name: string) => (dir ? `${dir}/${name}` : name)

// Downloads need the admin header, so they go through fetch instead of a plain link.
async function fetchBlob(path: string) {
  const res = await fetch(`/api/admin/drive/download?path=${encodeURIComponent(path)}`, { headers: { 'X-Admin-Request': '1' } })
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Download failed')
  return res.blob()
}

export function Drive() {
  const [dir, setDir] = useState('')
  const [listing, setListing] = useState<DriveListing | null>(null)
  const [uploading, setUploading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [preview, setPreview] = useState<{ name: string; url: string; kind: 'image' | 'pdf' } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const { toast } = useToast()

  const fail = useCallback((title: string, e: unknown) => toast({ title, description: (e as Error).message, variant: 'destructive' }), [toast])

  const load = useCallback(async (path: string) => {
    try { setListing(await api<DriveListing>(`/drive?path=${encodeURIComponent(path)}`)) } catch (e) { fail('Could not open folder', e) }
  }, [fail])

  useEffect(() => { load(dir) }, [dir, load])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url) }, [preview])

  async function uploadFiles(files: FileList | File[]) {
    const list = [...files]
    if (!list.length) return
    const tooBig = list.find(f => f.size > 100 * 1024 * 1024)
    if (tooBig) return toast({ title: 'File too large', description: `${tooBig.name} is over 100 MB.`, variant: 'destructive' })
    setUploading(true)
    try {
      for (let i = 0; i < list.length; i += 20) {
        const fd = new FormData()
        list.slice(i, i + 20).forEach(f => fd.append('files', f, f.name))
        await api(`/drive/upload?path=${encodeURIComponent(dir)}`, { method: 'POST', body: fd })
      }
      toast({ title: list.length === 1 ? 'File uploaded' : `${list.length} files uploaded` })
      load(dir)
    } catch (e) { fail('Upload failed', e) } finally {
      setUploading(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  async function newFolder() {
    const name = prompt('Folder name')?.trim()
    if (!name) return
    try { await send('POST', '/drive/folder', { path: dir, name }); load(dir) } catch (e) { fail('Could not create folder', e) }
  }

  async function rename(item: DriveItem) {
    const newName = prompt('New name', item.name)?.trim()
    if (!newName || newName === item.name) return
    try { await send('POST', '/drive/rename', { path: join(dir, item.name), newName }); load(dir) } catch (e) { fail('Could not rename', e) }
  }

  async function remove(item: DriveItem) {
    const what = item.type === 'folder' ? `the folder "${item.name}" and everything in it` : `"${item.name}"`
    if (!confirm(`Delete ${what}? This cannot be undone.`)) return
    try { await api(`/drive?path=${encodeURIComponent(join(dir, item.name))}`, { method: 'DELETE' }); load(dir) } catch (e) { fail('Could not delete', e) }
  }

  async function download(item: DriveItem) {
    try {
      const url = URL.createObjectURL(await fetchBlob(join(dir, item.name)))
      const a = Object.assign(document.createElement('a'), { href: url, download: item.name })
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } catch (e) { fail('Download failed', e) }
  }

  async function open(item: DriveItem) {
    if (item.type === 'folder') return setDir(join(dir, item.name))
    if (!isImage(item.name) && !isPdf(item.name)) return download(item)
    try {
      const blob = await fetchBlob(join(dir, item.name))
      const typed = isPdf(item.name) ? new Blob([blob], { type: 'application/pdf' }) : blob
      setPreview({ name: item.name, url: URL.createObjectURL(typed), kind: isPdf(item.name) ? 'pdf' : 'image' })
    } catch (e) { fail('Could not open file', e) }
  }

  const onDrop = (e: DragEvent) => { e.preventDefault(); setDragging(false); uploadFiles(e.dataTransfer.files) }
  const crumbs = dir ? dir.split('/') : []

  return (
    <>
      <PageHeader title="Drive" description="Store church files: sermon slides, photos, documents. Files are kept on the server, in server/data/drive.">
        <Btn onClick={newFolder}><FolderPlus size={15} />New folder</Btn>
        <Btn variant="primary" loading={uploading} onClick={() => fileInput.current?.click()}><Upload size={15} />Upload</Btn>
        <input ref={fileInput} type="file" multiple hidden onChange={e => e.target.files && uploadFiles(e.target.files)} />
      </PageHeader>

      <Panel className={cn('transition', dragging && 'border-violet-400/70 bg-violet-600/10')}>
        <div onDragOver={e => { e.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-violet-500/10">
            <nav className="flex items-center gap-1 text-sm min-w-0 flex-wrap">
              <button className="flex items-center gap-1.5 text-white/70 hover:text-white" onClick={() => setDir('')}><HardDrive size={15} />Drive</button>
              {crumbs.map((c, i) => (
                <span key={i} className="flex items-center gap-1">
                  <ChevronRight size={14} className="text-white/30" />
                  <button className={i === crumbs.length - 1 ? 'text-white' : 'text-white/70 hover:text-white'} onClick={() => setDir(crumbs.slice(0, i + 1).join('/'))}>{c}</button>
                </span>
              ))}
            </nav>
            {listing && <span className="text-xs text-white/40">{formatBytes(listing.usedBytes)} used</span>}
          </div>

          {!listing ? <Spinner /> : listing.items.length === 0 ? (
            <Empty icon={<Upload size={20} />} title="This folder is empty">Drag files here, or click <b>Upload</b>.</Empty>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-white/40 border-b border-violet-500/10">
                  <th className="px-5 py-2.5 font-normal">Name</th>
                  <th className="px-3 py-2.5 font-normal hidden sm:table-cell">Size</th>
                  <th className="px-3 py-2.5 font-normal hidden md:table-cell">Modified</th>
                  <th className="px-5 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-violet-500/10">
                {listing.items.map(item => (
                  <tr key={item.name} className="hover:bg-white/[0.03] group">
                    <td className="px-5 py-2.5">
                      <button onClick={() => open(item)} className="flex items-center gap-3 text-white/85 hover:text-white text-left min-w-0">
                        {iconFor(item)}<span className="truncate max-w-[40vw] md:max-w-md">{item.name}</span>
                      </button>
                    </td>
                    <td className="px-3 py-2.5 text-white/45 hidden sm:table-cell">{item.size === null ? '—' : formatBytes(item.size)}</td>
                    <td className="px-3 py-2.5 text-white/45 hidden md:table-cell">{formatDate(item.modified)}</td>
                    <td className="px-5 py-2.5">
                      <div className="flex justify-end gap-1 opacity-70 group-hover:opacity-100">
                        {item.type === 'file' && (isImage(item.name) || isPdf(item.name)) && <IconBtn label="Preview" onClick={() => open(item)}><Eye size={15} /></IconBtn>}
                        {item.type === 'file' && <IconBtn label="Download" onClick={() => download(item)}><Download size={15} /></IconBtn>}
                        <IconBtn label="Rename" onClick={() => rename(item)}><Pencil size={15} /></IconBtn>
                        <IconBtn label="Delete" danger onClick={() => remove(item)}><Trash2 size={15} /></IconBtn>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Panel>

      {preview && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex flex-col" onClick={() => setPreview(null)}>
          <div className="flex items-center justify-between px-5 h-14 text-white" onClick={e => e.stopPropagation()}>
            <span className="truncate text-sm">{preview.name}</span>
            <button aria-label="Close preview" onClick={() => setPreview(null)} className="text-white/70 hover:text-white"><X /></button>
          </div>
          <div className="flex-1 flex items-center justify-center p-4 min-h-0" onClick={e => e.stopPropagation()}>
            {preview.kind === 'image'
              ? <img src={preview.url} alt={preview.name} className="max-w-full max-h-full rounded-lg" />
              : <iframe title={preview.name} src={preview.url} className="w-full h-full max-w-5xl rounded-lg bg-white" />}
          </div>
        </div>
      )}
    </>
  )
}

function IconBtn({ label, danger, onClick, children }: { label: string; danger?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button aria-label={label} title={label} onClick={onClick}
      className={cn('w-8 h-8 rounded-lg flex items-center justify-center text-white/60 transition', danger ? 'hover:text-rose-300 hover:bg-rose-500/10' : 'hover:text-white hover:bg-white/[0.06]')}>
      {children}
    </button>
  )
}
