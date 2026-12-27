import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import cookieParser from 'cookie-parser'
import { getDb } from './lib/store.js'
import adminRoutes, { ensureSetupCode } from './routes/admin.js'
import publicRoutes from './routes/public.js'
import bibleRoutes from './routes/bible.js'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 3002
const ORIGINS = (process.env.ALLOWED_ORIGIN || 'http://localhost:5173,http://localhost:5174')
  .split(',').map(s => s.trim()).filter(Boolean)

app.disable('x-powered-by')
app.set('trust proxy', 'loopback')
app.use(cors({ origin: ORIGINS, credentials: true }))
app.use(express.json({ limit: '1mb' }))
app.use(cookieParser())

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' })
})

app.use('/api', publicRoutes)
app.use('/api/bible', bibleRoutes)
app.use('/api/admin', adminRoutes)

// Church facts the admin keeps up to date, given to the chatbot so it can
// answer questions about Lifeline Church itself.
function churchFacts() {
  const s = getDb().site
  const lines = [
    `Church name: ${s.name}`,
    s.address && `Address: ${s.address}`,
    s.phone && `Phone: ${s.phone}`,
    s.email && `Email: ${s.email}`,
    s.serviceTimes?.length && `Service times: ${s.serviceTimes.join('; ')}`,
    s.about && `About the church: ${s.about}`,
  ].filter(Boolean)
  return `\n\nFacts about Lifeline Church (use these when visitors ask about the church; if something is not listed here, say you don't know and suggest contacting the church):\n${lines.join('\n')}`
}

// Proxy route — forwards chat requests to Anthropic, keeping API key server-side
app.post('/api/chat', async (req, res) => {
  const apiKey = process.env.ANTHROPIC_API_KEY

  if (!apiKey) {
    return res.status(500).json({ error: 'ANTHROPIC_API_KEY is not configured on the server.' })
  }

  const { messages, systemPrompt } = req.body

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: 'Invalid request: messages array is required.' })
  }

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1000,
        system: (systemPrompt || 'You are a helpful Christian faith assistant.') + churchFacts(),
        messages,
      }),
    })

    if (!response.ok) {
      const errorData = await response.json()
      console.error('Anthropic API error:', errorData)
      return res.status(response.status).json({ error: 'Anthropic API error', details: errorData })
    }

    const data = await response.json()
    const text = data.content?.find(b => b.type === 'text')?.text || ''
    res.json({ text })
  } catch (err) {
    console.error('Proxy server error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

app.listen(PORT, () => {
  console.log(`✅ Lifeline Church API running on http://localhost:${PORT}`)
  if (!process.env.ADMIN_EMAIL) console.log('⚠️  ADMIN_EMAIL is not set in server/.env — the admin page cannot be set up.')
  if (!process.env.YVP_APP_KEY) console.log('⚠️  YVP_APP_KEY is not set — the Bible pages will ask for it.')
  const code = ensureSetupCode()
  if (code) console.log(`🔐 Admin setup code: ${code}  (enter it on the admin page to create the admin account)`)
})
