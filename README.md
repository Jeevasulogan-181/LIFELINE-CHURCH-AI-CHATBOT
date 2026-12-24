LIFELINE - CHURCH - AI - BOT


## Running locally

| Part | Command (from the project folder) | Address |
|---|---|---|
| API server (chatbot, Bible, forms, admin data) | `npm run server` | http://localhost:3002 |
| Public website | `npm run dev` | http://localhost:5173 |
| Admin page | `npm run admin` | http://localhost:5174 |

First time: run `npm install` in the project folder and in `server/`, then copy `server/.env.example` to `server/.env` and fill it in:

- `ANTHROPIC_API_KEY`: for the chatbot (https://console.anthropic.com)
- `YVP_APP_KEY`: for the Bible pages (https://platform.youversion.com). Accept the license for each Bible version you want in the YouVersion portal.
- `ADMIN_EMAIL`: the only email that can create and use the admin account

### Admin sign-in

1. Start the API server. Until the admin account exists, it prints an **Admin setup code** in its console.
2. Open the admin page, enter the admin email, choose a password and enter the setup code.
3. Scan the QR code with an authenticator app (Google Authenticator, Microsoft Authenticator…) and enter the 6-digit code.

After that, signing in needs the password **and** a code from the app. If the phone is lost: stop the API server, run `npm run reset-admin` in `server/`, start it again and set up with the new code. Notes, files and messages are kept.

Admin data lives in `server/data/` (not in git): `db.json` for settings, notes and messages, and `drive/` for uploaded files. Back this folder up.
