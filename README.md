# AI-Based Employee Monitoring System

A cloud-native, AI-enhanced employee monitoring system built entirely on free-tier services.  
**Stack**: React · Firebase · Hugging Face · Vercel

---

## Project Structure

```
ai-monitor/
├── src/
│   ├── ai/
│   │   ├── productivityScoring.js   ← Scoring algorithm (0–100)
│   │   ├── geminiReports.js         ← Hugging Face API: daily report generation
│   │   ├── sentimentAnalysis.js     ← Hugging Face: task note sentiment
│   │   └── anomalyDetection.js      ← Rule-based anomaly detection
│   ├── services/
│   │   ├── firebase.js              ← Firebase initialization
│   │   ├── authService.js           ← Login, register, Google OAuth
│   │   └── sessionService.js        ← Session start/stop, heartbeat, idle detection
│   ├── hooks/
│   │   └── useAuth.js               ← Auth context + React hook
│   ├── pages/
│   │   ├── LoginPage.jsx
│   │   ├── RegisterPage.jsx
│   │   ├── employee/
│   │   │   └── EmployeeDashboard.jsx
│   │   └── admin/
│   │       ├── AdminDashboard.jsx
│   │       ├── AdminEmployeeDetail.jsx
│   │       └── AdminAlerts.jsx
│   └── App.jsx                      ← Routing + role-based guards
├── functions/
│   └── src/
│       └── index.js                 ← Cloud Functions: reports, anomaly, sentiment
├── firebase.json                    ← Firebase project config
├── firestore.rules                  ← Firestore security rules
└── .env.example                     ← Environment variable template
```

---

## Setup Guide

### Step 1 — Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com) → **Add project**
2. Enable these services:
   - **Authentication** → Sign-in methods → Email/Password + Google
   - **Firestore** → Create database (start in test mode, then apply `firestore.rules`)
   - **Storage** → Optional. Firebase Storage is not included in the free Blaze-free hosting tier, so skip it unless you need file uploads.
   - **Cloud Functions** → Optional. Deploying functions requires a Blaze plan. For a fully free Firebase project, keep all logic in the frontend and/or use local emulator testing.
   - **Cloud Messaging** → Enabled by default
3. Go to Project Settings → Your Apps → Add Web App → copy the config object

### Step 2 — Environment Variables

```bash
cp .env.example .env.local
# Fill in all values from the Firebase config + your API keys
```

Update `src/services/firebase.js` with your config values, OR use env vars:

```js
const firebaseConfig = {
  apiKey:            process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain:        process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  projectId:         process.env.REACT_APP_FIREBASE_PROJECT_ID,
  storageBucket:     process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  appId:             process.env.REACT_APP_FIREBASE_APP_ID,
};
```

### Step 3 — API Keys

| Service | Where to get | Variable |
|---|---|---|
| Hugging Face | [huggingface.co/settings/tokens](https://huggingface.co/settings/tokens) | `REACT_APP_HF_TOKEN` |
| SendGrid | [app.sendgrid.com](https://app.sendgrid.com) | `REACT_APP_SENDGRID_API_KEY` |

> Use Hugging Face for both sentiment analysis and report generation to stay on a free-tier-friendly AI path.

### Step 4 — Install & Run

```bash
# Frontend
npm install
npm start

# Functions (in another terminal)
cd functions
npm install
firebase emulators:start   # local testing with Firebase emulator
```

### Step 5 — Create an Admin User & Configure Manager Emails

After registering your first account, open Firestore in the Firebase Console, find your user document under the `users` collection, and:
1. Set `role: "admin"` for admin users. All other users default to `role: "employee"`.
2. Add `managerEmail` field (string) to each user document. Alerts will be sent to this email when anomalies are detected.

Example user document:
```json
{
  "name": "John Doe",
  "email": "john@company.com",
  "role": "employee",
  "managerEmail": "manager@company.com"
}
```

### Step 6 — Deploy

```bash
# Deploy Cloud Functions
firebase deploy --only functions

# Deploy frontend to Vercel
npx vercel --prod
```

Set Cloud Function environment secrets:
```bash
firebase functions:secrets:set SENDGRID_API_KEY
firebase functions:secrets:set HF_TOKEN
firebase functions:secrets:set SENDGRID_FROM_EMAIL   # (optional, defaults to alerts@employee-monitor.app)
```

---

## Cloud Architecture (Zero-Cost & Credit-Card-Free)

This project is designed to be 100% free using a **Multi-Cloud Architecture**. This setup avoids the "paid traps" of single-provider ecosystems (like the credit card requirement for Firebase Cloud Functions).

| Service | Role | Provider | Cost |
|---|---|---|---|
| **Firestore** | Real-time Database | Google Firebase | $0 (Spark) |
| **Authentication** | User Role Management | Google Firebase | $0 (Spark) |
| **Serverless Functions** | AI Processing & Reports | Vercel API | $0 (Hobby) |
| **Frontend Hosting** | React Application | Vercel | $0 (Hobby) |
| **AI Report Generation** | Gemini 1.5 Flash | Google AI Studio | $0 (Free Tier) |
| **Sentiment Analysis** | DistilBERT NLP | Hugging Face | $0 (Free API) |

> **Note on Firebase Functions**: While the project includes a `functions/` folder for architectural reference, the active logic has been migrated to the `api/` folder (Vercel Functions) to ensure the project can be deployed and demonstrated without a credit card.

---

## Implementation Weeks

| Week | Focus |
|---|---|
| **1** | Firebase setup → apply this scaffold → test login/register |
| **2** | Session tracking, heartbeat, admin live view |
| **3** | Scoring, Hugging Face reports + sentiment |
| **4** | Anomaly detection, email alerts, Chart.js charts |
| **5** | Deploy to Vercel + Firebase, testing, demo prep |
