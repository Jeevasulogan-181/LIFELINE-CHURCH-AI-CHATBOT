// Simple JSON-file data store. Good for a single small server; swap for a real
// database (e.g. Postgres) if the site grows.
import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const DATA_DIR = path.resolve(__dirname, '..', 'data')
export const DRIVE_DIR = path.join(DATA_DIR, 'drive')
const DB_FILE = path.join(DATA_DIR, 'db.json')

fs.mkdirSync(DRIVE_DIR, { recursive: true })

export const DEFAULT_SITE = {
  name: 'Lifeline Church',
  address: '123 Church Street, City, State, Country',
  phone: '+1 234 567 890',
  email: 'info@lifelinechurch.org',
  facebook: '#',
  instagram: '#',
  youtube: '#',
  serviceTimes: [
    'Sunday English Service: 9:00 AM',
    'Sunday Tamil Service: 11:00 AM',
    'Bible Study: Wednesday 7:30 PM',
  ],
  about: '',
  bibleVersionId: null,
}

const empty = () => ({
  secret: crypto.randomBytes(32).toString('hex'),
  admin: null,
  site: { ...DEFAULT_SITE },
  notes: [],
  messages: [],
})

let db
try {
  db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'))
  db = { ...empty(), ...db, site: { ...DEFAULT_SITE, ...(db.site || {}) } }
} catch {
  db = empty()
}

export function save() {
  const tmp = DB_FILE + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2))
  fs.renameSync(tmp, DB_FILE)
}
save()

export const getDb = () => db
export const newId = () => crypto.randomUUID()
