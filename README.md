# AccessX — Smart Entry. Secure Spaces.

AccessX is a full-stack, production-grade QR-based visitor management and smart access control platform built on the MERN stack (**MongoDB, Express.js, React + Vite, Node.js**). Designed for colleges, apartments, gated communities, offices, and industrial facilities, it replaces manual paper registers with cryptographic QR pass issuance, real-time host approvals, atomic gate entry/exit tracking, security alerting, and live operational analytics.

---

## Architecture & Security Highlights

- **Zero-Trust Backend Enforcement**: All authentication (JWT), role-based authorization (`ORG_ADMIN`, `SUPER_ADMIN`, `SECURITY`, `HOST`), and QR token validations are enforced strictly on the Express backend.
- **Opaque Cryptographic QR Tokens**: Digital passes encode an opaque HMAC-SHA256-derived token (`deriveOpaqueQrToken`) containing **zero personal visitor data**. Only the SHA-256 hash (`tokenHash`) is stored in MongoDB (`AccessPass`); raw tokens are never persisted in database records.
- **Atomic One-Time Entry Consumption**: `AccessPass.findOneAndUpdate` atomically transitions `usedForEntry: false -> true` to prevent simultaneous duplicate scans and pass reuse.
- **Rule-Based Security Alerting**: Automatically generates and notifies admins on expired QR scans, reused passes, revoked passes, cross-organization tokens, blocked visitor attempts, repeated failed scans, and visitors remaining inside past expected departure (`OVERSTAY_VISITOR`).
- **Rate Limiting & Hardening**: `helmet`, `cors`, `express-validator`, and `express-rate-limit` protect authentication, public QR registration, and gate validation endpoints.
- **Privacy & Scope**: Public entrance registration includes an explicit visitor privacy consent notice. External email/SMS providers and AI anomaly scoring are intentionally omitted in this MVP (in-app notifications and deterministic security rules are active).

---

## Project Structure

```text
AccessX/
├── backend/
│   ├── config/          # Environment and MongoDB connection setup
│   ├── controllers/     # REST API controllers (Auth, Visits, Passes, Access, Dashboards, Reports)
│   ├── middleware/      # JWT auth, RBAC authorization, validation, rate limiting, error handling
│   ├── models/          # Mongoose schemas (Organization, User, Visitor, VisitRequest, AccessPass, EntryLog, SecurityAlert, Notification)
│   ├── routes/          # Modular Express routers
│   ├── seed/            # Ramachandra College of Engineering demo data seeder
│   ├── services/        # QR token derivation, pass validation, notifications, overstay detection
│   ├── tests/           # Automated Node + Supertest end-to-end API integration tests
│   ├── utils/           # Crypto token helpers, code generators, CSV export sanitizer
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/  # UI primitives, DigitalPassCard, QrScannerModal (html5-qrcode)
│   │   ├── context/     # AuthContext
│   │   ├── layouts/     # Dark navy sidebar DashboardLayout
│   │   ├── pages/       # Landing, Login, PublicRegister, Admin, Security, Host, Approvals, Visitors, History, Alerts, Settings, Notifications
│   │   ├── services/    # Axios API client
│   │   └── utils/       # Day.js formatters and status badge maps
│   ├── .env.example
│   └── package.json
└── README.md
```

---

## Installation & Local Setup

### Prerequisites
- **Node.js** v18+ (tested on Node v26.12.1)
- **MongoDB** Community Server (`mongod`) running locally on `127.0.0.1:27017` (or a MongoDB Atlas URI)

### 1. Configure Environment Variables
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```
Update `JWT_SECRET` and `QR_TOKEN_SECRET` in `backend/.env` before deploying to production.

### 2. Install Dependencies
```bash
cd backend && npm install
cd ../frontend && npm install
```

### 3. Start MongoDB & Seed Demo Data
Ensure `mongod` is running locally, then run the reset/seed script for **Ramachandra College of Engineering**:
```bash
cd backend
npm run seed:reset
```

### 4. Start Backend & Frontend Servers
Terminal 1 (Backend API on `http://localhost:5001`):
```bash
cd backend
npm run dev
```

Terminal 2 (Frontend Vite app on `http://localhost:5173`):
```bash
cd frontend
npm run dev
```

---

## Demo Evaluation Credentials

All seeded users belong to **Ramachandra College of Engineering** (`slug: ramachandra-college`).

| Role | Name | Email | Password |
| :--- | :--- | :--- | :--- |
| **Organization Admin** | Dr. Ramesh Babu | `admin@ramachandra.edu` | `Admin@123` |
| **Security Guard 1** | Suresh Kumar | `guard1@ramachandra.edu` | `Security@123` |
| **Security Guard 2** | Mahesh Reddy | `guard2@ramachandra.edu` | `Security@123` |
| **Host (CSE HOD)** | Prof. Anitha Sharma | `cse.hod@ramachandra.edu` | `Host@123` |
| **Host (ECE Prof)** | Dr. Venkat Rao | `ece.prof@ramachandra.edu` | `Host@123` |
| **Host (MECH Prof)** | Prof. Kiran Desai | `mech.prof@ramachandra.edu` | `Host@123` |
| **Host (Placement)** | Ms. Priya Nair | `placement@ramachandra.edu` | `Host@123` |
| **Host (Registrar)** | Mr. Srinivas Murthy | `registrar@ramachandra.edu` | `Host@123` |

- **Public Entrance Registration URL**: `http://localhost:5173/register/ramachandra-college`
- **Reset Seed Data Anytime**: `cd backend && npm run seed:reset`

---

## API Endpoint Documentation

