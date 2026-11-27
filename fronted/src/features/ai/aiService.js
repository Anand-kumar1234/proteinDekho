const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export async function sendAiMessage(message, history = []) {
  const response = await fetch(`${BASE_URL}/api/ai/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ message, history }),
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "AI se response nahi mil paya");
  }

  return data.reply;
}