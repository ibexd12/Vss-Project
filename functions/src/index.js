// functions/src/index.js
// Firebase Cloud Functions — all serverless backend logic

const { onSchedule }   = require("firebase-functions/v2/scheduler");
const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { initializeApp }     = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { getMessaging } = require("firebase-admin/messaging");
const sgMail = require("@sendgrid/mail");

initializeApp();
const db = getFirestore();

// Initialize SendGrid
sgMail.setApiKey(process.env.SENDGRID_API_KEY);

/**
 * Helper: Send email alert via SendGrid
 */
const sendAlertEmail = async (toEmail, subject, text, html) => {
  try {
    const msg = {
      to: toEmail,
      from: process.env.SENDGRID_FROM_EMAIL || "alerts@employee-monitor.app",
      subject,
      text,
      html: html || text,
    };
    await sgMail.send(msg);
    console.log(`Email sent to ${toEmail}`);
  } catch (error) {
    console.error(`Failed to send email to ${toEmail}:`, error);
  }
};

/**
 * Helper: Send push notification via FCM
 */
const sendPushNotification = async (userId, title, body) => {
  try {
    const userSnap = await db.collection("users").doc(userId).get();
    const user = userSnap.data();
    if (!user || !user.fcmTokens || user.fcmTokens.length === 0) return;

    const message = {
      notification: { title, body },
      tokens: user.fcmTokens,
    };

    const response = await getMessaging().sendEachForMulticast(message);
    console.log(`${response.successCount} push notifications sent to ${userId}`);
    
    // Clean up failed tokens if needed (optional)
  } catch (error) {
    console.error(`Failed to send push notification to ${userId}:`, error);
  }
};

/**
 * Helper: Generate report using Google Gemini API
 */
