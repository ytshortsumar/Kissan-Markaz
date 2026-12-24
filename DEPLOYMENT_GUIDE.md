# Kissan Markaz — Free Google Cloud & Firebase Deployment Guide

This guide deploys Kissan Markaz using **free tiers**:
- **Firebase Authentication** (Email/Password & Password Reset)
- **Firebase Hosting** (`kissanmarkaz-website` — React Frontend)
- **MongoDB Atlas** (Free M0 Shared Cluster — GeoJSON `2dsphere`, Bookings & DB Locks)
- **Google Cloud Run** (Free Tier — Express REST API with `/api/health`)
- **Cloudinary** (Free Tier — Persistent CNIC, KYC, Machine Photos & Payment Receipts)
- **Nodemailer SMTP** (Email alerts on Bookings, Payments & KYC Moderation)

---

## 1. Frontend Setup (`react-professional/.env`)
```env
VITE_API_URL=https://YOUR_CLOUD_RUN_URL
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=kissanmarkaz-website.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=kissanmarkaz-website
VITE_FIREBASE_STORAGE_BUCKET=kissanmarkaz-website.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=533523749422
VITE_FIREBASE_APP_ID=1:533523749422:web:8f872072bf9e4c5352ddbf
```

In **Firebase Console → Authentication → Settings → Authorized domains**, verify `kissanmarkaz-website.web.app` and `kissanmarkaz-website.firebaseapp.com` are enabled.

---

## 2. Cloud File Storage & Email Setup
1. **Cloudinary (Free Tier):** Create a free account at cloudinary.com and copy `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
   - When set in `backend/.env` or Cloud Run env vars, `/api/upload` automatically stores all photos/PDFs on Cloudinary instead of ephemeral container disk.
2. **SMTP Email Alerts:** Set `SMTP_HOST`, `SMTP_PORT` (`587`), `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` (e.g., Gmail App Password or Brevo SMTP).

---

## 3. Deploy Backend on Google Cloud Run
From `backend/`:
```powershell
gcloud run deploy kissan-markaz-api `
  --source . `
  --region asia-south1 `
  --allow-unauthenticated `
  --set-env-vars "NODE_ENV=production,FIREBASE_PROJECT_ID=kissanmarkaz-website,CLIENT_URL=https://kissanmarkaz-website.web.app,https://kissanmarkaz-website.firebaseapp.com,MONGO_URI=your_atlas_uri,JWT_SECRET_KEY=your_secret,CLOUDINARY_CLOUD_NAME=your_cloud,CLOUDINARY_API_KEY=your_key,CLOUDINARY_API_SECRET=your_secret,SMTP_HOST=smtp.gmail.com,SMTP_PORT=587,SMTP_USER=your_email,SMTP_PASS=your_app_pass"
```

Verify health endpoint: `GET https://YOUR_CLOUD_RUN_URL/api/health`

---

## 4. Deploy Frontend on Firebase Hosting
From `react-professional/`:
```powershell
npm run build
firebase deploy --only hosting
```
