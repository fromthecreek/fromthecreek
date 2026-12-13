# Soccer Pro

Private family youth-soccer coaching app for two kids. Parent (Cursor sign-in) owns all edits; kids get a simple read-only **My Progress** view. No public pages, sharing, ads, or tracking.

## Stack

- **Next.js 15** (App Router) + TypeScript + Tailwind
- **Postgres** via Cursor Apps (`cursor-app.json`); local **PGlite** in `.pglite/` when `DATABASE_URL` is unset
- Private **photos/videos** stored in Postgres (`media_files`), served only through authenticated `/api/media/[id]`
- **Cursor identity** (`cursor/identity.js`) for the signed-in parent — no custom passwords
- Optional **OpenAI** vision (`OPENAI_API_KEY`) for clip tips; mock tips when unset

## Run locally

```bash
npm install
env -u DATABASE_URL npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Locally you see the simulated parent from `cursor/identity.dev.js` (not a real login).

Demo kids **Maya (10)** and **Leo (9)** auto-seed on first load. Use **Clear & reload demo kids** on the home screen, or:

```bash
# stop the dev server first (PGlite is single-writer)
env -u DATABASE_URL npm run reset
```

## Where data lives

| Data | Location |
| --- | --- |
| Players, games, skills, badges, practice plans | Postgres (prod) / `.pglite/` (local) |
| Photos & video clips | `media_files` table (bytea), private API only |
| AI tips | `video_feedback` rows linked to clips |

`.pglite/` is gitignored and never published.

## Secrets

Bind via Cursor Apps (never paste keys in chat, never hardcode):

- **`OPENAI_API_KEY`** — OpenAI API key from [platform.openai.com](https://platform.openai.com) for real video tips. Without it, the app uses friendly sample tips.

Platform sets `DATABASE_URL`, `CURSOR_APP_ID`, and `CURSOR_APP_IDENTITY_ISSUER` on publish. Do not put those in `.env`.

## AI video cost

About **$0.01–0.03 per clip** with `gpt-4o-mini` (2–3 still frames extracted in the browser). Mock tips are free when the key is unset.

## Publish (when Kevin approves)

1. Commit & push this branch.
2. Choose **private** (or team) visibility in the publish dialog.
3. Add `OPENAI_API_KEY` under [Apps → App Secrets](https://cursor.com/dashboard/apps/security/secrets) if you want live tips.
4. Do **not** publish until Kevin explicitly says so.

## Features

1. Player pages (name, photo, age, team, position, jersey, season goals)
2. Game log + season totals / averages + trend chart
3. Skill tracker (juggle, cone, wall pass, shooting, sprint) + charts + badges
4. Video feedback (≤30s) with tips + drill on the player timeline
5. Practice plans (15–20 min backyard sessions from weak skills + game notes)
6. Dashboard + kid read-only progress view
