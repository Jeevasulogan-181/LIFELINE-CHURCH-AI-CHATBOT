import express from 'express'
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import multer from 'multer'
import QRCode from 'qrcode'
import { getDb, save, newId, DRIVE_DIR, DEFAULT_SITE } from '../lib/store.js'
import {
  hashPassword, verifyPassword, newTotpSecret, verifyTotp, totpUri,
  sign, unsign, tooManyAttempts, recordFailure, clearFailures,
} from '../lib/auth.js'

const router = express.Router()
const SESSION_HOURS = 8
const cookieBase = { httpOnly: true, sameSite: 'strict', path: '/api/admin', secure: process.env.NODE_ENV === 'production' }

const adminEmail = () => (process.env.ADMIN_EMAIL || '').trim().toLowerCase()
const isReady = () => Boolean(getDb().admin?.totpEnabled)

// One-time setup code, printed in the server console until the admin account is
// created. It is saved, so it stays the same when the server restarts.
export function ensureSetupCode() {
  const db = getDb()
  if (isReady()) return null
  if (!db.setupCode) { db.setupCode = crypto.randomBytes(4).toString('hex').toUpperCase(); save() }
  return db.setupCode
}

function startSession(res) {
  const admin = getDb().admin
  res.clearCookie('lc_2fa', cookieBase)
  res.clearCookie('lc_setup', cookieBase)
  res.cookie('lc_admin', sign({ t: 'session', email: admin.email, v: admin.sessionVersion }, SESSION_HOURS * 3600), {
    ...cookieBase, maxAge: SESSION_HOURS * 3600 * 1000,
  })
}

function currentSession(req) {
  const data = unsign(req.cookies?.lc_admin)
  const admin = getDb().admin
  if (!data || data.t !== 'session' || !admin?.totpEnabled) return null
  if (data.email !== admin.email || data.v !== admin.sessionVersion) return null
  return data
}

// Every admin call must come from the admin app (custom header blocks cross-site form posts).
router.use((req, res, next) => {
  if (req.get('X-Admin-Request') !== '1') return res.status(403).json({ error: 'Forbidden' })
  next()
})

// ── Auth ─────────────────────────────────────────────────────────────────────
router.get('/auth/status', (req, res) => {
  const session = currentSession(req)
  res.json({
    configured: Boolean(adminEmail()),
    ready: isReady(),
    authenticated: Boolean(session),
    email: session?.email ?? null,
  })
})

router.post('/auth/setup', async (req, res) => {
  if (isReady()) return res.status(409).json({ error: 'The admin account is already set up.' })
  if (!adminEmail()) return res.status(500).json({ error: 'ADMIN_EMAIL is not set in server/.env.' })
  const { email, password, code } = req.body || {}
  const key = `setup:${req.ip}`
  if (tooManyAttempts(key)) return res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' })
  if (String(code || '').replace(/[\s-]/g, '').toUpperCase() !== ensureSetupCode()) {
    recordFailure(key)
    return res.status(401).json({ error: 'The setup code is wrong. Check the API server console.' })
  }
  if (String(email || '').trim().toLowerCase() !== adminEmail()) {
    recordFailure(key)
    return res.status(401).json({ error: 'This email is not the admin email.' })
  }
  if (typeof password !== 'string' || password.length < 10) {
    return res.status(400).json({ error: 'Use a password of at least 10 characters.' })
  }
  const secret = newTotpSecret()
  getDb().admin = {
    email: adminEmail(), passwordHash: hashPassword(password), totpSecret: secret,
    totpEnabled: false, lastTotpStep: 0, sessionVersion: 1, createdAt: new Date().toISOString(),
  }
  save()
  res.cookie('lc_setup', sign({ t: 'setup', email: adminEmail() }, 15 * 60), { ...cookieBase, maxAge: 15 * 60 * 1000 })
  const uri = totpUri(secret, adminEmail())
  res.json({ qr: await QRCode.toDataURL(uri, { margin: 1, width: 220 }), secret })
})

router.post('/auth/setup/verify', (req, res) => {
  const admin = getDb().admin
  const token = unsign(req.cookies?.lc_setup)
  if (isReady() || !admin || !token || token.t !== 'setup') {
    return res.status(400).json({ error: 'Setup expired. Start again.' })
  }
  const step = verifyTotp(admin.totpSecret, req.body?.code)
  if (step === null) return res.status(401).json({ error: 'That code is not right. Try the newest code in your app.' })
  admin.totpEnabled = true
  admin.lastTotpStep = step
  save()
  delete getDb().setupCode
  save()
  startSession(res)
  res.json({ ok: true, email: admin.email })
})

router.post('/auth/login', (req, res) => {
  const admin = getDb().admin
  const { email, password } = req.body || {}
  const key = `login:${req.ip}`
  if (tooManyAttempts(key)) return res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' })
  const ok = isReady() && String(email || '').trim().toLowerCase() === admin.email &&
    typeof password === 'string' && verifyPassword(password, admin.passwordHash)
  if (!ok) {
    recordFailure(key)
    return res.status(401).json({ error: 'Email or password is wrong.' })
  }
  res.cookie('lc_2fa', sign({ t: '2fa', email: admin.email }, 5 * 60), { ...cookieBase, maxAge: 5 * 60 * 1000 })
  res.json({ twoFactor: true })
})

