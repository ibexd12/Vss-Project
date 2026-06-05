// src/services/sessionService.js
// Manages work session lifecycle: start, heartbeat (active/idle), and end

import {
  collection,
  doc,
  addDoc,
  updateDoc,
  serverTimestamp,
  increment,
  query,
  where,
  orderBy,
  getDocs,
  onSnapshot,
} from "firebase/firestore";
import { db } from "./firebase";

const HEARTBEAT_INTERVAL_MS = 60_000; // every 60 seconds
const IDLE_THRESHOLD_MS = 1 * 60_000; // idle after 1 min no mouse/key activity

let heartbeatTimer = null;
let lastActivity = Date.now();
let currentSessionId = localStorage.getItem("vss_current_session_id");

// ── Track user activity to detect idle ──────────────────────────────────────
const resetActivity = () => { lastActivity = Date.now(); };

export const attachActivityListeners = () => {
  ["mousemove", "keydown", "click", "scroll"].forEach((ev) =>
    window.addEventListener(ev, resetActivity)
  );
};

export const detachActivityListeners = () => {
  ["mousemove", "keydown", "click", "scroll"].forEach((ev) =>
    window.removeEventListener(ev, resetActivity)
  );
};

const isIdle = () => Date.now() - lastActivity > IDLE_THRESHOLD_MS;

// ── Start a new session ──────────────────────────────────────────────────────
export const startSession = async (userId) => {
  const today = new Date().toISOString().split("T")[0];

  const sessionRef = await addDoc(collection(db, "sessions"), {
    userId,
    date: today,
    loginTime: serverTimestamp(),
    logoutTime: null,
    activeMinutes: 0,
    idleMinutes: 0,
    status: "active",
  });

  currentSessionId = sessionRef.id;
  localStorage.setItem("vss_current_session_id", currentSessionId);
  attachActivityListeners();
  startHeartbeat(userId);

  return currentSessionId;
};

// ── Heartbeat: runs every 60 s, logs active/idle ────────────────────────────
const startHeartbeat = (userId) => {
  heartbeatTimer = setInterval(async () => {
    const status = isIdle() ? "idle" : "active";

    // Append to activityLogs
    await addDoc(collection(db, "activityLogs"), {
      userId,
      sessionId: currentSessionId,
      timestamp: serverTimestamp(),
      status,
    });

    // Increment the right counter on the session document
    const field = status === "active" ? "activeMinutes" : "idleMinutes";
    const sessionRef = doc(db, "sessions", currentSessionId);
    await updateDoc(sessionRef, {
      [field]: increment(1),
    });
  }, HEARTBEAT_INTERVAL_MS);
};

// ── End session ──────────────────────────────────────────────────────────────
export const endSession = async () => {
  if (!currentSessionId) return;

  clearInterval(heartbeatTimer);
  detachActivityListeners();

  await updateDoc(doc(db, "sessions", currentSessionId), {
    logoutTime: serverTimestamp(),
    status: "completed",
  });

  currentSessionId = null;
  localStorage.removeItem("vss_current_session_id");
};

// ── Update current task note (triggers sentiment analysis via Cloud Function)
export const updateTaskNote = async (userId, taskName, note) => {
  await addDoc(collection(db, "activityLogs"), {
    userId,
    sessionId: currentSessionId,
    timestamp: serverTimestamp(),
    status: "task_update",
    taskName,
    note,
  });
};

// ── Get sessions for a user (last N days) ───────────────────────────────────
export const getUserSessions = async (userId, days = 7) => {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffStr = cutoff.toISOString().split("T")[0];

  const q = query(
    collection(db, "sessions"),
    where("userId", "==", userId),
    where("date", ">=", cutoffStr),
    orderBy("date", "desc")
  );

  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
};

// ── Live listener for all active sessions (admin dashboard) ─────────────────
export const listenToActiveSessions = (callback) => {
  const q = query(
    collection(db, "sessions"),
    where("status", "==", "active")
  );
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
};
