// src/ai/productivityScoring.js
// Computes a 0–100 productivity score from session signals.
// This runs client-side for instant feedback; Cloud Functions mirror it for storage.

/**
 * @param {object} params
 * @param {number} params.activeMinutes      - Minutes the employee was active
 * @param {number} params.idleMinutes        - Minutes the employee was idle
 * @param {number} params.taskUpdateCount    - Number of task notes submitted
 * @param {number} params.avgLoginHour       - Employee's historical avg login hour (0–23)
 * @param {number} params.actualLoginHour    - Today's actual login hour
 * @param {number} params.longestIdleStreak  - Longest consecutive idle period (minutes)
 * @returns {number} score between 0 and 100
 */
export const computeProductivityScore = ({
  activeMinutes,
  idleMinutes,
  taskUpdateCount,
  avgLoginHour = 9,
  actualLoginHour = 9,
  longestIdleStreak = 0,
}) => {
  const totalMinutes = activeMinutes + idleMinutes;

  // Refinement: If the session is very short (less than 10 mins), 
  // give a baseline score to avoid harsh penalties before they've had time to work.
  if (totalMinutes < 10 && activeMinutes > 0) {
    return Math.min(100, 70 + (activeMinutes * 2)); // Start at 70 if they are active
  }

  if (totalMinutes === 0) return 0;

  // ── 1. Active ratio (40%) ────────────────────────────────────────────────
  const activeRatio = activeMinutes / totalMinutes;
  const activeScore = activeRatio * 100 * 0.4;

  // ── 2. Task update frequency (25%) ──────────────────────────────────────
  // Cap at 10 updates for full marks
  const taskScore = Math.min(taskUpdateCount / 10, 1) * 100 * 0.25;

  // ── 3. Login consistency (20%) ───────────────────────────────────────────
  const loginDrift = Math.abs(actualLoginHour - avgLoginHour);
  // Full marks if within 30 min; 0 marks if 2+ hours off
  const loginScore = Math.max(0, 1 - loginDrift / 2) * 100 * 0.2;

  // ── 4. Idle streak penalty (15%) ─────────────────────────────────────────
  // Deduct proportionally; streaks > 60 min = 0 on this component
  const idlePenalty = Math.min(longestIdleStreak / 60, 1);
  const idleScore = (1 - idlePenalty) * 100 * 0.15;

  const total = Math.round(activeScore + taskScore + loginScore + idleScore);
  return Math.max(0, Math.min(100, total));
};

/**
 * Returns a label and color for display based on the score
 */
export const scoreLabel = (score) => {
  if (score >= 80) return { label: "Excellent", color: "#22c55e" };
  if (score >= 60) return { label: "Good",      color: "#84cc16" };
  if (score >= 40) return { label: "Fair",       color: "#f59e0b" };
  return              { label: "Low",       color: "#ef4444" };
};
