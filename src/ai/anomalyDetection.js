// src/ai/anomalyDetection.js
// Rule-based anomaly detection matching the report spec.
// Mirrors the same logic in Cloud Functions (functions/src/anomalyDetection.js).

/**
 * Detect anomalies for a single day's session against historical averages.
 *
 * @param {object} today     - Today's session { activeMinutes, idleMinutes, loginHour, hasLogin }
 * @param {object} history   - Historical averages { avgLoginHour, avgScore, recentScores[] }
 * @param {number} todayScore - Today's productivity score (0–100)
 * @returns {Array<string>} List of anomaly descriptions (empty = no anomalies)
 */
export const detectAnomalies = (today, history, todayScore) => {
  const anomalies = [];

  // 1. Login time deviation > 2 hours from 30-day average
  if (today.hasLogin && Math.abs(today.loginHour - history.avgLoginHour) > 2) {
    anomalies.push(
      `Unusual login time: logged in at ${today.loginHour}:00 (avg: ${history.avgLoginHour}:00)`
    );
  }

  // 2. Productivity score drops > 30 points below personal 7-day average
  if (history.avgScore && todayScore < history.avgScore - 30) {
    anomalies.push(
      `Productivity drop: score ${todayScore} is ${Math.round(history.avgScore - todayScore)} points below 7-day average (${Math.round(history.avgScore)})`
    );
  }

  // 3. No login recorded for a scheduled shift day
  if (!today.hasLogin) {
    anomalies.push("No login recorded for this shift day");
  }

  // 4. Idle time exceeds 70% of total session
  const total = (today.activeMinutes || 0) + (today.idleMinutes || 0);
  if (total > 0 && today.idleMinutes / total > 0.7) {
    const pct = Math.round((today.idleMinutes / total) * 100);
    anomalies.push(`High idle time: ${pct}% of session was idle (threshold: 70%)`);
  }

  return anomalies;
};

/**
 * Check for burnout risk across multiple days.
 * Triggers if score drops consistently for 5+ consecutive days.
 *
 * @param {number[]} recentScores - Ordered array of daily scores (oldest first)
 * @returns {boolean}
 */
export const isBurnoutRisk = (recentScores) => {
  if (recentScores.length < 5) return false;
  const last5 = recentScores.slice(-5);
  // Check that each day is lower than the previous
  return last5.every((score, i) => i === 0 || score < last5[i - 1]);
};
