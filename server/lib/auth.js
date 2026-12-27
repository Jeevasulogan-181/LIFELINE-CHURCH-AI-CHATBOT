// Password hashing, TOTP (authenticator-app codes) and signed session tokens,
// all built on Node's crypto module.
import crypto from 'crypto'
import { getDb } from './store.js'

// ── Passwords (scrypt) ────────────────────────────────────────────────────────
export function hashPassword(password) {
  const salt = crypto.randomBytes(16)
  const hash = crypto.scryptSync(password, salt, 64)
  return `scrypt:${salt.toString('hex')}:${hash.toString('hex')}`
}

export function verifyPassword(password, stored) {
  const [, saltHex, hashHex] = String(stored).split(':')
  if (!saltHex || !hashHex) return false
  const expected = Buffer.from(hashHex, 'hex')
  const actual = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length)
  return crypto.timingSafeEqual(actual, expected)
}

// ── TOTP (RFC 6238: SHA-1, 30 s, 6 digits) ───────────────────────────────────
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export function newTotpSecret() {
  const bytes = crypto.randomBytes(20)
  let bits = ''
  for (const b of bytes) bits += b.toString(2).padStart(8, '0')
  let out = ''
  for (let i = 0; i + 5 <= bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5), 2)]
  return out
}

function base32Decode(s) {
  let bits = ''
  for (const c of s.replace(/=+$/, '').toUpperCase()) {
    const v = B32.indexOf(c)
    if (v < 0) continue
    bits += v.toString(2).padStart(5, '0')
  }
  const bytes = []
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2))
  return Buffer.from(bytes)
}

function hotp(secret, counter) {
  const buf = Buffer.alloc(8)
  buf.writeBigUInt64BE(BigInt(counter))
  const h = crypto.createHmac('sha1', base32Decode(secret)).update(buf).digest()
  const o = h[h.length - 1] & 0xf
  const code = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]
  return String(code % 1_000_000).padStart(6, '0')
}

/** Returns the matched time-step, or null. Allows ±1 step of clock drift. */
export function verifyTotp(secret, code) {
  const clean = String(code || '').replace(/\s/g, '')
  if (!/^\d{6}$/.test(clean)) return null
  const step = Math.floor(Date.now() / 30000)
  for (const s of [step - 1, step, step + 1]) {
    const candidate = hotp(secret, s)
    if (crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(clean))) return s
  }
  return null
}

export function totpUri(secret, email) {
  const label = encodeURIComponent(`Lifeline Church Admin:${email}`)
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent('Lifeline Church Admin')}&algorithm=SHA1&digits=6&period=30`
}

// ── Signed tokens (HMAC-SHA256) ──────────────────────────────────────────────
export function sign(payload, ttlSeconds) {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + ttlSeconds * 1000 })).toString('base64url')
  const sig = crypto.createHmac('sha256', getDb().secret).update(body).digest('base64url')
  return `${body}.${sig}`
}

export function unsign(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null
  const [body, sig] = token.split('.')
  const expected = crypto.createHmac('sha256', getDb().secret).update(body).digest('base64url')
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null
  try {
    const data = JSON.parse(Buffer.from(body, 'base64url').toString())
    return data.exp > Date.now() ? data : null
  } catch {
    return null
  }
}

// ── Brute-force protection: 5 failures per 15 minutes per key ────────────────
const failures = new Map()
export function tooManyAttempts(key) {
  const f = failures.get(key)
  if (!f) return false
  if (Date.now() - f.first > 15 * 60 * 1000) { failures.delete(key); return false }
  return f.count >= 5
}
export function recordFailure(key) {
  const f = failures.get(key)
  if (!f || Date.now() - f.first > 15 * 60 * 1000) failures.set(key, { count: 1, first: Date.now() })
  else f.count++
}
export const clearFailures = (key) => failures.delete(key)
