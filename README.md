# Cloudfare Test

Starter React + Vite deployable on Cloudflare Workers, with Firebase Authentication and Firestore wired in.

## Stack

- Cloudflare Workers
- Workers Static Assets
- React + Vite
- Firebase Authentication
- Cloud Firestore

## Local development

1. Install dependencies:

```bash
npm install
```

2. Start the app:

```bash
npm run dev
```

3. Optional: run Firebase emulators:

```bash
npm run firebase:emulators
```

## Firebase

The Firebase project configured for this repo is:

- Project ID: `cloudflare-test-nabil-20260617`

Public web config is loaded from `.env.local`. The committed template is `.env.example`.

Auth and Firestore config-as-code live in:

- `firebase.json`
- `.firebaserc`
- `firestore.rules`
- `firestore.indexes.json`

Deploy Firebase auth config:

```bash
npm run firebase:auth:deploy
```

Deploy Firestore rules and indexes:

```bash
npm run firebase:firestore:deploy
```

## Cloudflare

Generate Worker types:

```bash
npm run cf-typegen
```

Deploy to Cloudflare:

```bash
npm run deploy
```

Cloudflare CLI authentication is required first:

```bash
npx wrangler login
```

## Onisep

Store your Onisep developer credentials as Cloudflare secrets:

```bash
npx wrangler secret put ONISEP_EMAIL
npx wrangler secret put ONISEP_PASSWORD
```

The Worker exposes a backend-only test route:

```text
/api/onisep/auth-status
```

This route authenticates against Onisep, caches the returned token in the Worker isolate,
and returns only the auth status and expiry time.

## Gemini chat

The chatbot calls Gemini from the Cloudflare Worker, so the API key stays server-side.

Local development:

1. Open `.dev.vars`
2. Add:

```text
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash
```

Production / deployed Worker:

```bash
npx wrangler secret put GEMINI_API_KEY
```

Optional model override:

```bash
npx wrangler secret put GEMINI_MODEL
```

The app exposes the Worker route:

```text
/api/chat/gemini
```
