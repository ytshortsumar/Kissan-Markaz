# Kissan Markaz — Agricultural Machinery & Skilled Operator Rental Marketplace

[![Live App](https://img.shields.io/badge/Live%20Website-Firebase%20Hosting-27834B?style=flat-square)](https://kissanmarkaz-website.web.app)
[![Backend API](https://img.shields.io/badge/API-Render%20Express%205-132A1D?style=flat-square)](https://kissan-markaz-api.onrender.com/api/health)
[![Region](https://img.shields.io/badge/Active%20Region-Dera%20Ghazi%20Khan%20Division-F6C84C?style=flat-square)](https://kissanmarkaz-website.web.app/equipment)

**Kissan Markaz** is a full-stack agricultural mechanization marketplace designed and engineered to solve a real regional challenge in **Dera Ghazi Khan Division, Punjab, Pakistan**: helping farmers quickly locate **CNIC-verified farm machinery** (tractors, combine harvesters, seed drills, sprayers, water pumps) and **verified skilled operators** with transparent per-hour, per-day, or per-acre pricing, live GPS discovery, double-booking protection, and only a **1% platform fee**.

---

## Why Kissan Markaz Was Built

During peak sowing and harvesting windows across South Punjab (Dera Ghazi Khan, Kot Chutta, Taunsa, Muzaffargarh, Kot Addu, Layyah, and Rajanpur), farmers often lose critical crop days searching for trustworthy machinery owners or skilled drivers—frequently relying on unverified middlemen with unclear pricing and no schedule guarantee.

**Kissan Markaz** solves this directly by separating and verifying every participant:
- **Rent Machinery Only** (*"I don't need an operator"*) or **Add a Skilled Operator** when booking equipment.
- **Hire Operators Separately** (`/operators`) for farmers who already own machinery and only need a verified operator.
- **Highlighted "Operator Included" Offers** for machines whose owner provides a mandatory included driver at zero extra fee.
- **Split Payment Accounting** when a farmer books a machine from an Owner and hires a separate Operator in the same booking—each party receives and verifies their exact payment share separately.

---

## Tech Stack

| Layer | Technologies Used |
| :--- | :--- |
| **Frontend** | React 19 (`react`, `react-dom`), Vite 8, React Router 8, Tailwind CSS v4, Leaflet (`leaflet`) for live GPS & interactive maps |
| **Backend API** | Node.js (ESM), Express 5 (`express`), Mongoose 9 (`mongoose`), Multer (`multer`) |
| **Authentication & Security** | Firebase Authentication (`firebase` Web SDK + `firebase-admin` SDK), Role-based authorization middleware, JSON Web Token fallback (`jsonwebtoken`), `bcryptjs` |
| **Database** | MongoDB Atlas (13 structured Mongoose collections + GeoJSON `2dsphere` spatial indexing + ACID transactions) |
| **Media & Document Cloud** | Cloudinary (`cloudinary` v2 SDK) with Multer memory upload & local `/uploads` dev fallback |
| **Email & Alert Delivery** | HTTPS Webhook Bridge (Google Apps Script / Brevo / Resend port `443`) + Nodemailer SMTP (`nodemailer`) fallback |
| **Deployment & Monitoring** | Frontend on **Firebase Hosting**, Backend on **Render**, Health check `/api/health` monitored via UptimeRobot |

---

## System Architecture & Data Flow

```mermaid
flowchart LR
    User["Farmer / Owner / Operator / Admin Browser"] -->|"HTTPS Static App"| FH["Firebase Hosting (React + Vite)"]
    FH -->|"Auth Sign-In / Password Reset"| FA["Firebase Authentication"]
    FH -->|"REST API + Firebase ID Token"| API["Render Express 5 API (server.js)"]
    API -->|"Verify ID Token & Sync Deletes"| FAdmin["Firebase Admin SDK"]
    API -->|"Upload Photos & KYC Docs (<=5MB)"| CLD["Cloudinary CDN"]
    API -->|"HTTPS Port 443 POST"| MAIL["Google Apps Script / Brevo Webhook (onlinemanagerhi@gmail.com)"]
    API -->|"Mongoose ODM + ACID Sessions"| MDB[("MongoDB Atlas (13 Collections)")]
```

---

## Where All Data Is Stored (Complete Storage Map)

Understanding exactly where every piece of information lives:

| Data Category | Storage System | What Is Stored There |
| :--- | :--- | :--- |
| **Accounts & Login Credentials** | **Firebase Authentication** | Email/password login hashes, password reset flows, Firebase `uid`. Synced with MongoDB Admin delete (`FIREBASE_SERVICE_ACCOUNT_JSON`). |
| **Users & KYC Profiles** | **MongoDB Atlas (`users`)** | Assigned IDs (`FRM-`, `OWN-`, `OPR-`, `ADM-`), role, `firebaseUid`, phone, WhatsApp, district/tehsil, live GeoJSON coordinates, CNIC number, farm details, business details, KYC verification status (`not_submitted` / `pending` / `approved` / `changes_requested` / `rejected`), `accountStatus` (`active` / `suspended`), favorites. |
| **Machinery Fleet** | **MongoDB Atlas (`equipments`)** | `EQP-...` codes, machine specs (brand, model, HP, year, reg/serial no), daily/hourly/acre rates, `operatorIncluded` offer flag, `fuelIncluded`, GeoJSON coordinates, `verificationStatus`, `status` (`available` / `maintenance` / `inactive`). |
| **Operators & Multi-Machine Services** | **MongoDB Atlas (`operators`)** | `OPR-...` code, driving license number, base service area, nested `machineryServices` subdocuments (each with `SRV-...` code, `machineryType`, model specialization, experience years, Day/Hour/Acre rates, work notes, separate `images` array, and per-service verification status). |
| **Bookings & Price Splits** | **MongoDB Atlas (`bookings`)** | `KM-...` booking numbers, `bookingType` (`equipment` \| `operator`), dates, billing unit/qty/acres, server-computed `priceBreakdown` (`rental`, `operator`, `platformFee`, `ownerPayable`, `operatorPayable`, `total`), `ownerPaymentStatus`, `operatorPaymentStatus`, `beforePhotos` / `afterPhotos`, and full `statusHistory` audit timeline. |
| **Split Payments & Proofs** | **MongoDB Atlas (`payments`)** | Separate payment records per `recipientRole` (`owner` or `operator`), JazzCash / EasyPaisa / Bank IBFT / Cash method, Transaction ID (`TID`), sender details, screenshot URL, verification note, and confirmation timestamp. |
| **Availability & Maintenance** | **MongoDB Atlas (`availabilities`, `maintenancerecords`)** | Owner-blocked unavailable date ranges and machine repair/service history logs. |
| **Reviews & Disputes** | **MongoDB Atlas (`reviews`, `disputes`)** | Strict 1-review-per-completed-booking ratings & dispute case records with evidence images and Admin resolutions. |
| **Alerts & Moderation Logs** | **MongoDB Atlas (`notifications`, `auditlogs`)** | In-app bell alerts, plus immutable Admin KYC/moderation/deletion audit logs. |
| **Concurrency Locks & Rate Guards** | **MongoDB Atlas (`distributedlocks`, `ratelimitentries`)** | DB-backed TTL locks preventing concurrent double-booking acceptance and 60-second booking request cooldowns/rate limits. |
| **Images & PDF Documents** | **Cloudinary CDN (`kissan-markaz` folder)** | Profile photos, CNIC Front/Back scans, ownership books, machinery galleries, per-service operator photos, payment screenshots, condition photos, and dispute evidence (falls back to `backend/uploads/` in local dev). |

---

## Core Workflows & Features

### 1. Customer / Farmer
- **Separate Marketplace Sections:** Browse **Machinery** (`/equipment`) or **Skilled Operators** (`/operators`) independently, or view both on the **Home** page (`/`).
- **Clear Operator Choice on Machinery:** Toggle **"I don't need an operator"** (Machinery Only) vs **"Add verified operator"** directly on every machine's booking panel—or see highlighted **"Offer · Operator Included"** machines where an operator is mandatory in the price.
- **Instant Server Quote & Anti-Spam:** Computes exact totals before submitting, blocks overlapping dates, enforces 60-second booking cooldown, and auto-detects live GPS (restricted to Dera Ghazi Khan Division).
- **Split Payments & Printable Receipts:** Submit separate payment proofs (`Pay Machine Owner` and `Pay Operator`), download printable **Booking Slip / Invoice (`KM-...`)**, track status updates via Bell alerts + email, and leave 1 verified review per completed booking.

### 2. Equipment Owner
- **One-Time Hub KYC + Multi-Machine Fleet:** Verify owner identity once (`OWN-...`), then list unlimited machines (`EQP-...`)—each reviewed individually by Admin.
- **Full Control:** Block busy calendar dates, toggle **Available / Faulty (Maintenance)** (automatically hides faulty machines from public search), upload maintenance logs, assign verified operators, and confirm owner share payment proofs.

### 3. Skilled Operator
- **Multi-Machinery Service Sections:** Add separate service sections (`SRV-...`) for each machinery type they can operate (e.g., Tractor, Harvester, Sprayer, Seeder), each with dedicated experience years, Day/Hour/Acre rates, work notes, and **separate uploaded photos**.
- **Independent & Combined Bookings:** Receive standalone operator bookings (`bookingType: "operator"`) directly from farmers OR get assigned alongside rental machines, and confirm receipt of operator payouts.

### 4. Admin Control Center
- **Dedicated Role Queues:** Separate tabs for **Equipment Owners**, **Farmers**, **Operators** (including **per-service photo review**, **Suspend/Restore Account**, and **Delete Operator**), **Equipment Moderation**, **Bookings**, **Disputes**, and **Audit Logs**.
- **1% Commission Report:** Monthly breakdown + downloadable CSV report of all bookings, rental/operator shares, and 1% platform commission.
- **ACID Cascade Deletion + Firebase Auth Sync:** Deleting a user runs inside a MongoDB transaction (`runInTransaction`) cascading bookings, machinery, operator profiles, payments, reviews, disputes, and notifications—and deletes the account from Firebase Authentication.
- **Email Service Diagnostics:** Live transport status card + **"Send Test Email to Admin"** test button in the Overview tab.

---

## Project Folder Structure

```text
Kissan Markaz Website Project/
├── README.md
├── backend/
│   ├── config/              # MongoDB connection & Firebase Admin SDK setup
│   ├── controllers/         # Domain-organized controllers (Admin, Auth/User, Equipment, Operator, Booking, Payment, Review, Dispute, Upload, etc.)
│   ├── middleware/          # protect (Firebase ID token + JWT fallback) & authorizeRoles
│   ├── models/              # 13 Mongoose schemas & code generators
│   ├── routes/              # Modular Express 5 route mounts (/api/*)
│   ├── utils/               # Booking pricing/conflict, expiry cron, ACID cascade delete, Cloudinary/email/lock/geo/region helpers
│   ├── server.js            # Express app entry + 6-hour stale booking auto-expiry scheduler
│   ├── seed.js              # Optional initial admin bootstrap helper
│   ├── Dockerfile           # Container deployment config
│   └── .env.example
└── react-professional/
    ├── public/              # Custom SVG favicon, robots.txt, sitemap.xml
    ├── src/
    │   ├── assets/team/     # Cropped & graded team portraits
    │   ├── components/      # Navbar, Footer, FileUploader, LocationPicker, EquipmentMap, Dashboard panels
    │   ├── config/          # Firebase client initialization
    │   ├── context/         # AuthContext
    │   ├── data/            # DG Khan Division & locked Pakistan districts
    │   ├── pages/           # Home, EquipmentList, OperatorsList, ProductDetails, HowItWorks, AboutSupport, Dashboard, Login/Signup
    │   └── utils/           # API fetch wrapper, Cloudinary multi-upload, PKR/date formatters, SEO helper
    ├── firebase.json        # Firebase Hosting SPA rewrite config
    └── .env.example
```

---

## Local Setup & Environment Variables

### 1. Prerequisites
- Node.js `v20+`
- MongoDB Atlas URI
- Firebase Project (Authentication + Hosting)
- Cloudinary Account (for cloud photo/PDF storage)

### 2. Backend Setup (`backend/`)
```bash
cd backend
npm install
cp .env.example .env
# Fill in MONGO_URI, FIREBASE_PROJECT_ID, FIREBASE_SERVICE_ACCOUNT_JSON,
# CLOUDINARY_* keys, and EMAIL_WEBHOOK_URL / EMAIL_WEBHOOK_SECRET (or BREVO_API_KEY / SMTP_*)
npm run dev
```
API runs at `http://localhost:5001` (`GET /api/health` returns `{ ok: true }`).

### 3. Frontend Setup (`react-professional/`)
```bash
cd react-professional
npm install
cp .env.example .env
# Fill in VITE_API_URL=http://localhost:5001 and VITE_FIREBASE_* web config keys
npm run dev
```
Frontend runs at `http://localhost:5173`.

### 4. Production Deployment
- **Frontend (Firebase Hosting):**
  ```bash
  cd react-professional
  npm run lint && npm run build
  firebase deploy --only hosting
  ```
- **Backend (Render Web Service):** Connect GitHub repo `main` branch (`backend/` root, `npm install`, `npm start`), set production env vars including `CLIENT_URL`, `MONGO_URI`, `FIREBASE_SERVICE_ACCOUNT_JSON`, `CLOUDINARY_*`, and `EMAIL_WEBHOOK_URL` + `EMAIL_WEBHOOK_SECRET` (HTTPS port `443` email bridge so live emails never block on SMTP).

---

## Meet the Team

Built by students at **COMSATS University Islamabad, Sahiwal Campus**:

| | Name | Role & Focus | Background |
| :---: | :--- | :--- | :--- |
| <img src="react-professional/src/assets/team/umar-bhatti.jpg" width="90" alt="Umar Farooq Bhatti" /> | **Umar Farooq Bhatti** | **Founder & Lead Full-Stack Developer** | 7th Semester **BS Computer Science** student at COMSATS University Islamabad, Sahiwal Campus, originally from **Dera Ghazi Khan**. Specializes in **Full Stack Development** and **Cyber Security**. Identified the agricultural machinery access gap in South Punjab and engineered Kissan Markaz end-to-end. |
| <img src="react-professional/src/assets/team/soban-rasheed.jpg" width="90" alt="Soban Rasheed" /> | **Soban Rasheed** | **Project Collaborator & Teammate** | **BS Computer Science** student at **COMSATS University Islamabad, Sahiwal Campus**. Collaborated across project refinement, workflow validation, and platform testing. |

---

## Customer Support

Have a question, verification request, or issue on **Kissan Markaz**?
- **Customer Support Email:** [onlinemanagerhi@gmail.com](mailto:onlinemanagerhi@gmail.com)
- **Phone / WhatsApp Helpline:** `0332-6497663`
- **Website Support Page:** [https://kissanmarkaz-website.web.app/about](https://kissanmarkaz-website.web.app/about)

---

## License & Copyright

**All Rights Reserved.** Copyright © 2026 **Umar Farooq Bhatti**.  
This repository is published for educational, academic, and portfolio showcase purposes. No part of this codebase may be copied, redistributed, or used commercially without explicit written permission from the author. See [`LICENSE`](LICENSE) for details.
