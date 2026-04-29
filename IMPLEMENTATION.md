# CRM Grid — Implementation Documentation

> Full-stack CRM built with Next.js 14.2 (App Router), MongoDB Atlas (Mongoose), React Query, Framer Motion, and Tailwind CSS.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14.2 (App Router, JavaScript) |
| Database | MongoDB Atlas via Mongoose |
| Auth | RS256 JWT (access token) + HttpOnly refresh token cookie |
| State / Data Fetching | TanStack React Query v5 |
| Styling | Tailwind CSS |
| Animations | Framer Motion |
| Charts | Recharts |
| Drag & Drop | @hello-pangea/dnd |
| Validation | Zod |
| Password Hashing | bcryptjs |
| Rate Limiting | In-memory sliding window (Edge-compatible) |

---

## Project Structure

```
src/
├── app/
│   ├── (auth)/               # Login & Register pages
│   ├── (ui)/                 # Main app shell (page.js)
│   ├── api/                  # All API routes
│   └── layout.js
├── components/               # UI components
├── hooks/                    # React Query hooks
├── lib/                      # Utilities (auth, db, errors, cache)
├── models/                   # Mongoose models
├── workers/                  # Background job workers
└── middleware.js             # Edge rate limiter
```

---

## Database Models

### User
| Field | Type | Notes |
|---|---|---|
| organizationId | ObjectId → Organization | required |
| firstName, lastName | String | required |
| email | String | unique, lowercase |
| passwordHash | String | bcrypt hashed, select: false |
| role | Enum | ADMIN / MANAGER / SALES_REP |
| avatarUrl | String | optional |
| emailNotifications | Boolean | default: true |
| dailySummary | Boolean | default: true |
| passwordResetToken | String | for forgot-password flow |

### Organization
| Field | Type | Notes |
|---|---|---|
| name | String | required |

### Team
| Field | Type | Notes |
|---|---|---|
| organizationId | ObjectId → Organization | required |
| name | String | required |
| members | Array | [{userId, role, joinedAt}] |
| settings | Object | {autoAddToPipeline} |

### Lead
Fields: title, company, email, phone, value, status, source, labels, notes, assignedTo, teamId, sourceChannel, sourceChannelId, timestamps.

### Pipeline
Embedded stages array. Each stage has: name, position, leads [{leadId, position}].

### Activity
Fields: teamId, userId, leadId, type (LEAD_CREATED / LEAD_UPDATED / LEAD_DELETED / PIPELINE_MOVE / EMAIL_SENT / EMAIL_RECEIVED / CALL_LOGGED / NOTE_ADDED / STAGE_CHANGED), description, metadata.

### Email
Fields: teamId, userId, subject, from, to, body, folder (INBOX/SENT/DRAFTS/ARCHIVE), isRead, isStarred, leadId, timestamps.

### EmailAccount
Fields: userId, provider, accessToken, refreshToken, email, connectedAt.

### OnboardingItem
Fields: teamId, leadId, title, description, status (pending/in_progress/completed/skipped), dueDate, assignedTo, order.

### Invite
| Field | Type | Notes |
|---|---|---|
| organizationId | ObjectId → Organization | required |
| email | String | invite target |
| role | Enum | ADMIN / MANAGER / SALES_REP |
| token | String | unique, 32-byte hex |
| invitedBy | ObjectId → User | required |
| expiresAt | Date | 72 hours from creation |
| acceptedAt | Date | null until accepted |

### DashboardSnapshot
Cached dashboard metrics per team: totalLeads, activeDeals, pipelineValue, wonDeals, revenueByMonth, leadSources, pipelineStages, changes.

### RefreshToken
Fields: token (sha256 hashed), userId, expiresAt.

---

## API Routes

### Authentication — `/api/auth`

| Method | Route | Description |
|---|---|---|
| POST | `/api/auth/register` | Create org + user + default team + pipeline. Accepts: firstName, lastName, email, password, orgName |
| POST | `/api/auth/login` | Returns access token + sets refresh token cookie |
| POST | `/api/auth/logout` | Clears refresh token |
| POST | `/api/auth/refresh` | Rotates refresh token, returns new access token |
| POST | `/api/auth/forgot-password` | Generates reset token |
| POST | `/api/auth/reset-password` | Resets password with token |

