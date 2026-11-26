# STUDY MATE v2 – Student Q&A Assistant (100% free AI)

A static chat frontend plus one serverless function. The AI key lives only on the server.
Uses a FREE provider (Groq by default). No credit card needed.

```
public/index.html   chat app (history, new/clear chat, copy, dark/light, 2/5/10 marks)
public/qr.html      generates the QR code for your live site
api/chat.js         backend: calls the free AI API, validates input, rate-limits
server.js           local dev server        test.js  offline tests
```

## 1. Get a FREE API key (Groq, about 2 minutes)
1. Go to https://console.groq.com and sign up (Google / GitHub login works).
2. Open **API Keys → Create API Key**, name it `study-mate`, copy the key (starts with `gsk_`).

Backups (optional): `GEMINI_API_KEY` from https://aistudio.google.com/apikey or
`OPENROUTER_API_KEY` from https://openrouter.ai/keys. If you set several, the next one is
used automatically when one is busy.

## 2. Deploy on Vercel
1. Push these files to a GitHub repo (keep the folder structure; `package.json` must be at the root).
2. vercel.com → **Add New → Project** → import the repo → **Framework Preset: Other** → Deploy.
3. **Settings → Environment Variables** → add `GROQ_API_KEY` = your key → Save.
4. **Deployments → ⋯ → Redeploy**.

## 3. Run locally (optional)
```
cp .env.example .env     # paste your key
npm run dev              # http://localhost:3000
npm test                 # offline tests, no key needed
```

## 4. QR code
Open `https://YOUR-URL/qr.html` → **Download QR as PNG**.

## Notes
- Chat history is stored in each student's own browser.
- Free tiers have rate limits; the app allows 20 questions per minute per IP.
