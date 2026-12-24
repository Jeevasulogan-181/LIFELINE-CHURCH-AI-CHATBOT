// Removes the admin account (password + 2FA) so it can be set up again.
// Use this if the authenticator phone is lost. Run: npm run reset-admin
// Stop the API server first, then start it again afterwards.
import { getDb, save } from './lib/store.js'

getDb().admin = null
delete getDb().setupCode
save()
console.log('Admin account removed. Restart the API server; it will print a new setup code.')
