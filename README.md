# CP Rivalry Dashboard

Analytics and rivalry platform for competitive programmers. Link Codeforces, LeetCode and CodeChef, challenge a rival, and get practice problems aimed at your weakest topics.

**Stack:** React + Vite + TypeScript + Tailwind + Recharts (client) · Node + Express + Prisma (server) · PostgreSQL (Neon)

## Features

- **Auth**: bcrypt-hashed passwords, JWT sessions, enforced by backend middleware and frontend route guards.
- **Three platforms**: Codeforces (official API), LeetCode (public GraphQL), CodeChef (public profile page, best effort).
- **Dashboard**: rating history for all platforms on one chart, activity heatmap, streaks, solved-by-difficulty, topic mastery, verdict breakdown, recent contests.
- **Append-only history**: every sync writes a new timestamped `RatingSnapshot`. Nothing is overwritten.
- **Rivalry mode**: add any Codeforces handle as a rival. Compares 8 categories, overlays rating history, shows contests you both entered and who ranked higher, topic-by-topic comparison, and problems your rival solved that you haven't.
- **Weak-topic recommender**: scores every core tag from your submission history and recommends unsolved problems around your level, with a difficulty slider.
- **Safety**: helmet, CORS allow-list, request validation (zod), rate limiting, per-profile sync de-duplication, Codeforces 1-request-per-2s throttle.

## Setup

Requirements: Node 18+ and a PostgreSQL database (a free [Neon](https://neon.tech) project works).

```bash
npm install                 # root: installs concurrently
npm run install:all         # installs server + client (also runs prisma generate)

cp server/.env.example server/.env   # then fill in DATABASE_URL, DIRECT_URL, JWT_SECRET
npm run db:push             # creates the tables

npm run dev                 # API on :4000, web on :5173
```

Open http://localhost:5173, register, then go to **Accounts** and link your handles.

Run the unit tests with `npm test`.

## How the weak-topic score works

For every core tag (at least 200 problems in the Codeforces problemset):

| Signal | Weight | Meaning |
| --- | --- | --- |
| Level gap | 0.40 | Average of your 3 hardest solves in the tag vs your current rating + 100 |
| Failure rate | 0.35 | Share of attempted problems in the tag you never solved (shrunk towards 50% when attempts are few) |
| Coverage gap | 0.25 | Your solved count vs the median across core tags |

The top tags are then filled with unsolved problems rated between (rating rounded to 100) minus 100 and plus 200, shifted by the difficulty slider. Problems you attempted but never got accepted come first, then the ones most people have solved.

## API

All routes except `/health` and `/api/auth/*` need `Authorization: Bearer <token>`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Process + database check |
| POST | `/api/auth/register`, `/api/auth/login` | Create account / sign in |
| GET | `/api/auth/me` | Current user |
| GET | `/api/accounts` | Linked accounts |
| PUT / DELETE | `/api/accounts/:platform` | Link (`codeforces`, `leetcode`, `codechef`) or unlink |
| POST | `/api/accounts/sync` | Refresh every linked account |
| GET | `/api/dashboard` | Everything the dashboard renders |
| GET / POST | `/api/rivals` | List / add a rival (Codeforces handle) |
| DELETE | `/api/rivals/:profileId` | Stop tracking |
| POST | `/api/rivals/:profileId/sync` | Refresh the rival and you |
| GET | `/api/rivals/:profileId/compare` | Head-to-head data |
| GET | `/api/practice/recommendations?offset=0` | Weak topics + problem picks |

## Deploying

**API (Render, Railway, Fly):**
- Build: `npm install && npm run build`  ·  Start: `npm run db:push && npm start` (or use `prisma migrate` if you prefer migrations)
- Env: `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `CLIENT_ORIGIN` (your site URL), `NODE_ENV=production`
- Health check path: `/health`

**Client (Vercel, Netlify):**
- Root directory `client`, build `npm run build`, output `dist`
- Env: `VITE_API_URL=https://your-api-host`
- Add a rewrite of all paths to `/index.html` (single-page app routing)

## Known limits

- The first sync of a large Codeforces account downloads the full submission history and can take up to a minute. Later syncs fetch only the newest 1000 submissions.
- LeetCode's GraphQL endpoint is unofficial and can change or rate-limit.
- CodeChef has no public API. If their page layout changes, linking fails with a clear error and the other platforms keep working.
- LeetCode problem-level history isn't exposed publicly, so the weak-topic recommender and rivalry mode use Codeforces data only.
- Dates and streaks are computed in UTC.
