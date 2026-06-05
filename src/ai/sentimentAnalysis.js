// src/ai/sentimentAnalysis.js
// Calls Hugging Face Inference API to classify employee task note sentiment.
// Model: distilbert-base-uncased-finetuned-sst-2-english (free tier)

const HF_API_URL =
  "https://api-inference.huggingface.co/models/distilbert-base-uncased-finetuned-sst-2-english";

/**
 * Classify the sentiment of a text string.
 * @param {string} text - Employee's task note
 * @returns {Promise<{ label: 'POSITIVE'|'NEGATIVE'|'NEUTRAL', score: number }>}
 */
export const analyzeSentiment = async (text) => {
  try {
    if (!text || text.trim().length < 5) {
      return { label: "NEUTRAL", score: 1.0 };
    }

    const token = process.env.REACT_APP_HF_TOKEN;
    const headers = { "Content-Type": "application/json" };
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const response = await fetch(HF_API_URL, {
      method: "POST",
      headers,
      body: JSON.stringify({ inputs: text }),
    });

    const data = await response.json();
    
    // Handle model loading or API errors gracefully
    if (data.error || !Array.isArray(data)) {
      console.warn("Hugging Face API Info:", data.error || "Unexpected format");
      return { label: "NEUTRAL", score: 0.5 };
    }

    const results = Array.isArray(data[0]) ? data[0] : data;
    if (!results || !results.length) return { label: "NEUTRAL", score: 0.5 };

    const top = [...results].sort((a, b) => b.score - a.score)[0];
    return { label: top.label, score: top.score };
  } catch (err) {
    console.error("Sentiment Analysis Error:", err);
    return { label: "NEUTRAL", score: 0.5 };
  }
};

/**
 * Aggregate multiple daily sentiments into a trend indicator.
 * @param {Array<{label: string}>} sentiments - Array of daily results
 * @returns {'positive'|'neutral'|'stressed'}
 */
export const getSentimentTrend = (sentiments) => {
  if (!sentiments.length) return "neutral";
  const negCount = sentiments.filter((s) => s.label === "NEGATIVE").length;
  const ratio = negCount / sentiments.length;
  if (ratio >= 0.6) return "stressed";
  if (ratio >= 0.3) return "neutral";
  return "positive";
};
