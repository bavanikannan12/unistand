# UniStand – Unified Agile Collaboration Platform

UniStand is an AI-powered, web-based platform that integrates **Task Management**, **Communication**, **Documentation**, and **Automated Standups** into a single interface. Replace Jira, Slack, Confluence, and standup bots with one unified workspace.

## Features

- **Task Management** – Kanban boards, sprint planning, backlog management, task assignments
- **Automated Standups** – AI-driven prompts, team updates, and generated progress reports
- **Integrated Chat** – Real-time channels and messages (Socket.io)
- **Documentation Hub** – Project wiki with hierarchical pages
- **AI Assistant** – Chat with AI (Gemini) for planning, suggestions, and summaries
- **Role-based access** – Organizations, projects, and permissions

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS, Radix UI, Zustand, React Query, Socket.io client
- **Backend:** Node.js, Express, Prisma, MySQL, Passport (Google/GitHub OAuth), Socket.io, Google Gemini AI

## Prerequisites

- Node.js 18+
- MySQL 8+ (or use a cloud MySQL instance)
- Google OAuth credentials (optional, for login)
- GitHub OAuth credentials (optional, for login)
- Google Gemini API key (optional, for AI features)

## Quick Start

### 1. Clone and install

```bash
cd uni-stand
npm install --prefix client
npm install --prefix server
```

### 2. Database

Create a MySQL database and set the connection string:

```bash
cd server
cp .env.example .env
# Edit .env and set DATABASE_URL, e.g.:
# DATABASE_URL="mysql://USER:PASSWORD@localhost:3306/unistand"
npx prisma generate
npx prisma db push
```

### 3. Environment

Edit `server/.env`:

- `DATABASE_URL` – MySQL connection string (required)
- `JWT_SECRET` – Secret for JWT (required)
- `CLIENT_URL` – Frontend URL, e.g. `http://localhost:5173`
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` – For Google login
- `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` – For GitHub login
- `GEMINI_API_KEY` – For AI standup summaries and assistant

### 4. Run

**Terminal 1 – backend**

```bash
cd server
npm run dev
```

**Terminal 2 – frontend**

```bash
cd client
npm run dev
```

- App: **http://localhost:5173**
- API: **http://localhost:3001**

Sign in with Google or GitHub (after configuring OAuth). Create an organization in **Settings**, then create projects and use Standups, Kanban, Chat, Documents, and AI Assistant.

## Project Structure

```
uni-stand/
├── client/                 # Vite + React frontend
│   ├── src/
│   │   ├── components/     # UI and layout
│   │   ├── pages/          # Dashboard, Projects, Kanban, Standups, Chat, Documents, AI, Settings
│   │   ├── store/          # Zustand (auth, projects, tasks)
│   │   ├── services/       # API client, Socket.io
│   │   └── lib/
│   └── ...
├── server/                 # Express backend
│   ├── src/
│   │   ├── routes/         # auth, users, projects, tasks, standups, channels, documents, ai
│   │   ├── config/         # database, passport
│   │   ├── middleware/      # auth
│   │   ├── services/       # Gemini AI
│   │   └── socket/         # Socket.io handlers
│   ├── prisma/
│   │   └── schema.prisma   # Data models
│   └── ...
└── README.md
```

## API Overview

| Area        | Endpoints |
|------------|-----------|
| Auth       | `GET/POST /auth/*` (Google/GitHub OAuth, me, logout) |
| Users      | `GET/PUT /api/users/me`, `GET/POST /api/users/organizations` |
| Projects   | `GET/POST /api/projects`, `GET/PUT/DELETE /api/projects/:id` |
| Tasks      | `GET/POST /api/tasks`, `GET/PUT/DELETE /api/tasks/:id` |
| Standups   | `GET/POST /api/standups`, `GET /api/standups/today/:projectId`, `POST /api/standups/:id/respond`, `POST /api/standups/:id/summary` |
| Channels   | `GET/POST /api/channels`, `GET /api/channels/:id/messages`, `POST /api/channels/:id/messages` |
| Documents  | `GET/POST /api/documents`, `GET /api/documents/tree/:projectId`, `GET/PUT/DELETE /api/documents/:id` |
| AI         | `GET/POST /api/ai/conversations`, `POST /api/ai/chat`, `POST /api/ai/voice` |

Real-time: Socket.io for chat (`message:new`), task updates, and standup notifications.

## Phases (from spec)

- **Phase 1 – MVP:** Task dashboard, automated standup prompts, Jira-style task flow ✅
- **Phase 2:** Pilot feedback, meeting transcription, AI summaries ✅ (AI summaries in standups)
- **Phase 3:** Full rollout, advanced reporting, permissions, more integrations (future)

## License

MIT