### Users — `/api/users/me`

| Method | Route | Description |
|---|---|---|
| GET | `/api/users/me` | Get current user profile |
| PATCH | `/api/users/me` | Update profile |
| PATCH | `/api/users/me/password` | Change password |
| PATCH | `/api/users/me/preferences` | Update notification preferences |
| POST | `/api/users/me/avatar` | Upload avatar |
| GET/POST | `/api/users/me/email-account` | Get/connect email account |
| POST | `/api/users/me/email-account/connect` | Initiate OAuth connect |

### Organization — `/api/org`

| Method | Route | Description |
|---|---|---|
| GET | `/api/org` | Get org details |
| PATCH | `/api/org` | Update org name (ADMIN only) |
| GET | `/api/org/members` | List all org members |
| POST | `/api/org/members` | Directly add a new member (ADMIN only) — creates user account instantly |
| DELETE | `/api/org/members/:userId` | Remove member (ADMIN only, cannot remove self) |
| PATCH | `/api/org/members/:userId/role` | Change member role (ADMIN only) |
| POST | `/api/org/members/invite` | Generate 72-hour invite link (ADMIN only) |
| GET | `/api/org/members/invite` | List pending invites (ADMIN only) |
| GET | `/api/org/members/invite/accept?token=` | Validate invite token |
| POST | `/api/org/members/invite/accept` | Accept invite + create account |

### Teams — `/api/teams`

| Method | Route | Description |
|---|---|---|
| GET | `/api/teams` | List teams for current user |
| POST | `/api/teams` | Create team |
| GET/PATCH/DELETE | `/api/teams/:teamId` | Get / update / delete team |
| GET/PATCH | `/api/teams/:teamId/settings` | Team settings (autoAddToPipeline) |
| GET/POST | `/api/teams/:teamId/members` | List / add team members |
| DELETE | `/api/teams/:teamId/members/:userId` | Remove team member |
| PATCH | `/api/teams/:teamId/members/:userId/role` | Change team member role |
| POST | `/api/teams/:teamId/members/invite` | Invite to team |

### Leads — `/api/teams/:teamId/leads`

| Method | Route | Description |
|---|---|---|
| GET | `/leads` | List leads (pagination, filters, sort) |
| POST | `/leads` | Create lead |
| GET/PATCH/DELETE | `/leads/:leadId` | Get / update / delete lead |
| GET | `/leads/search` | Full-text search |
| POST | `/leads/bulk` | Bulk import (CSV) — async job |
| GET | `/leads/bulk/:jobId` | Poll bulk import job status |
| GET/POST | `/leads/:leadId/activities` | Lead activity log |
| GET/POST | `/leads/:leadId/onboarding` | Lead onboarding items |
| PATCH/DELETE | `/leads/:leadId/onboarding/:itemId` | Update / delete onboarding item |

### Pipelines — `/api/teams/:teamId/pipelines`

| Method | Route | Description |
|---|---|---|
| GET/POST | `/pipelines` | List / create pipelines |
| GET/PATCH/DELETE | `/pipelines/:pipelineId` | Get / update / delete pipeline |
| PATCH | `/pipelines/:pipelineId/move` | Atomic lead move between stages (removes from ALL stages before inserting) |
| POST | `/pipelines/:pipelineId/stages` | Add stage |
| PATCH/DELETE | `/pipelines/:pipelineId/stages/:stageId` | Update / delete stage |
| PATCH | `/pipelines/:pipelineId/stages/reorder` | Reorder stages |

### Emails — `/api/teams/:teamId/emails`

| Method | Route | Description |
|---|---|---|
| GET | `/emails` | List emails (folder filter, pagination) |
| POST | `/emails/compose` | Send/save email |
| POST | `/emails/sync` | Sync emails from connected account |
| GET/DELETE | `/emails/:emailId` | Get / delete email |
| PATCH | `/emails/:emailId/read` | Mark read/unread |
| PATCH | `/emails/:emailId/star` | Toggle star |
| PATCH | `/emails/:emailId/category` | Move to folder |

### Dashboard & Activities

