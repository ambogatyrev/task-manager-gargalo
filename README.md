# Task Manager

Single-project task manager for a small mobile-app team (owner, admin, developer, tester). Sprints, kanban, time tracking, dashboard analytics, magic-link auth, role-based access control, and audit logs.

## Stack

- **Frontend**: React 18 + Vite + TypeScript + Tailwind + TanStack Query + Recharts
- **Backend**: Firebase Cloud Functions (TS, gen 2)
- **DB**: Firestore (with security rules enforcing RBAC)
- **Auth**: Firebase Auth — email magic link, custom claims for role/status
- **Hosting**: Firebase Hosting

## Layout

```
.
├── firebase.json              # hosting + functions + emulators config
├── firestore.rules            # RBAC enforced server-side
├── firestore.indexes.json     # composite indexes for queries
├── functions/                 # Cloud Functions (auth hooks, admin callables)
└── web/                       # React app
```

## Domain model

| Collection      | Key fields |
|-----------------|------------|
| `users`         | role (owner/admin/developer/tester), status (pending/active) |
| `sprints`       | name, goal, startDate, endDate, status (planned/active/completed) |
| `tasks`         | title, description, priority, status (waiting/in_progress/in_review/done), source, assignee, sprintId, estimatedTime, externalId |
| `timeEntries`   | taskId, userId, startedAt, pausedAt, resumedAt, stoppedAt, duration, date, status |
| `auditLogs`     | entityType, entityId, action, actorId, before, after, source, at |
| `webhookEvents` | (reserved for future GitHub integration) |

### Task status state machine

```
waiting ──▶ in_progress ──▶ in_review ──▶ done
   ▲              │                │           │
   └──────────────┴────────────────┴───────────┘
       (admin/owner can override any → any)
```

Transitions go through the `transitionTask` callable, which validates and writes an audit log entry. Direct Firestore writes are still allowed by rules for ergonomics but bypass audit; prefer the callable.

### Roles

- **owner** — full read; create tasks; activate/complete sprints; view analytics
- **admin** — full CRUD; approve users; assign roles
- **developer** — read all; update own assigned tasks; log time
- **tester** — read all; create tasks; transition tasks (incl. in_review → done)

The first user to sign in becomes `admin` + `active` automatically (bootstrap). Subsequent users start as `developer` + `pending` and require admin approval.

## One-time setup

### 1. Create the Firebase project

1. https://console.firebase.google.com → Add project
2. Enable **Authentication** → Sign-in method → **Email link (passwordless)**
3. Enable **Firestore** (production mode, region near your team)
4. (Optional) Enable **Hosting**

### 2. Tooling

```bash
npm i -g firebase-tools
firebase login
```

### 3. Wire up the project ID

```bash
# replace placeholder in .firebaserc
firebase use --add   # pick your project, alias as "default"
```

### 4. Web env

```bash
cd web
cp .env.example .env
```

Fill in the Firebase web config from **Project settings → Your apps → SDK setup**:

```
VITE_FB_API_KEY=...
VITE_FB_AUTH_DOMAIN=<project-id>.firebaseapp.com
VITE_FB_PROJECT_ID=<project-id>
VITE_FB_APP_ID=...
VITE_FB_REGION=us-central1
```

### 5. Add the magic-link redirect domain

In Firebase Console → Authentication → Settings → **Authorized domains**, add `localhost` (already present) and your hosting domain (`<project-id>.web.app`).

### 6. Install deps

```bash
cd web && npm install
cd ../functions && npm install
```

## Local development

You'll typically want the Firebase emulators + Vite dev server.

```bash
# terminal 1: emulators (auth + functions + firestore)
firebase emulators:start

# terminal 2: web app
cd web && npm run dev
```

> If you use the emulators, point the SDK at them by adding `connectAuthEmulator` / `connectFirestoreEmulator` / `connectFunctionsEmulator` calls in `web/src/firebase.ts` behind a `if (import.meta.env.DEV)` guard. (Omitted in MVP to keep first deploy frictionless.)

## Deploy

```bash
# 1. Build & deploy functions (sets up identity hooks + callables)
firebase deploy --only functions

# 2. Deploy Firestore rules + indexes
firebase deploy --only firestore

# 3. Build & deploy web
cd web && npm run build && cd ..
firebase deploy --only hosting
```

Or all at once:

```bash
firebase deploy
```

## First-run flow

1. Visit `https://<project-id>.web.app/login`
2. Enter your email → click the magic link in your inbox
3. The first sign-in is auto-promoted to **admin** + **active**
4. Invite teammates — share the URL. They'll appear in `/admin/users` as **pending**.
5. Approve them and assign a role.
6. Create a sprint, create tasks, start tracking time.

## Audit & reliability

- Every status transition through `transitionTask` writes an `auditLogs` doc.
- Every admin action (`setUserRole`, `approveUser`) writes an `auditLogs` doc.
- Direct Firestore writes from the client are allowed for low-risk fields but constrained by `firestore.rules`.
- Custom claims are the source of truth for RBAC; the rules read `request.auth.token.role` / `.status`. Claims are kept in sync with the user doc by the `setUserRole` / `approveUser` callables and on first sign-in by `onUserCreate`.

## Future GitHub integration (deferred)

The schema reserves `tasks.externalId`, `tasks.externalSourceId`, `tasks.source: 'github'`, and the `webhookEvents` collection. To wire it up later:

1. Add a Cloud Function `githubWebhook` (HTTPS, verifies `X-Hub-Signature-256`, idempotent on `X-GitHub-Delivery`).
2. Parse `pull_request.opened` → set linked task to `in_review`; `pull_request.closed && merged` → set to `done`.
3. Append an `auditLogs` entry with `source: 'github'`.

The current build leaves status changes fully manual per project requirements.

## Known MVP simplifications

- Web app does not auto-connect to emulators; set the env to your real Firebase project for the simplest path. Add emulator hooks behind `import.meta.env.DEV` if needed.
- `actualTime` on tasks is computed on read by summing time entries (avoids write races). The denormalized field exists in the schema for future aggregation jobs.
- No drag-and-drop kanban (status is changed via the column dropdown). Easy to add `@dnd-kit/core` later.
- Single global "active" sprint at a time — the dashboard and `/sprint` view target the most recent active sprint.
- No comments on tasks yet.
