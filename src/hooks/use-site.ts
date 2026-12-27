import { useEffect, useState } from 'react'
import { DEFAULT_SITE, getSite, type SiteInfo } from '@/lib/api'

// Church details managed from the admin page. Shows the defaults until the
// server answers, and keeps them if the server is not reachable.
let cache: SiteInfo | null = null
let pending: Promise<SiteInfo> | null = null

export function useSite(): SiteInfo {
  const [site, setSite] = useState<SiteInfo>(cache ?? DEFAULT_SITE)
  useEffect(() => {
    if (cache) return
    pending ??= getSite().then(s => (cache = { ...DEFAULT_SITE, ...s }))
    pending.then(setSite).catch(() => { pending = null })
  }, [])
  return site
}
