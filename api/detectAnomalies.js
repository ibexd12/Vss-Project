// api/detectAnomalies.js
// Vercel Serverless Function to detect anomalies and burnout risks
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

if (!getApps().length) {
  initializeApp();
}

const db = getFirestore();

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).send('Method Not Allowed');

  try {
    const { userId, date, todayScore } = req.body;

    // 1. Fetch historical scores for burnout and productivity drop
    const scoreSnap = await db.collection("scores")
      .where("userId", "==", userId)
      .where("date", "<", date)
      .orderBy("date", "desc")
      .limit(10)
      .get();

    const historicalScores = scoreSnap.docs.map(d => d.data().productivityScore);
    const avgScore = historicalScores.length > 0 
      ? historicalScores.reduce((a, b) => a + b, 0) / historicalScores.length 
      : null;

    const alerts = [];

    // 2. Detect Productivity Drop
    if (avgScore && todayScore < avgScore - 30) {
      alerts.push({
        type: "productivity_drop",
        message: `Significant productivity drop: ${todayScore} is ${Math.round(avgScore - todayScore)} pts below average.`,
      });
    }

    // 3. Detect Burnout Risk (5 days declining)
    if (historicalScores.length >= 4) {
      const recentChain = [todayScore, ...historicalScores.slice(0, 4)];
      const isDeclining = recentChain.every((s, i) => i === 0 || s < recentChain[i-1]);
      if (isDeclining) {
        alerts.push({
          type: "burnout_risk",
          message: "Potential burnout risk: productivity has declined for 5 consecutive days.",
        });
      }
    }

    // 4. Save alerts to Firestore
    for (const alert of alerts) {
      await db.collection("alerts").add({
        userId,
        ...alert,
        timestamp: FieldValue.serverTimestamp(),
        read: false,
      });
    }

    res.status(200).json({ success: true, alertsCount: alerts.length });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}