const generateReportWithGemini = async (employeeData) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY not set in environment variables.");
  }

  const prompt = `You are an HR analytics assistant generating a concise performance summary for a manager's dashboard.

Employee: ${employeeData.name}
Date: ${employeeData.date}
Active time: ${employeeData.activeMinutes} minutes
Idle time: ${employeeData.idleMinutes} minutes
Productivity score: ${employeeData.score}/100

Write a 3–4 sentence summary that:
1. Highlights what the employee did well today.
2. Identifies any concerns (idle time, low updates, etc.).
3. Ends with one concrete recommended action for the manager.

Be professional, empathetic, and specific. Do not repeat the raw numbers verbatim.`.trim();

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 300,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini API error: ${response.status}`);
  }

  const data = await response.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "Report generation failed.";
};

// ── SCHEDULED: Generate daily AI reports at 6 PM every day ──────────────────
exports.generateDailyReports = onSchedule("0 18 * * *", async () => {
  const today = new Date().toISOString().split("T")[0];

  // Get all sessions for today
  const sessionsSnap = await db
    .collection("sessions")
    .where("date", "==", today)
    .get();

  for (const sessionDoc of sessionsSnap.docs) {
    const session = sessionDoc.data();

    // Get user profile
    const userSnap = await db.collection("users").doc(session.userId).get();
    const user = userSnap.data();
    if (!user) continue;

    // Get today's score
    const scoreSnap = await db
      .collection("scores")
      .where("userId", "==", session.userId)
      .where("date", "==", today)
      .limit(1)
      .get();
    const score = scoreSnap.empty ? 0 : scoreSnap.docs[0].data().productivityScore;

    // Generate report using Gemini
    let summary = "Report generation in progress.";
    try {
      summary = await generateReportWithGemini({
        name: user.name,
        date: today,
        activeMinutes: session.activeMinutes,
        idleMinutes: session.idleMinutes,
        score,
      });
    } catch (error) {
      console.error(`Report generation failed for ${user.name}:`, error);
    }

    // Store the report
    await db.collection("reports").add({
      userId: session.userId,
      date: today,
      summary,
      sessionId: sessionDoc.id,
      generatedAt: FieldValue.serverTimestamp(),
    });

    // Send email to manager
    if (user.managerEmail) {
      const subject = `Daily Report: ${user.name} - ${today}`;
      const html = `<p><strong>Productivity Score:</strong> ${score}/100</p><p>${summary}</p>`;
      await sendAlertEmail(user.managerEmail, subject, summary, html);
    }

    console.log(`Report generated for ${user.name}`);
  }
});

// ── TRIGGER: Anomaly detection when a new score is written ──────────────────
exports.detectAnomalies = onDocumentCreated("scores/{scoreId}", async (event) => {
  const score = event.data.data();
  const { userId, date, productivityScore } = score;

  // Get 7-day score history
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const cutoff = sevenDaysAgo.toISOString().split("T")[0];

  const historySnap = await db
    .collection("scores")
    .where("userId", "==", userId)
    .where("date", ">=", cutoff)
    .orderBy("date", "asc")
    .get();

  const scores = historySnap.docs.map((d) => d.data().productivityScore);
  const avgScore = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;

  const anomalies = [];

  // Score drops > 30 below 7-day average
  if (avgScore && productivityScore < avgScore - 30) {
    anomalies.push({
      type: "productivity_drop",
      message: `${userId}: Score ${productivityScore} is ${Math.round(avgScore - productivityScore)} pts below 7-day avg (${Math.round(avgScore)})`,
    });
  }

  // Burnout risk: 5 consecutive declining days
  if (scores.length >= 5) {
    const last5 = scores.slice(-5);
    const isDecline = last5.every((s, i) => i === 0 || s < last5[i - 1]);
    if (isDecline) {
      anomalies.push({
        type: "burnout_risk",
        message: `${userId}: Productivity has declined for 5 consecutive days — burnout risk`,
      });
    }
  }

  // Write alerts and send emails
  if (anomalies.length > 0) {
    // Get user and manager info
    const userSnap = await db.collection("users").doc(userId).get();
    const user = userSnap.data();

    for (const anomaly of anomalies) {
      await db.collection("alerts").add({
        userId,
        type: anomaly.type,
        message: anomaly.message,
        timestamp: FieldValue.serverTimestamp(),
        read: false,
      });

      // Send email alert to manager
      if (user && user.managerEmail) {
        const subject = `Alert: ${anomaly.type === "burnout_risk" ? "Burnout Risk" : "Productivity Drop"} for ${user.name}`;
        const html = `<p><strong>${user.name}</strong></p><p>${anomaly.message}</p><p>Please review and follow up if needed.</p>`;
        await sendAlertEmail(user.managerEmail, subject, anomaly.message, html);

        // Also send push notification to manager
        const managerSnap = await db.collection("users").where("email", "==", user.managerEmail).limit(1).get();
        if (!managerSnap.empty) {
          const managerId = managerSnap.docs[0].id;
          await sendPushNotification(managerId, subject, anomaly.message);
        }
      }
    }
  }
});

// ── TRIGGER: Sentiment analysis when a task note is logged ──────────────────
exports.analyzeSentiment = onDocumentCreated("activityLogs/{logId}", async (event) => {
  const log = event.data.data();
  if (!log.note || log.status !== "task_update") return;

  // Call Hugging Face Inference API
  const hfToken = process.env.HF_TOKEN;
  const response = await fetch(
    "https://api-inference.huggingface.co/models/distilbert-base-uncased-finetuned-sst-2-english",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(hfToken ? { Authorization: `Bearer ${hfToken}` } : {}),
      },
      body: JSON.stringify({ inputs: log.note }),
    }
  );

  if (!response.ok) return;

  const data = await response.json();
  const results = Array.isArray(data[0]) ? data[0] : data;
  const top = results.sort((a, b) => b.score - a.score)[0];

  // Update the log document with sentiment
  await event.data.ref.update({
    sentiment: top.label,
    sentimentScore: top.score,
  });

  // If NEGATIVE, check weekly trend and create wellbeing alert if needed
  if (top.label === "NEGATIVE") {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);

    const weeklySnap = await db
      .collection("activityLogs")
      .where("userId", "==", log.userId)
      .where("status", "==", "task_update")
      .where("timestamp", ">=", weekAgo)
      .get();

    const weeklyLogs = weeklySnap.docs.map((d) => d.data());
    const negCount = weeklyLogs.filter((l) => l.sentiment === "NEGATIVE").length;
    const ratio = negCount / (weeklyLogs.length || 1);

    if (ratio >= 0.6) {
      await db.collection("alerts").add({
        userId: log.userId,
        type: "wellbeing",
        message: `${log.userId}: 60%+ of task notes this week are negative — consider a wellbeing check-in`,
        timestamp: FieldValue.serverTimestamp(),
        read: false,
      });

      // Send wellbeing alert email
      const userSnap = await db.collection("users").doc(log.userId).get();
      const user = userSnap.data();
      if (user && user.managerEmail) {
        const subject = `Wellbeing Alert: ${user.name} - Negative Sentiment Trend`;
        const html = `<p><strong>${user.name}</strong> has shown predominantly negative sentiment in task notes over the past week.</p><p>Consider reaching out for a wellbeing check-in.</p>`;
        await sendAlertEmail(user.managerEmail, subject, "Wellbeing alert triggered.", html);
      }
    }
  }
});
