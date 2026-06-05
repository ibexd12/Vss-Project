// src/services/firebase.js
// ─────────────────────────────────────────────────────────────────────────────
// Firebase initialization — all services used by the app
// Replace the config values with your own Firebase project credentials.
// Get them from: Firebase Console → Project Settings → Your Apps → SDK setup
// ─────────────────────────────────────────────────────────────────────────────

import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getMessaging, isSupported } from "firebase/messaging";

const firebaseConfig = {
  apiKey:            process.env.REACT_APP_FIREBASE_API_KEY || "AIzaSyBz0-KhQWEDtjyYH8qwrTUazmcaUWi6Jd0",
  authDomain:        process.env.REACT_APP_FIREBASE_AUTH_DOMAIN || "employee-monitoring-e2753.firebaseapp.com",
  projectId:         process.env.REACT_APP_FIREBASE_PROJECT_ID || "employee-monitoring-e2753",
  storageBucket:     process.env.REACT_APP_FIREBASE_STORAGE_BUCKET || "employee-monitoring-e2753.firebasestorage.app",
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID || "967125486895",
  appId:             process.env.REACT_APP_FIREBASE_APP_ID || "1:967125486895:web:507adef9a02f6c9effa5da",
  measurementId:     process.env.REACT_APP_FIREBASE_MEASUREMENT_ID || "G-G84NR7X8MG"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);

// Initialize messaging only if supported in the current environment
export let messaging = null;
isSupported()
  .then((supported) => {
    if (supported) {
      try {
        messaging = getMessaging(app);
      } catch (err) {
        console.error("Failed to initialize Firebase Messaging:", err);
      }
    }
  })
  .catch((err) => {
    console.warn("Firebase Messaging support check failed:", err);
  });

export default app;
