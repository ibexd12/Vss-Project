// src/ai/geminiReports.js
// Calls the Google Gemini API to generate human-readable employee performance summaries.
// In production this call is made from Cloud Functions (to protect the API key).
// For local dev you can call it directly using REACT_APP_GEMINI_API_KEY.

const GEMINI_API_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent";

/**
 * Build a structured prompt for Gemini.
 * The model is instructed to return a concise 3–4 sentence manager-facing summary.
 */
const buildPrompt = ({ name, date, activeMinutes, idleMinutes, taskUpdateCount, score, sentiment }) => `
You are an HR analytics assistant generating a concise performance summary for a manager's dashboard.

Employee: ${name}
Date: ${date}
Active time: ${activeMinutes} minutes
Idle time: ${idleMinutes} minutes
Task updates logged: ${taskUpdateCount}
Productivity score: ${score}/100
Sentiment from task notes: ${sentiment}

Write a 3–4 sentence summary that:
1. Highlights what the employee did well today.
2. Identifies any concerns (idle time, low updates, etc.).
3. Ends with one concrete recommended action for the manager.

Be professional, empathetic, and specific. Do not repeat the raw numbers verbatim.
`.trim();

/**
 * @param {object} employeeData - Session data for the day
 * @returns {Promise<string>} - AI-generated summary text
 */
export const generateDailyReport = async (employeeData) => {
  const apiKey = process.env.REACT_APP_GEMINI_API_KEY;

  const response = await fetch(`${GEMINI_API_URL}?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: buildPrompt(employeeData) }] }],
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
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "Report unavailable.";
};
