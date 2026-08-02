# CP Rivalry Dashboard

A full-stack web app that lets competitive programmers link their Codeforces handle and track their rating history in one place, laying the groundwork for head-to-head rivalry comparisons and multi-platform analytics (LeetCode, CodeChef) planned in future iterations.

## Features

- **Secure authentication** — signup/login with bcrypt password hashing and JWT-based sessions
- **Live Codeforces integration** — fetches real rating, rank, and profile data directly from the Codeforces public API
- **Historical snapshots** — every fetch is stored as its own timestamped record, not just overwritten, so rating history can be graphed over time
- **Protected routes** — both backend (JWT middleware) and frontend (route guards) restrict dashboard access to authenticated users only

**Planned:** LeetCode and CodeChef integration, head-to-head rivalry mode with live comparisons, and a weak-topic recommender based on solved-problem tag history.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, React Router |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL (hosted on Neon) |
| ORM | Prisma |
| Auth | JWT, bcrypt |

## Architecture

```
React (client) ──HTTP──> Express API (server) ──Prisma──> PostgreSQL (Neon)
                                │
                                └──axios──> Codeforces public API
```

## Getting Started

### Prerequisites
- Node.js 18+
- A free [Neon](https://neon.tech) PostgreSQL database

### 1. Clone and install

```bash
git clone https://github.com/<your-username>/cp-rivalry-dashboard.git
cd cp-rivalry-dashboard

cd server && npm install
cd ../client && npm install
```

### 2. Configure environment variables

Copy the example env files and fill in your real values:

```bash
cd server
cp .env.example .env
```
Fill in `DATABASE_URL` (from your Neon dashboard) and `JWT_SECRET` (generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).

```bash
cd ../client
cp .env.example .env
```
The default `VITE_API_URL` works for local development.

### 3. Set up the database

```bash
cd ../server
npx prisma generate
npx prisma migrate dev --name init
```

### 4. Run it

In one terminal:
```bash
cd server
npm run dev
```

In a second terminal:
```bash
cd client
npm run dev
```

Visit `http://localhost:5173`.

## API Endpoints

| Method | Endpoint | Auth required | Description |
|---|---|---|---|
| GET | `/api/health` | No | Health check |
| POST | `/api/auth/signup` | No | Create a new account |
| POST | `/api/auth/login` | No | Log in and receive a JWT |
| POST | `/api/stats/codeforces` | Yes | Fetch and save the user's Codeforces stats |
| GET | `/api/stats/me` | Yes | Get the user's latest saved Codeforces snapshot |

## License

MIT
