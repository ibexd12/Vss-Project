// public/firebase-messaging-sw.js
importScripts("https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyBz0-KhQWEDtjyYH8qwrTUazmcaUWi6Jd0",
  authDomain: "employee-monitoring-e2753.firebaseapp.com",
  projectId: "employee-monitoring-e2753",
  messagingSenderId: "967125486895",
  appId: "1:967125486895:web:507adef9a02f6c9effa5da",
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log("[firebase-messaging-sw.js] Received background message ", payload);
  const notificationTitle = payload.notification.title;
  const notificationOptions = {
    body: payload.notification.body,
    icon: "/logo192.png", // Ensure you have an icon or use a generic one
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});