| Method | Route | Description |
|---|---|---|
| GET | `/api/teams/:teamId/dashboard` | Dashboard metrics snapshot |
| GET | `/api/teams/:teamId/activities` | Team activity feed (infinite scroll) |
| GET | `/api/teams/:teamId/jobs/:jobId` | Background job status |

---

## Frontend Components

### `Views.jsx`
The main component file containing all view components:

#### `Leads`
- Full leads table with search, filters (status, source, label), sort
- Add lead drawer with all fields
- Lead detail drawer with tabs: Notes, Communications, Updates, Contract Details, Documents, Milestones
- Bulk import via CSV file upload (async job with polling)
- "Add to Pipeline" button — disabled/grayed when lead already in a pipeline

#### `PipelineView`
- Kanban board with drag-and-drop between stages
- Lead cards with value, company, labels
- Pipeline selector (multiple pipelines per team)
- Lead detail modal (rendered via `createPortal` to escape stacking context)
- Modal tabs: Communications, Updates, Contract Details, Documents, Milestones

#### Lead Detail Modal / Drawer Features
- **Communications tab** — email thread view
- **Updates tab** — activity log
- **Contract Details tab** — source channel, channel ID, value fields
- **Documents tab**
  - File grid with name, size, type
  - Upload File button → modal with file picker (drag zone), shows selected file preview
  - Three-dot menu on each file → Download / Delete dropdown
- **Milestones tab**
  - List of milestones with status badges (Completed / In Progress / Pending)
  - Add Milestone button → popup modal with Title, Due Date, Status fields

#### `Activities`
- Infinite scroll activity feed
- Activity type icons and descriptions

#### `Inbox`
- Email client with folder tabs (Inbox, Sent, Drafts, Archive)
- Compose modal
- Star, read/unread, delete actions

#### `Settings`
Four tabs: **Profile**, **Members**, **Pipeline**, **Dashboard**

**Members tab:**
- Table of all org members: avatar initials, name, email, role badge, join date
- Role change dropdown (inline, admin only)
- Remove member button (admin only, cannot remove self)
- Pending invites section (shows unaccepted invites with expiry)
- **Add Member button** → modal with two tabs:
  - *Add Directly*: first name, last name, email, password, role → instantly creates account
  - *Invite via Link*: email + role → generates 72-hour invite link with copy button

**Pipeline tab:**
- Create, rename, delete pipelines
- Add, rename, delete stages within each pipeline

#### `Onboarding`
- Per-lead onboarding checklist
- Status tracking (pending / in progress / completed / skipped)

### `Dashboard.jsx`
- Stat cards: Total Leads, Active Deals, Pipeline Value, Won Deals (with trend indicators)
- Revenue Trend area chart (last 6 months)
- Lead Sources donut chart
- Pipeline Summary horizontal bar chart
- Recent Activity feed (last 4 activities)

### `Sidebar.jsx`
- Navigation: Dashboard, Leads, Pipeline, Inbox, Activities, Onboarding, Settings
- Organization name + team switcher
- User avatar + logout

### `Header.jsx`
- Global search
- User profile shortcut

### `Inbox.jsx`
- Standalone inbox component (also accessible from sidebar)

### `Onboarding.jsx`
- Onboarding checklist component

### `StatCard.jsx`
- Reusable stat card with label, value, change %, trend arrow, icon

---

## Hooks

| Hook File | Exports |
|---|---|
| `useAuth.js` | AuthProvider, useAuth (login, register, logout, refreshSession) |
| `useUser.js` | useUser, useUpdateUser, useChangePassword |
| `useOrg.js` | useOrg, useUpdateOrg |
| `useOrgMembers.js` | useOrgMembers, usePendingInvites, useAddMember, useInviteMember, useRemoveMember, useChangeMemberRole |
| `useTeams.js` | useTeams, useTeamSettings, useUpdateTeamSettings |
| `useLeads.js` | useLeads, useCreateLead, useUpdateLead, useDeleteLead, useSearchLeads, useBulkImportLeads |
| `usePipelines.js` | usePipelines, useCreatePipeline, useUpdatePipeline, useDeletePipeline, useMoveLead, useAddStage, useUpdateStage, useDeleteStage |
| `useActivities.js` | useActivities (infinite query) |
| `useEmails.js` | useEmails, useSendEmail, useUpdateEmail, useDeleteEmail |
| `useDashboard.js` | useDashboard |
| `useOnboarding.js` | useOnboarding, useCreateOnboardingItem, useUpdateOnboardingItem, useDeleteOnboardingItem |
| `useJob.js` | useJobStatus (polls job until complete) |

