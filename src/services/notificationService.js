// src/services/notificationService.js
import { getToken, onMessage } from "firebase/messaging";
import { messaging, db } from "./firebase";
import { doc, updateDoc, arrayUnion } from "firebase/firestore";

const VAPID_KEY = "BNv-P_zX1h9eS-m7n7v0E6Y6E6E6E6E6E6E6E6E6E6E6E6E6E6E6E6E6E6E6E6E6E6E6E6E6E6E6E"; // Replace with your actual VAPID key from Firebase Console

export const requestNotificationPermission = async (uid) => {
  if (!messaging) {
    console.warn("Cloud Messaging is not initialized (likely due to insecure origin or unsupported browser).");
    return null;
  }
  try {
    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      const token = await getToken(messaging, { vapidKey: VAPID_KEY });
      if (token) {
        // Save token to user profile for targeting push notifications
        await updateDoc(doc(db, "users", uid), {
          fcmTokens: arrayUnion(token),
        });
        console.log("FCM Token saved:", token);
        return token;
      }
    }
  } catch (error) {
    console.error("Error getting notification permission:", error);
  }
  return null;
};

export const onMessageListener = () =>
  new Promise((resolve) => {
    if (!messaging) {
      return;
    }
    onMessage(messaging, (payload) => {
      resolve(payload);
    });
  });
