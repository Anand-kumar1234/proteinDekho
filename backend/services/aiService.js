import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const foodsPath = path.join(__dirname, "../data/seedData.json");
const rawFoods = JSON.parse(fs.readFileSync(foodsPath, "utf-8"));

const compactFoods = rawFoods.map((item) => ({
  n: item.name,
  v: item.isVeg ? 1 : 0,
  s: item.householdServing || `${item.standardServingSize}${item.servingUnit}`,
  p: item.macros?.protein ?? 0,
  c: item.macros?.calories ?? 0,
  cat: item.category,
}));

let workingModel = null;

async function getCandidateModels(groqKey) {
  if (workingModel) return [workingModel];

  const res = await fetch("https://api.groq.com/openai/v1/models", {
    headers: { Authorization: `Bearer ${groqKey}` },
  });

  if (!res.ok) {
    return ["llama-3.1-8b-instant", "gemma2-9b-it"];
  }

  const data = await res.json();
  const ids = (data.data || [])
    .map((m) => m.id)
    .filter(
      (id) =>
        !id.includes("whisper") &&
        !id.includes("guard") &&
        !id.includes("tts") &&
        !id.includes("embed") &&
        !id.includes("safeguard")
    );

  // Llama / Gemma / OpenAI-oss models ko upar rakhein
  const sorted = [
    ...ids.filter((id) => id.includes("llama")),
    ...ids.filter((id) => id.includes("gemma") || id.includes("gpt-oss")),
    ...ids.filter((id) => !id.includes("llama") && !id.includes("gemma") && !id.includes("gpt-oss")),
  ];

  return sorted;
}

function getRelevantFoods(message = "") {
  const q = message.toLowerCase();
  const vegOnly = q.includes("veg") && !q.includes("non-veg") && !q.includes("non veg");

  const list = vegOnly ? compactFoods.filter((f) => f.v === 1) : compactFoods;
  const keywords = q.split(/\s+/).filter((w) => w.length > 2);

  const matched = list.filter((f) =>
    keywords.some(
      (k) => f.n.toLowerCase().includes(k) || (f.cat && f.cat.toLowerCase().includes(k))
    )
  );

  const topProtein = [...list].sort((a, b) => b.p - a.p).slice(0, 20);
  const unique = Array.from(
    new Map([...matched, ...topProtein].map((item) => [item.n, item])).values()
  );

  return unique.slice(0, 25);
}

export async function chatWithProteinDekhoAi({ message, history = [] }) {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (!groqKey) {
    throw new Error("GROQ_API_KEY missing hai backend/.env mein");
  }

  const candidates = await getCandidateModels(groqKey);
  const relevantFoods = getRelevantFoods(message);

  const systemPrompt = `
Tum "ProteinDekho AI" ho — Indian nutrition & protein assistant.
Reply ko clean, stylish aur easy-to-scan format mein likho (Hinglish/Hindi/English jo user use kare).
Strict Format Follow Karo:

🎯 [1-line Goal ya Answer Title]
━━━━━━━━━━━━━━━━━━━━
🥗 [Food Name] ([Serving])
   • Protein: [X]g  |  Calories: [Y] kcal

🥗 [Food Name 2] ([Serving])
   • Protein: [X]g  |  Calories: [Y] kcal
━━━━━━━━━━━━━━━━━━━━
📊 Total: [Total X]g Protein  •  [Total Y] kcal
💡 Tip: [1 short practical tip]

Rules:
- Koi markdown stars (**) ya hashes (###) mat lagao, sirf clean text, line breaks aur emojis use karo.
- Foods JSON: n=name, v=1(veg)/0(non-veg), s=serving, p=protein(g/100g), c=calories(/100g).
Verified Foods: ${JSON.stringify(relevantFoods)}
`.trim();

  const formattedHistory = history
    .filter((m) => m && typeof m.text === "string" && m.text.trim())
    .slice(-6)
    .map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: m.text,
    }));

  let lastError = "Koi bhi Groq model available nahi mila.";

  for (const model of candidates) {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          ...formattedHistory,
          { role: "user", content: message },
        ],
        temperature: 0.4,
        max_tokens: 500,
      }),
    });

    const data = await response.json();

    if (response.ok && data.choices?.[0]?.message?.content) {
      workingModel = model; // Working model cache kar lo taaki agli baar 0ms me chale
      console.log("[Groq Working Model Locked]:", model);
      return data.choices[0].message.content;
    }

    lastError = data?.error?.message || `Groq API error: ${response.status}`;
    workingModel = null; // Blocked/failed model skip karke next try karo
  }

  throw new Error(lastError);
}