router.post('/auth/login/verify', (req, res) => {
  const admin = getDb().admin
  const token = unsign(req.cookies?.lc_2fa)
  if (!admin || !token || token.t !== '2fa') return res.status(400).json({ error: 'Your sign-in expired. Enter your password again.' })
  const key = `2fa:${req.ip}`
  if (tooManyAttempts(key)) return res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' })
  const step = verifyTotp(admin.totpSecret, req.body?.code)
  if (step === null || step <= admin.lastTotpStep) {
    recordFailure(key)
    return res.status(401).json({ error: 'That code is not right. Try the newest code in your app.' })
  }
  clearFailures(key)
  clearFailures(`login:${req.ip}`)
  admin.lastTotpStep = step
  save()
  startSession(res)
  res.json({ ok: true, email: admin.email })
})

router.post('/auth/logout', (_req, res) => {
  res.clearCookie('lc_admin', cookieBase)
  res.json({ ok: true })
})

// Everything below needs a signed-in admin.
router.use((req, res, next) => {
  if (!currentSession(req)) return res.status(401).json({ error: 'Please sign in.' })
  next()
})

router.post('/account/password', (req, res) => {
  const admin = getDb().admin
  const { current, next } = req.body || {}
  if (!verifyPassword(String(current || ''), admin.passwordHash)) return res.status(401).json({ error: 'Your current password is wrong.' })
  if (typeof next !== 'string' || next.length < 10) return res.status(400).json({ error: 'Use a password of at least 10 characters.' })
  admin.passwordHash = hashPassword(next)
  admin.sessionVersion++ // signs out every other session
  save()
  startSession(res)
  res.json({ ok: true })
})

// ── Dashboard ────────────────────────────────────────────────────────────────
router.get('/stats', (_req, res) => {
  const db = getDb()
  const unread = (type) => db.messages.filter(m => m.type === type && !m.read).length
  let files = 0
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) e.isDirectory() ? walk(path.join(dir, e.name)) : files++
  }
  walk(DRIVE_DIR)
  res.json({
    unreadContact: unread('contact'),
    unreadPrayer: unread('prayer'),
    totalMessages: db.messages.length,
    notes: db.notes.length,
    files,
    recent: [...db.messages].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5),
  })
})

// ── Website settings ─────────────────────────────────────────────────────────
const SITE_TEXT_FIELDS = ['name', 'address', 'phone', 'email', 'facebook', 'instagram', 'youtube', 'about']

router.get('/site', (_req, res) => res.json(getDb().site))

router.put('/site', (req, res) => {
  const site = getDb().site
  const body = req.body || {}
  for (const f of SITE_TEXT_FIELDS) {
    if (f in body) site[f] = String(body[f] ?? '').slice(0, f === 'about' ? 4000 : 300)
  }
  if (Array.isArray(body.serviceTimes)) {
    site.serviceTimes = body.serviceTimes.map(s => String(s).slice(0, 200)).filter(Boolean).slice(0, 12)
  }
  if ('bibleVersionId' in body) {
    const id = Number(body.bibleVersionId)
    site.bibleVersionId = Number.isInteger(id) && id > 0 ? id : null
  }
  save()
  res.json(site)
})

router.post('/site/reset', (_req, res) => {
  getDb().site = { ...DEFAULT_SITE }
  save()
  res.json(getDb().site)
})

