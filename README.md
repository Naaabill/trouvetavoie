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
