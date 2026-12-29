# Kissan Markaz — Agricultural Machinery & Skilled Operator Rental Marketplace

[![Live Website](https://img.shields.io/badge/Live%20Website-Firebase%20Hosting-27834B?style=flat-square)](https://kissanmarkaz-website.web.app)
[![Backend API](https://img.shields.io/badge/API-Render%20Express%205-132A1D?style=flat-square)](https://kissan-markaz-api.onrender.com/api/health)
[![Active Region](https://img.shields.io/badge/Active%20Region-Dera%20Ghazi%20Khan%20Division-F6C84C?style=flat-square)](https://kissanmarkaz-website.web.app/equipment)
[![Vulnerabilities](https://img.shields.io/badge/npm%20audit-0%20vulnerabilities-1F6D3D?style=flat-square)](https://kissan-markaz-api.onrender.com/api/health)

**Kissan Markaz** is a production-ready, full-stack agricultural mechanization marketplace designed and engineered to solve a real regional problem in **Dera Ghazi Khan Division, Punjab, Pakistan**: enabling farmers to quickly find and book **CNIC-verified farm machinery** (tractors, combine harvesters, seed drills, sprayers, water pumps) and **verified skilled operators** with transparent hourly, daily, or per-acre pricing, live GPS discovery, double-booking protection, and a **1% platform fee**.

---

## Why Kissan Markaz Was Built

During peak sowing and harvesting seasons across South Punjab (**Dera Ghazi Khan, Kot Chutta, Taunsa, Muzaffargarh, Kot Addu, Layyah, and Rajanpur**), farmers frequently lose crucial crop days searching for reliable machinery or drivers through unverified middlemen without clear pricing or schedule guarantees.

**Kissan Markaz** removes guesswork through verified accounts and flexible hiring:
- **Rent Machinery Only** (*"I don't need an operator"*) or **Add a Verified Operator** directly on the booking panel.
- **Hire Operators Separately** (`/operators`) for farmers who already have a machine and only need an experienced operator.
- **Highlighted "Operator Included" Offers** for machines where the owner bundles a mandatory driver at no extra charge.
- **Split Payment Accounting** when renting a machine from an Owner and hiring a separate Operator together—each party receives and verifies their exact payout share independently.
- **Mobile-First Responsive UI** tested across compact mobile viewports (`320px+`), tablets, and desktops with zero horizontal overflow.

---

## Tech Stack

| Layer | Technologies Used |
| :--- | :--- |
| **Frontend** | React 19 (`react`, `react-dom`), Vite 8, React Router 8, Tailwind CSS v4, Leaflet (`leaflet`) live GPS & interactive maps |
| **Backend API** | Node.js (ESM), Express 5 (`express`), Mongoose 9 (`mongoose`), Multer (`multer`) |
| **Auth & Security** | Firebase Authentication (`firebase` Web SDK + `firebase-admin` SDK), server-side `authorizeRoles`, 12-hour signed JWT fallback (`jsonwebtoken`), `bcryptjs`, per-account 15-minute lockout, NoSQL/XSS/scanner middleware, binary magic-bytes file verification |
| **Database** | MongoDB Atlas (14 Mongoose collections, GeoJSON `2dsphere` spatial index, ACID transactions via `runInTransaction`) |
| **Cloud Media Storage** | Cloudinary (`cloudinary` v2 SDK) with memory-buffer magic-byte checks & sandboxed local fallback |
| **Email & Intrusion Alerts** | HTTPS port-`443` Webhook Bridge (`onlinemanagerhi@gmail.com`) + Brevo/Resend/Nodemailer SMTP adapters |
| **Deployment & Uptime** | **Firebase Hosting** (frontend + Google Search multi-size PNG/ICO/SVG favicons + `site.webmanifest`), **Render** (auto-deploying backend API), UptimeRobot health monitoring (`/api/health`) |

---

## System Architecture & Data Flow

```mermaid
flowchart LR
    User["Farmer / Owner / Operator / Admin Browser"] -->|"HTTPS Static App"| FH["Firebase Hosting (React + Vite)"]
    FH -->|"Auth Sign-In / Password Reset"| FA["Firebase Authentication"]
    FH -->|"REST API + Bearer Token"| API["Render Express 5 API (server.js)"]
    API -->|"Security Headers + Sanitizer + Rate Limit"| SEC["Security & Intrusion Alert Layer"]
    API -->|"Verify ID Token & Sync Deletes"| FAdmin["Firebase Admin SDK"]
    API -->|"Magic-Bytes Check + Upload (<=5MB)"| CLD["Cloudinary CDN"]
    API -->|"HTTPS Port 443 Alert Bridge"| MAIL["Alert & Notification Email (onlinemanagerhi@gmail.com)"]
    API -->|"Mongoose ODM + ACID Transactions"| MDB[("MongoDB Atlas")]
```

---

## Where All Data Is Stored (Complete Storage Map)

| Data Category | Storage System | What Is Stored There |
| :--- | :--- | :--- |
| **Login Credentials & UIDs** | **Firebase Authentication** | Email/password credentials, password-reset tokens, Firebase `uid`. Synced on Admin delete (`FIREBASE_SERVICE_ACCOUNT_JSON`). |
| **Users & KYC Profiles** | **MongoDB Atlas (`users`)** | Codes (`FRM-`, `OWN-`, `OPR-`, `ADM-`), role, phone, WhatsApp, district/tehsil, GeoJSON coordinates, CNIC, farm/business info, KYC status, account suspension state, failed login counter/lockout timestamp, favorites. |
| **Machinery Fleet** | **MongoDB Atlas (`equipments`)** | `EQP-...` codes, machine specs, rates (Day/Hour/Acre), `operatorIncluded` offer flag, fuel/delivery terms, GeoJSON location, approval status, and `available` / `maintenance` / `inactive` status. |
| **Operators & Service Sections** | **MongoDB Atlas (`operators`)** | `OPR-...` code, driving license number, base service area, nested `machineryServices` (`SRV-...` code, `machineryType`, rates, experience years, separate uploaded `images`, per-service verification). |
| **Bookings & Price Splits** | **MongoDB Atlas (`bookings`)** | `KM-...` IDs, `bookingType` (`equipment` \| `operator`), date ranges, server-calculated `priceBreakdown` (`rental`, `operator`, `platformFee` 1%, `ownerPayable`, `operatorPayable`, `total`), dual payment statuses, condition photos, `statusHistory`. |
| **Split Payments & Proofs** | **MongoDB Atlas (`payments`)** | Separate records per `recipientRole` (`owner` or `operator`), JazzCash / EasyPaisa / Bank IBFT / Cash, TID reference, receipt screenshot URL, verification note. |
| **Availability & Maintenance** | **MongoDB Atlas (`availabilities`, `maintenancerecords`)** | Owner calendar date blocks and repair/servicing history logs. |
| **Reviews & Disputes** | **MongoDB Atlas (`reviews`, `disputes`)** | Strict 1-review-per-completed-booking ratings & evidence-backed dispute cases. |
| **Notifications, Logs & Config** | **MongoDB Atlas (`notifications`, `auditlogs`, `platformsettings`)** | Bell alerts with email delivery status, Admin moderation + `Security` intrusion audit trail, and global maintenance mode config. |
| **Locks & Rate Guards** | **MongoDB Atlas (`distributedlocks`, `ratelimitentries`)** | DB-backed TTL concurrency locks preventing double-bookings and sliding-window API rate limits. |
| **Uploaded Images & PDFs** | **Cloudinary CDN (`kissan-markaz`)** | Profile photos, CNIC scans, ownership books, machinery galleries, operator service photos, payment proofs, and dispute evidence (verified by file magic bytes). |

---

## Core Workflows & Admin Features

### 1. Customer / Farmer
- Browse **Machinery** (`/equipment`) and **Skilled Operators** (`/operators`) separately, or preview both directly on the **Home** page (`/`).
- Toggle **"I don't need an operator"** vs **"Add verified operator"** on any machine, or pick **"Offer · Operator Included"** listings.
- Live GPS discovery restricted to Dera Ghazi Khan Division (`Dera Ghazi Khan`, `Taunsa`, `Muzaffargarh`, `Kot Addu`, `Layyah`, `Rajanpur`), instant server price quote, printable **Booking Slip / Invoice (`KM-...`)**, split payment submission, and 1 review per booking.

### 2. Equipment Owner
- One-time owner KYC (`OWN-...`), then list multiple machines (`EQP-...`)—each reviewed individually by Admin.
- Block calendar dates, mark machines **Faulty / Maintenance** (hides them from public search immediately), log servicing records, assign verified operators, and confirm owner share payments.

### 3. Skilled Operator
- Add multiple dedicated machinery service sections (`SRV-...`) with separate experience, rates, notes, and uploaded machinery photos.
- Accept standalone operator bookings or machine-paired jobs, and verify operator share payment proofs.

### 4. Admin Control Center
- **2-Column Registered Users Directory & Full Inspector:** Dedicated **`Registered Users`** tab (alongside **`Equipment Owners`** and **`Farmers`** tabs) displaying a searchable/filterable user list on the left (ID, Name, Email, Role, KYC/Account status, quick **Full Details**, **Suspend/Restore**, **Delete**) and a sticky **Full Details Inspector** on the right (complete KYC documents, Owner's full machinery portfolio with per-machine moderation, and account controls).
- **1-Click Scheduled Maintenance Mode:** Enable/disable global maintenance banner and maintenance screen (`MaintenancePage`) with custom title, message, and resume ETA directly from Overview.
- **1% Commission Report & CSV Export:** Live monthly revenue/commission breakdown and full CSV booking export.
- **ACID Cascade Delete + Firebase Sync:** Deleting an Owner, Operator, or Farmer cleans all linked MongoDB records in an ACID transaction and deletes their Firebase Authentication account.

---

## Security Hardening & Real-Time Admin Attack Alerts

Kissan Markaz enforces defense-in-depth protections verified end-to-end against live production endpoints:

- **Strict Server-Side RBAC & Ownership Isolation:** Every `/api/admin/*`, `/api/getUser`, and `/api/audit-log` route enforces `protect` + `authorizeRoles("admin")`. Resource controllers verify record ownership (`farmer`, `owner`, `booked operator`, or `admin`), and public equipment queries strip private `ownershipDocument` fields.
- **Auth & Brute-Force Protection:** Firebase ID token verification (1h expiry) + 12-hour signed fallback JWTs, signup role-escalation rejection (blocks `"admin"` and duplicate-signup role switching), `12 req / 15m` auth rate limit, and **5-attempt / 15-minute per-account login lockout (`423 Locked`)**.
- **Request & Upload Sanitization:** Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`, `x-powered-by` disabled), `1mb` JSON limit, NoSQL `$`-operator & `__proto__` injection blocking, `<script>` XSS payload blocking, scanner path (`/.env`, `/.git`, `../`) rejection, magic-byte file verification (`JPG/PNG/WebP/PDF`), sandboxed static `/uploads` headers (`Content-Security-Policy: default-src 'none'; sandbox`), sanitized error responses, and strict origin CORS.
- **Unthrottled Admin Login & Intrusion Email Alerts:** Every **Admin Login Success**, **Admin Login Failure** (including wrong password on Firebase Auth fallback or `429`), and **`403` Unauthorized Admin Route Access** immediately records a `Security` `AuditLog` entry, updates the Admin Bell, and sends a `[Kissan Markaz Security]` email to the Admin security inbox with **PKT Date/Time, IP Address, IP City/Country Location, and Device/OS/Browser** details—with **zero cooldown** so repeated attack tries are never suppressed, while normal Farmer/Owner/Operator logins stay quiet.
- **Zero Known Package Vulnerabilities:** All `backend` and `react-professional` lockfile dependencies patched cleanly (`npm audit`: **0 vulnerabilities**).

---

## Project Folder Structure

```text
Kissan Markaz Website Project/
├── README.md
├── LICENSE
├── backend/
│   ├── config/              # MongoDB connection & Firebase Admin SDK setup
│   ├── controllers/         # Domain controllers (Admin, Booking, Dispute, Equipment, Operator, Payment, Review, Upload, User)
│   ├── middleware/          # protect, authorizeRoles, rateLimitMiddleware, securityMiddleware, maintenanceMiddleware
│   ├── models/              # Mongoose schemas (User, Equipment, Operator, Booking, Payment, Review, Dispute, AuditLog, etc.)
│   ├── routes/              # Modular Express 5 API routers (/api/*)
│   ├── utils/               # Pricing/conflict, expiry cron, ACID cascade delete, email/Cloudinary/lock/geo/securityAlert helpers
│   ├── server.js            # Express app, security middleware stack, and booking expiry scheduler
│   ├── Dockerfile
│   └── .env.example
└── react-professional/
    ├── public/              # Google-ready PNG/ICO/SVG favicons, site.webmanifest, robots.txt, sitemap.xml
    ├── src/
    │   ├── assets/team/     # Team portraits
    │   ├── components/      # Navbar, Footer, FileUploader, LocationPicker, EquipmentMap, MaintenancePage, Dashboards
    │   ├── config/          # Firebase client initialization
    │   ├── context/         # AuthContext
    │   ├── data/            # DG Khan Division & coming-soon Pakistan districts
    │   ├── pages/           # Home, EquipmentList, OperatorsList, ProductDetails, HowItWorks, AboutSupport, Dashboard, Auth pages
    │   └── utils/           # API client, Cloudinary uploads, formatters, SEO helper
    ├── firebase.json        # Firebase Hosting SPA rewrite config
    └── .env.example
```

---

## Local Setup & Production Deployment

### 1. Prerequisites
- Node.js `v20+`
- MongoDB Atlas URI
- Firebase Project (Authentication + Hosting)
- Cloudinary Account

### 2. Backend (`backend/`)
```bash
cd backend
npm install
cp .env.example .env
# Configure MONGO_URI, JWT_SECRET_KEY, FIREBASE_PROJECT_ID, FIREBASE_SERVICE_ACCOUNT_JSON,
# CLOUDINARY_*, SECURITY_ALERT_EMAIL, and EMAIL_WEBHOOK_URL / EMAIL_WEBHOOK_SECRET
npm run dev
```
API runs on `http://localhost:5001` (`GET /api/health` returns `{ ok: true }`).

### 3. Frontend (`react-professional/`)
```bash
cd react-professional
npm install
cp .env.example .env
# Configure VITE_API_URL=http://localhost:5001 and VITE_FIREBASE_* keys
npm run dev
```
Frontend runs on `http://localhost:5173`.

### 4. Production Deployment
- **Frontend (Firebase Hosting):**
  ```bash
  cd react-professional
  npm run lint && npm run build
  firebase deploy --only hosting
  ```
- **Backend (Render):** Auto-deploys from GitHub `main` (`backend/` root, `npm install`, `npm start`) with production environment variables configured in Render Dashboard.

---

## Meet the Team

Built by students at **COMSATS University Islamabad, Sahiwal Campus**:

| | Name | Role & Focus | Background |
| :---: | :--- | :--- | :--- |
| <img src="react-professional/src/assets/team/umar-bhatti.jpg" width="90" alt="Umar Farooq Bhatti" /> | **Umar Farooq Bhatti** | **Founder & Lead Full-Stack Developer** | 7th Semester **BS Computer Science** student at COMSATS University Islamabad, Sahiwal Campus, originally from **Dera Ghazi Khan**. Specializes in **Full Stack Development** and **Cyber Security**. Identified the agricultural machinery access gap in South Punjab and engineered Kissan Markaz end-to-end. |
| <img src="react-professional/src/assets/team/soban-rasheed.jpg" width="90" alt="Soban Rasheed" /> | **Soban Rasheed** | **Project Collaborator & Teammate** | **BS Computer Science** student at **COMSATS University Islamabad, Sahiwal Campus**. Collaborated across project refinement, workflow validation, and platform testing. |

---

## Customer Support

Have a question, verification inquiry, or issue on **Kissan Markaz**?
- **Customer Support Email:** [onlinemanagerhi@gmail.com](mailto:onlinemanagerhi@gmail.com)
- **Phone / WhatsApp Helpline:** `0332-6497663`
- **Website Support Page:** [https://kissanmarkaz-website.web.app/about](https://kissanmarkaz-website.web.app/about)

---

## License & Copyright

**All Rights Reserved.** Copyright © 2026 **Umar Farooq Bhatti**.  
This repository is published for educational, academic, and portfolio showcase purposes. No part of this codebase may be copied, redistributed, or used commercially without explicit written permission from the author. See [`LICENSE`](LICENSE) for details.

---

## Screenshots

### Homepage
![Homepage](screenshots/Screenshot_2026-12-29_160536.png)

### Machinery & Operators
![Machinery and Operators](screenshots/Screenshot_2026-12-29_160555.png)

### Equipment
![Equipment](screenshots/Screenshot_2026-12-29_160614.png)

### Admin Dashboard
![Admin Dashboard](screenshots/Screenshot_2026-12-29_160724.png)

### Bookings
![Bookings](screenshots/Screenshot_2026-12-29_160741.png)

### Maintenance
![Maintenance](screenshots/Screenshot_2026-12-29_160834.png)
