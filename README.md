# CRM Grid

A full-stack CRM application built with Next.js 14, MongoDB, Redis, and BullMQ.

## Tech Stack

- **Framework:** Next.js 14 (App Router, JavaScript)
- **Database:** MongoDB via Mongoose
- **Caching:** Redis via ioredis
- **Background Jobs:** BullMQ (bulk import, email sync, dashboard refresh, email send)
- **Auth:** Custom JWT RS256 (access 15min, refresh 30 days)
- **Frontend State:** TanStack Query v5
- **Drag & Drop:** @hello-pangea/dnd
- **UI:** Tailwind CSS, Framer Motion, Lucide React, Recharts
- **Email:** Resend API, Gmail OAuth2 integration

## Setup

### Prerequisites

- Node.js 20+
- Docker & Docker Compose (for MongoDB and Redis)

### Quick Start

```bash
# Clone the repository
git clone <repo-url>
cd crm-grid

# Start MongoDB and Redis
docker-compose up -d mongodb redis

# Install dependencies
npm install

# Configure environment variables
cp .env.local.example .env.local
# Edit .env.local with your values (see Environment Variables below)

# Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Docker (Full Stack)

```bash
# Build and start all services (app + MongoDB + Redis)
docker-compose up --build
```

## Environment Variables

Create a `.env.local` file:

```env
MONGODB_URI=mongodb://localhost:27017/crmgrid
REDIS_URL=redis://localhost:6379
JWT_PUBLIC_KEY="-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----"
JWT_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----\n...\n-----END RSA PRIVATE KEY-----"
JWT_ACCESS_TTL=900
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Optional: Gmail OAuth
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:3000/api/email/connect/gmail/callback

# Optional: Resend (email sending)
RESEND_API_KEY=

# Optional: S3 (email attachments)
AWS_S3_BUCKET=
AWS_REGION=us-east-1

# Optional: Email encryption
EMAIL_ENCRYPTION_KEY=your-32-byte-key-here-for-encrypt
```

### Generating JWT Keys

```bash
# Generate RSA key pair
openssl genrsa -out private.pem 2048
openssl rsa -in private.pem -pubout -out public.pem

# Copy contents to .env.local (replace newlines with \n)
```

## Project Structure

```
src/
├── app/
│   ├── (ui)/           # Main app layout (QueryClient, Auth)
│   │   ├── layout.js   # QueryClientProvider + AuthProvider
│   │   └── page.js     # Root page with view routing
│   └── api/            # API routes (46 endpoints)
│       ├── auth/       # Login, register, refresh, logout, password reset
│       ├── email/      # Gmail OAuth callback
│       ├── org/        # Organization CRUD
│       ├── teams/      # Teams, members, leads, pipelines, emails, activities, dashboard
│       └── users/      # Profile, avatar, password, preferences, email account
├── components/         # React components (Dashboard, Sidebar, Views, etc.)
├── hooks/              # TanStack Query hooks (one per domain)
│   ├── useAuth.js      # Auth context + mutations
│   ├── useLeads.js     # Lead CRUD + search + bulk import
│   ├── usePipelines.js # Pipeline CRUD + drag-drop (optimistic)
│   ├── useEmails.js    # Email CRUD + compose + sync (optimistic)
│   ├── useOnboarding.js # Onboarding checklist CRUD (optimistic)
│   ├── useDashboard.js # Dashboard data (5min auto-refresh)
│   ├── useActivities.js # Activity feed (infinite scroll)
│   └── ...
├── lib/                # Shared utilities
│   ├── api.js          # Frontend fetch wrapper (auto-refresh on 401)
│   ├── auth.js         # JWT sign/verify, team access assertion
│   ├── cache.js        # Redis cache get/set/invalidate (SCAN-based)
│   ├── db.js           # Mongoose connection (singleton, maxPoolSize=10)
│   ├── errors.js       # AppError class, standard error responses
│   ├── queue.js        # BullMQ queue definitions
│   ├── rbac.js         # Role-based access control
│   ├── redis.js        # ioredis singleton
│   └── utils.js        # cn() utility
├── models/             # Mongoose schemas
│   ├── Lead.js         # Lead with text search index
│   ├── Pipeline.js     # Pipeline with stages subdocs
│   ├── Email.js        # Email with category, attachments
│   ├── Activity.js     # Append-only activity log
│   ├── DashboardSnapshot.js
│   ├── OnboardingItem.js
│   └── ...
├── workers/            # BullMQ workers
│   ├── bulk-import.worker.js
│   ├── email-sync.worker.js
│   ├── email-send.worker.js
│   └── dashboard-refresh.worker.js
└── middleware.js       # Rate limiting (Redis sliding window)
```

## API Overview

All API routes follow: `verifyToken -> assertTeamAccess -> Redis cache -> Mongoose -> Redis set -> response`

| Category | Endpoints |
|----------|-----------|
| Auth | 6 (login, register, refresh, logout, forgot/reset password) |
| Teams | 5 (CRUD + settings) |
| Members | 4 (list, invite, remove, role change) |
| Leads | 7 (CRUD, search, bulk import, job status) |
| Pipelines | 7 (CRUD, stages, move, reorder) |
| Emails | 8 (list, detail, compose, read, star, category, sync, delete) |
| Onboarding | 3 (list/create, update, delete) |
| Dashboard | 1 (aggregated stats) |
| Activities | 2 (team feed, lead activities) |
| User | 5 (profile, avatar, password, preferences, email account) |
| OAuth | 2 (connect, callback) |
| Jobs | 1 (generic job status) |

## RBAC Roles

- **ADMIN** — Full access, can manage team settings and members
- **MANAGER** — Can create/delete pipelines, manage leads
- **SALES_REP** — Can manage own leads, move pipeline deals

## Smoke Test Checklist

1. Register new user + organization
2. Login -> access token received
3. Create a team
4. Add 3 leads
5. Move leads to different pipeline stages
6. Check dashboard -> stats updated
7. Check activity feed -> events logged
8. Connect email (Gmail) or create test emails manually
9. Onboarding checklist -> toggle items -> verify persistence
10. Logout -> access revoked

## License

All rights reserved. CRM Grid 2026.
