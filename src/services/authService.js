// src/services/authService.js
// Handles all Firebase Authentication operations

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import { doc, setDoc, getDoc, updateDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "./firebase";

const googleProvider = new GoogleAuthProvider();

// ── Register a new employee account ─────────────────────────────────────────
export const registerEmployee = async ({ name, email, password, department }) => {
  const { user } = await createUserWithEmailAndPassword(auth, email, password);

  // Save profile in Firestore
  await setDoc(doc(db, "users", user.uid), {
    uid: user.uid,
    name,
    email,
    department,
    role: "employee",
    faceDescriptor: null,
    createdAt: serverTimestamp(),
  });

  return user;
};

// ── Login with email / password ──────────────────────────────────────────────
export const loginWithEmail = async (email, password) => {
  const { user } = await signInWithEmailAndPassword(auth, email, password);
  return user;
};

// ── Login with Google OAuth ──────────────────────────────────────────────────
export const loginWithGoogle = async () => {
  const { user } = await signInWithPopup(auth, googleProvider);

  // Create Firestore profile if this is the first Google login
  const userRef = doc(db, "users", user.uid);
  const snap = await getDoc(userRef);
  if (!snap.exists()) {
    await setDoc(userRef, {
      uid: user.uid,
      name: user.displayName,
      email: user.email,
      department: "General",
      role: "employee",
      faceDescriptor: null,
      createdAt: serverTimestamp(),
    });
  }

  return user;
};

// ── Logout ───────────────────────────────────────────────────────────────────
export const logout = () => signOut(auth);

// ── Get current user's Firestore profile ────────────────────────────────────
export const getUserProfile = async (uid) => {
  const snap = await getDoc(doc(db, "users", uid));
  return snap.exists() ? snap.data() : null;
};

// ── Update user's face descriptor ───────────────────────────────────────────
export const updateFaceDescriptor = async (uid, descriptor) => {
  await updateDoc(doc(db, "users", uid), {
    faceDescriptor: descriptor,
  });
};

// ── Update user's manager email ──────────────────────────────────────────────
export const updateManagerEmail = async (uid, managerEmail) => {
  await updateDoc(doc(db, "users", uid), {
    managerEmail: managerEmail,
  });
};

// ── Auth state listener ──────────────────────────────────────────────────────
export const onAuthChange = (callback) => onAuthStateChanged(auth, callback);
