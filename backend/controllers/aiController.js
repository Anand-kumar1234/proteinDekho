import { chatWithProteinDekhoAi } from "../services/aiService.js";

export async function handleAiChat(req, res) {
  try {
    const { message, history } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "Kuch likhiye — jaise: Aaj 100g protein kaise complete karun?",
      });
    }

    const reply = await chatWithProteinDekhoAi({
      message: message.trim(),
      history: Array.isArray(history) ? history : [],
    });

    return res.status(200).json({
      success: true,
      reply,
    });
  } catch (error) {
  console.error("ProteinDekho AI Error:", error);
  return res.status(500).json({
    success: false,
    message: error?.message || "AI error",
    details: error?.status || error?.code || null,
  });
}
}