// ── Inbox (contact messages and prayer requests) ─────────────────────────────
router.get('/messages', (req, res) => {
  const { type } = req.query
  const list = getDb().messages.filter(m => !type || m.type === type)
  res.json([...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
})

router.patch('/messages/:id', (req, res) => {
  const m = getDb().messages.find(x => x.id === req.params.id)
  if (!m) return res.status(404).json({ error: 'Not found' })
  if ('read' in (req.body || {})) m.read = Boolean(req.body.read)
  save()
  res.json(m)
})

router.delete('/messages/:id', (req, res) => {
  const db = getDb()
  db.messages = db.messages.filter(x => x.id !== req.params.id)
  save()
  res.json({ ok: true })
})

// ── Notes ────────────────────────────────────────────────────────────────────
const cleanNote = (b = {}) => ({
  title: String(b.title ?? '').slice(0, 200),
  content: String(b.content ?? '').slice(0, 100_000),
  pinned: Boolean(b.pinned),
  tags: Array.isArray(b.tags) ? b.tags.map(t => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 10) : [],
})

router.get('/notes', (_req, res) => {
  res.json([...getDb().notes].sort((a, b) => (b.pinned - a.pinned) || b.updatedAt.localeCompare(a.updatedAt)))
})

router.post('/notes', (req, res) => {
  const now = new Date().toISOString()
  const note = { id: newId(), ...cleanNote(req.body), createdAt: now, updatedAt: now }
  getDb().notes.push(note)
  save()
  res.status(201).json(note)
})

router.put('/notes/:id', (req, res) => {
  const note = getDb().notes.find(n => n.id === req.params.id)
  if (!note) return res.status(404).json({ error: 'Not found' })
  Object.assign(note, cleanNote({ ...note, ...req.body }), { updatedAt: new Date().toISOString() })
  save()
  res.json(note)
})

router.delete('/notes/:id', (req, res) => {
  const db = getDb()
  db.notes = db.notes.filter(n => n.id !== req.params.id)
  save()
  res.json({ ok: true })
})

// ── Drive (files on the server's disk, under server/data/drive) ─────────────
function drivePath(rel = '') {
  const full = path.resolve(DRIVE_DIR, '.' + path.sep + String(rel))
  if (full !== DRIVE_DIR && !full.startsWith(DRIVE_DIR + path.sep)) throw Object.assign(new Error('Bad path'), { status: 400 })
  return full
}
const validName = (n) => typeof n === 'string' && n.trim() && n.length <= 200 && !/[\\/:*?"<>|\x00-\x1f]/.test(n) && n !== '.' && n !== '..'
const fixName = (n) => Buffer.from(n, 'latin1').toString('utf8') // multer gives latin1 names

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, _file, cb) => {
      try {
        const dir = drivePath(req.query.path)
        if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return cb(Object.assign(new Error('Folder not found'), { status: 404 }))
        cb(null, dir)
      } catch (e) { cb(e) }
    },
    filename: (req, file, cb) => {
      let name = fixName(file.originalname).replace(/[\\/:*?"<>|\x00-\x1f]/g, '_')
      const dir = drivePath(req.query.path)
      const { name: base, ext } = path.parse(name)
      for (let i = 1; fs.existsSync(path.join(dir, name)); i++) name = `${base} (${i})${ext}`
      cb(null, name)
    },
  }),
  limits: { fileSize: 100 * 1024 * 1024, files: 20 },
})

router.get('/drive', (req, res, next) => {
  try {
    const dir = drivePath(req.query.path)
    if (!fs.existsSync(dir)) return res.status(404).json({ error: 'Folder not found' })
    const items = fs.readdirSync(dir, { withFileTypes: true }).map(e => {
      const st = fs.statSync(path.join(dir, e.name))
      return { name: e.name, type: e.isDirectory() ? 'folder' : 'file', size: e.isDirectory() ? null : st.size, modified: st.mtime.toISOString() }
    })
    items.sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'folder' ? -1 : 1))
    const usedBytes = (function du(d) {
      return fs.readdirSync(d, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? du(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0)
    })(DRIVE_DIR)
    res.json({ path: path.relative(DRIVE_DIR, dir).split(path.sep).join('/'), items, usedBytes })
  } catch (e) { next(e) }
})

router.post('/drive/folder', (req, res, next) => {
  try {
    const { path: rel, name } = req.body || {}
    if (!validName(name)) return res.status(400).json({ error: 'That folder name is not allowed.' })
    const target = path.join(drivePath(rel), name.trim())
    if (fs.existsSync(target)) return res.status(409).json({ error: 'Something with that name already exists.' })
    fs.mkdirSync(target)
    res.status(201).json({ ok: true })
  } catch (e) { next(e) }
})

router.post('/drive/upload', upload.array('files'), (req, res) => {
  res.status(201).json({ uploaded: (req.files || []).map(f => f.filename) })
})

router.get('/drive/download', (req, res, next) => {
  try {
    const file = drivePath(req.query.path)
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return res.status(404).json({ error: 'File not found' })
    res.download(file, path.basename(file), { headers: { 'X-Content-Type-Options': 'nosniff' } })
  } catch (e) { next(e) }
})

router.post('/drive/rename', (req, res, next) => {
  try {
    const { path: rel, newName } = req.body || {}
    if (!rel) return res.status(400).json({ error: 'Nothing to rename.' })
    if (!validName(newName)) return res.status(400).json({ error: 'That name is not allowed.' })
    const from = drivePath(rel)
    const to = path.join(path.dirname(from), newName.trim())
    if (!fs.existsSync(from)) return res.status(404).json({ error: 'Not found' })
    if (fs.existsSync(to)) return res.status(409).json({ error: 'Something with that name already exists.' })
    fs.renameSync(from, to)
    res.json({ ok: true })
  } catch (e) { next(e) }
})

router.delete('/drive', (req, res, next) => {
  try {
    if (!req.query.path) return res.status(400).json({ error: 'You cannot delete the whole drive.' })
    const target = drivePath(req.query.path)
    if (target === DRIVE_DIR) return res.status(400).json({ error: 'You cannot delete the whole drive.' })
    fs.rmSync(target, { recursive: true, force: true })
    res.json({ ok: true })
  } catch (e) { next(e) }
})

router.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Each file must be under 100 MB.' : err.message })
  }
  console.error('Admin API error:', err)
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Server error' })
})

export default router
