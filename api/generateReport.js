// api/generateReport.js
// Vercel Serverless Function to generate AI reports
import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

// Note: In production, you'd use service account credentials from env vars
// For this project, we assume the environment is already authenticated via Firebase CLI or env vars
if (!getApps().length) {
  initializeApp();
}

const db = getFirestore();

const generateReportWithGemini = async (employeeData) => {
  const apiKey = process.env.GEMINI_API_KEY;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

  const prompt = `You are an HR analytics assistant generating a concise performance summary for a manager's dashboard.
Employee: ${employeeData.name}
Date: ${employeeData.date}
Active time: ${employeeData.activeMinutes} minutes
Idle time: ${employeeData.idleMinutes} minutes
Productivity score: ${employeeData.score}/100
Write a 3–4 sentence summary highlighting positives and concerns.`.trim();

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
    }),
  });

  const data = await response.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "Report generation failed.";
};

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).send('Method Not Allowed');

  try {
    const { userId, date } = req.body;

    // Fetch session and user data from Firestore
    const sessionSnap = await db.collection("sessions")
      .where("userId", "==", userId)
      .where("date", "==", date)
      .limit(1)
      .get();

    if (sessionSnap.empty) return res.status(404).json({ error: "Session not found" });
    const session = sessionSnap.docs[0].data();

    const userSnap = await db.collection("users").doc(userId).get();
    const user = userSnap.data();

    // Fetch today's score
    const scoreSnap = await db.collection("scores")
      .where("userId", "==", userId)
      .where("date", "==", date)
      .limit(1)
      .get();
    const score = scoreSnap.empty ? 0 : scoreSnap.docs[0].data().productivityScore;

    // Generate report
    const summary = await generateReportWithGemini({
      name: user.name,
      date,
      activeMinutes: session.activeMinutes,
      idleMinutes: session.idleMinutes,
      score,
    });

    // Save to Firestore
    await db.collection("reports").add({
      userId,
      date,
      summary,
      generatedAt: new Date(),
    });

    res.status(200).json({ success: true, summary });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}
