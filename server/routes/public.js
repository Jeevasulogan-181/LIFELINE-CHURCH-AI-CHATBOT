import express from 'express'
import { getDb, save, newId } from '../lib/store.js'

const router = express.Router()

router.get('/site', (_req, res) => {
  const { about, ...site } = getDb().site
  res.json(site)
})

// Very small per-IP limit on form posts: 10 an hour.
const hits = new Map()
function limited(ip) {
  const now = Date.now()
  const list = (hits.get(ip) || []).filter(t => now - t < 3600_000)
  list.push(now)
  hits.set(ip, list)
  return list.length > 10
}

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

router.post('/contact', (req, res) => {
  if (limited(req.ip)) return res.status(429).json({ error: 'Too many messages. Please try again later.' })
  const name = str(req.body?.name, 100)
  const email = str(req.body?.email, 200)
  const message = str(req.body?.message, 5000)
  if (!name || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Please fill in your name, a valid email and a message.' })
  }
  getDb().messages.push({ id: newId(), type: 'contact', name, email, message, read: false, createdAt: new Date().toISOString() })
  save()
  res.status(201).json({ success: true })
})

router.post('/prayer', (req, res) => {
  if (limited(req.ip)) return res.status(429).json({ error: 'Too many requests. Please try again later.' })
  const name = str(req.body?.name, 100)
  const message = str(req.body?.request, 5000)
  if (!message) return res.status(400).json({ error: 'Please write your prayer request.' })
  getDb().messages.push({ id: newId(), type: 'prayer', name: name || null, email: null, message, read: false, createdAt: new Date().toISOString() })
  save()
  res.status(201).json({ success: true })
})

export default router
