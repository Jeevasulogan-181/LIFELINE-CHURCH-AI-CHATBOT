# Lifeline Church — API Proxy Server

This Express server securely proxies requests from the React frontend to the Anthropic API.
Your API key lives **only** on this server — it is never sent to the browser.

---

## Setup

### 1. Install dependencies
```bash
cd server
npm install
```

### 2. Add your API key
```bash
cp .env.example .env
```
Open `.env` and replace `your_anthropic_api_key_here` with your real key from:
👉 https://console.anthropic.com/

### 3. Start the server
```bash
# Development (auto-restarts on changes)
npm run dev

# Production
npm start
```

The server runs on **http://localhost:3001**

---

## Running the full project (dev)

You need **two terminals**:

**Terminal 1 — API server:**
```bash
cd server
npm install
npm run dev
```

**Terminal 2 — React frontend:**
```bash
cd ..         # back to project root
npm install
npm run dev
```

Then open **http://localhost:5173** in your browser.

Vite automatically forwards any `/api/*` requests from the frontend to the Express server on port 3001.

---

## Production deployment

When deploying (e.g. to a VPS, Railway, Render):
1. Deploy the `server/` folder as a Node.js service
2. Set `ANTHROPIC_API_KEY` and `ALLOWED_ORIGIN` as environment variables on the host
3. Update `ALLOWED_ORIGIN` to your production domain (e.g. `https://lifelinechurch.com`)
4. Build the React app (`npm run build`) and serve the `dist/` folder via Nginx or the same Node server