---

## Lib Utilities

| File | Purpose |
|---|---|
| `lib/auth.js` | signAccessToken (RS256), verifyToken, assertTeamAccess |
| `lib/db.js` | Mongoose connection with global cache, maxPoolSize: 10 |
| `lib/errors.js` | AppError class, throwNotFound/throwForbidden/throwConflict, handleApiError |
| `lib/api.js` | apiFetch (attaches Bearer token), setAccessToken/getAccessToken |
| `lib/cache.js` | cacheInvalidate helper |
| `lib/utils.js` | cn() (clsx + tailwind-merge) |
| `lib/rbac.js` | Role-based access control helpers |
| `lib/queue.js` | BullMQ queue setup |
| `lib/redis.js` | Redis client |

---

## Middleware

**`src/middleware.js`** — Edge-compatible in-memory sliding window rate limiter (no Node.js dependencies):

| Route Pattern | Limit |
|---|---|
| `/api/auth/*` | 10 requests / minute |
| `*/bulk*` | 5 requests / hour |
| `*/emails/sync*` | 1 request / 5 minutes |
| All other `/api/*` | 300 requests / minute |

---

## Background Workers

| Worker | Purpose |
|---|---|
| `bulk-import.worker.js` | Processes CSV bulk lead imports asynchronously |
| `dashboard-refresh.worker.js` | Refreshes dashboard snapshot cache |
| `email-send.worker.js` | Queues and sends outbound emails |
| `email-sync.worker.js` | Syncs emails from connected provider |

---

## Authentication Flow

1. **Register** — creates Organization + User (role: ADMIN) + default Sales Team + default Pipeline (5 stages)
2. **Login** — returns RS256 access token (15 min) + sets `crm_refresh` HttpOnly cookie (30 days)
3. **Refresh** — `POST /api/auth/refresh` rotates refresh token silently
4. **Session restore** — on app mount, `refreshSession()` is called; if it fails, redirects to `/login`
5. **Token payload** — `{ sub, email, orgId, teamIds[], role }`

---

## Org Member Management Flow

### Add Directly (Admin only)
1. Admin clicks **Add Member** → fills form (name, email, password, role)
2. `POST /api/org/members` creates User in the org + adds to first team
3. Member appears in list immediately

### Invite via Link (Admin only)
1. Admin enters email + role → `POST /api/org/members/invite` generates token
2. 72-hour invite URL displayed with copy button
3. Recipient opens `/invite?token=xxx`
4. `GET /api/org/members/invite/accept?token=` validates token, returns org name + email
5. Recipient fills in name + password → `POST /api/org/members/invite/accept` creates account + joins team

---

## Pipeline Lead Move — Atomic Logic

`PATCH /api/teams/:teamId/pipelines/:pipelineId/move`

- Removes lead from **ALL stages** before inserting into destination (prevents duplicates across stages)
- Re-indexes positions in both source and destination stages
- Logs `PIPELINE_MOVE` activity
- Invalidates `pipelines:teamId*` and `dashboard:teamId*` cache keys

---

## Key Design Decisions

- **No TypeScript** — project uses JavaScript throughout
- **Edge-compatible middleware** — replaced ioredis with in-memory rate limiter to avoid Node.js APIs in Edge runtime
- **createPortal for modals** — lead detail modals render into `document.body` to escape `overflow-y-auto` stacking context on `<main>`
- **Mongoose async pre-save** — hooks use `async function()` without `next` parameter (Mongoose 7+ pattern)
- **RS256 JWT** — asymmetric keys stored in `.env.local` with `\n`-escaped newlines
- **Lean queries** — all read-only DB queries use `.lean()` for performance
- **Seed script** — `scripts/seed.js` populates all modules with realistic dummy data
