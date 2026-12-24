# Aether — AI Email

Premium sales-engagement workspace based on the **AI Email — Product Design** Figma: campaigns, sequences, unified inbox, pipeline, contacts, AI studio/strategy, deliverability, analytics, team permissions, and compliance.

## Stack

- Next.js App Router + TypeScript
- Postgres in production (`DATABASE_URL` via Cursor Apps); PGlite locally
- Cursor identity for private/team viewers
- Optional `OPENAI_API_KEY` for live AI drafts (sample drafts otherwise)

## Local

```bash
npm install
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Local identity is simulated (`cursor/identity.dev.js`).

## Security

- Server routes use `requireWorkspace` / role checks
- Inputs validated with Zod
- Parameterized SQL only
- Per-workspace authorization on every mutation
- Write APIs reserve a durable rate-limit slot before mutating
- AI drafts send redacted labels and a thread-available flag, never thread bodies
- No secrets in client bundles
