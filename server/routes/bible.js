// Proxy to the YouVersion Platform API (https://developers.youversion.com).
// The app key stays on the server. Bible text is not stored: YouVersion's terms
// allow displaying it, not keeping a copy, so we only pass Cache-Control through.
import express from 'express'
import { getDb } from '../lib/store.js'

const router = express.Router()
const BASE = 'https://api.youversion.com/v1'

async function yv(res, urlPath, query = {}) {
  const key = process.env.YVP_APP_KEY
  if (!key) {
    return res.status(503).json({ error: 'The Bible is not set up yet. Add YVP_APP_KEY to server/.env.', code: 'NO_KEY' })
  }
  const url = new URL(BASE + urlPath)
  for (const [k, v] of Object.entries(query)) {
    if (Array.isArray(v)) v.forEach(x => url.searchParams.append(k, x))
    else if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v))
  }
  try {
    const r = await fetch(url, { headers: { 'X-YVP-App-Key': key, Accept: 'application/json' } })
    const cc = r.headers.get('cache-control')
    if (cc && r.ok) res.set('Cache-Control', cc)
    const text = await r.text()
    if (!r.ok) {
      const msg = {
        401: 'The YouVersion app key was rejected. Check YVP_APP_KEY in server/.env.',
        403: 'This Bible version is not licensed for your YouVersion app. Accept its license in the YouVersion Platform portal.',
        404: 'That passage or Bible was not found.',
        429: 'Too many Bible requests right now. Please wait a moment.',
      }[r.status] || 'The Bible service had a problem. Please try again.'
      return res.status(r.status >= 500 ? 502 : r.status).json({ error: msg })
    }
    res.type('application/json').send(text)
  } catch (e) {
    console.error('YouVersion request failed:', e.message)
    res.status(502).json({ error: 'Could not reach the Bible service.' })
  }
}

const idOk = (s) => /^\d{1,8}$/.test(s)
const passageOk = (s) => /^[0-9A-Z]{3}(\.(INTRO|\d{1,3}(\.\d{1,3}(-\d{1,3})?)?))?$/.test(s)

router.get('/config', (_req, res) => {
  res.json({ enabled: Boolean(process.env.YVP_APP_KEY), defaultVersionId: getDb().site.bibleVersionId })
})

router.get('/versions', (req, res) => {
  const lang = String(req.query.lang || 'en').replace(/[^a-zA-Z*-]/g, '').slice(0, 20) || 'en'
  yv(res, '/bibles', { 'language_ranges[]': [lang], page_size: 99, page_token: req.query.page_token })
})

router.get('/votd', (req, res) => {
  const start = new Date(new Date().getFullYear(), 0, 0)
  const day = Number(req.query.day) || Math.floor((Date.now() - start) / 86400000)
  if (day < 1 || day > 366) return res.status(400).json({ error: 'Bad day' })
  yv(res, `/verse-of-the-days/${day}`)
})

router.get('/:id', (req, res) => {
  if (!idOk(req.params.id)) return res.status(400).json({ error: 'Bad Bible id' })
  yv(res, `/bibles/${req.params.id}`)
})

router.get('/:id/index', (req, res) => {
  if (!idOk(req.params.id)) return res.status(400).json({ error: 'Bad Bible id' })
  yv(res, `/bibles/${req.params.id}/index`)
})

router.get('/:id/passages/:passage', (req, res) => {
  const { id, passage } = req.params
  if (!idOk(id) || !passageOk(passage)) return res.status(400).json({ error: 'Bad passage reference' })
  const format = req.query.format === 'text' ? 'text' : 'html'
  yv(res, `/bibles/${id}/passages/${encodeURIComponent(passage)}`, {
    format,
    include_headings: format === 'html' ? 'true' : undefined,
  })
})

export default router