### Authentication (`/api/auth`)
- `POST /api/auth/login` — Authenticate staff user and return JWT + organization profile
- `GET /api/auth/me` — Fetch authenticated user and organization
- `POST /api/auth/logout` — Session logout acknowledgement

### Public Visitor Flow (`/api/public` & `/api/visitors/register`)
- `GET /api/public/organization/:slug?` — Fetch public org config, departments, categories, and active hosts
- `POST /api/public/register` (alias `POST /api/visitors/register`) — Submit public visitor request (rate-limited, validates consent & blocks duplicates)
- `GET /api/public/visits/:requestCode` — Check status & retrieve approved QR pass (verified by `claimSecret` or registered `mobile`)

### Organizations & Staff (`/api/organizations`, `/api/users`)
- `GET /api/organizations`, `GET /api/organizations/:id`, `PUT /api/organizations/:id`
- `GET /api/users`, `POST /api/users`, `PUT /api/users/:id`, `PATCH /api/users/:id/toggle`

### Visitors & Visit Requests (`/api/visitors`, `/api/visits`)
- `GET /api/visitors`, `POST /api/visitors`, `GET /api/visitors/:id`, `PUT /api/visitors/:id`, `PATCH /api/visitors/:id/block`
- `GET /api/visits`, `GET /api/visits/pending`, `GET /api/visits/:id`, `POST /api/visits`
- `PATCH /api/visits/:id/approve` — Approve request and issue cryptographic QR pass
- `PATCH /api/visits/:id/reject` — Reject request with reason (no pass issued)
- `PATCH /api/visits/:id/cancel` — Cancel visit and revoke associated pass

### QR Passes & Gate Entry/Exit (`/api/passes`, `/api/access`)
- `GET /api/passes/:id` — Retrieve pass metadata and QR PNG
- `POST /api/passes/validate` — Validate scanned QR token (and optionally check in atomically)
- `POST /api/passes/:id/revoke` — Revoke an active pass
- `POST /api/access/entry` — Atomic QR validation + check-in (`INSIDE`)
- `POST /api/access/exit` — Record visitor exit (`COMPLETED`)
- `GET /api/access/active`, `GET /api/access/history`

### Dashboards, Alerts, Notifications & Reports
- `GET /api/dashboard/admin`, `GET /api/dashboard/security`, `GET /api/dashboard/host`
- `GET /api/alerts`, `POST /api/alerts`, `PATCH /api/alerts/:id/resolve`
- `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`
- `GET /api/reports/visitors`, `GET /api/reports/analytics`, `GET /api/reports/export`

---

## Live Demonstration Guide (15-Step Evaluation Script)

1. **Admin Login**: Open `http://localhost:5173/login`, click **Fill** on `Dr. Ramesh Babu (Admin)` and sign in.
2. **Admin Dashboard**: Inspect live MongoDB KPI cards, Weekly Visitor Statistics, Visitor Categories, Daily Traffic, Entry/Exit Trends, Peak Hours, Pending Approvals, and Security Alerts.
3. **Entrance QR Poster**: Navigate to **Organization & QR -> Public Entrance QR Code** and open the public entrance URL (`/register/ramachandra-college`) in a new tab or smartphone.
4. **Visitor Registration**: Fill in Visitor Name, Mobile, Category, Department (`Computer Science & Engineering`), Host (`Prof. Anitha Sharma`), and Purpose; accept the privacy notice and submit.
5. **Pending Confirmation**: Note the generated `Request ID` (`REQ-2026-XXXX`) and the pending approval notice.
6. **Host Review**: Sign in as Host (`cse.hod@ramachandra.edu` / `Host@123`) in another browser/incognito window. View the incoming request on the Host Dashboard.
7. **Host Approval**: Click **Approve & Issue Pass**. The system creates an `AccessPass` with an opaque HMAC-derived token.
8. **Visitor Receives Pass**: Return to the visitor's tab (auto-polls or click **Refresh**). The **ACCESSX VISITOR PASS** with QR code appears. Copy the opaque token (or keep the QR visible for camera scan).
9. **Security Gate Scan**: Log in as Security Guard (`guard1@ramachandra.edu` / `Security@123`). Click **Scan QR Pass**.
10. **Gate Validation**: Scan the visitor's QR via camera or paste the opaque pass token and click **Validate & Check In**.
11. **Access Granted**: Backend validates signature, org, expiry, revocation, and single-use status, returning **ACCESS GRANTED**.
12. **Visitor Inside**: Visitor appears immediately in **Currently Inside Premises** (`INSIDE` status).
13. **Duplicate Scan Test**: Scan or submit the exact same QR token a second time -> backend returns **VISITOR ALREADY CHECKED IN** and logs a `REUSED_QR_SCAN` security alert.
14. **Record Exit**: Click **Record Exit** on the Security Console -> status changes to `COMPLETED` with calculated visit duration.
15. **Audit & Export**: Check **Visitor History** and **Admin Dashboard** to see updated counts, and click **Export CSV**.

---

## Automated Testing

Run the integration test suite (connects to `mongodb://127.0.0.1:27017/accessx_test`):
```bash
cd backend
npm test
```

---

## Known Limitations & P2 Roadmap

- **External Email / SMS Delivery**: Notification records are delivered in-app (`Notification` collection). SMTP / Twilio SMS dispatch is deferred to P2.
- **Hardware Boom-Barrier / Turnstile Relays**: Gate validation returns structured JSON decisions ready for future relay integration.
- **AI Anomaly Detection**: Security monitoring currently uses deterministic rules (expired, reused, revoked, wrong-org, blocked, repeated failures, overstay). Predictive ML scoring is deferred to P2.
