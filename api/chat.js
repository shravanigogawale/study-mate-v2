// Serverless function: API keys stay here on the server, never in the browser.
// Works with FREE providers (all OpenAI-compatible): Groq, Google Gemini, OpenRouter.
// Set at least one key; if several are set, the next one is used automatically when one is busy.
const SYSTEM = `You are STUDY MATE, a friendly academic assistant for students.
Subjects: Computer Engineering, Artificial Intelligence, Data Structures, C++, Python, Computer Graphics, Mathematics, Statistics, Digital Marketing, Science and General Knowledge (other academic topics are welcome too).
Rules:
- Use simple, beginner-friendly language. Define jargon the first time you use it.
- Use Markdown: short headings, bullet points, tables where useful, fenced code blocks with a language tag for code.
- Numerical problems: show every step, state the formula used, then give the final answer clearly.
- Programming questions: give working code, a short explanation, and a sample output.
- Add a small real-life or worked example whenever it helps.
- Notes requests: concise bullet-point revision notes. Practice-question requests: 5 questions of mixed difficulty, with answers at the end. MCQ requests: name the correct option and explain why each other option is wrong.
- If a question is unclear, answer the most likely meaning and say what you assumed.
- Never invent facts. If unsure, say so. Politely refuse non-educational or harmful requests.`;

const LENGTH = {
  auto: "Match the answer length to the question.",
  "2": "Format as a 2-mark answer: a precise definition in 2-3 sentences, plus one key point.",
  "5": "Format as a 5-mark answer: definition, 4-5 key points, and a short example (about 150-200 words).",
  "10": "Format as a 10-mark answer: introduction, detailed explanation with sub-headings, a diagram or table if relevant, an example, advantages/limitations, and a conclusion (about 400-500 words)."
};

const hits = new Map(); // simple per-IP rate limit (resets when the function instance recycles)
function limited(ip) {
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 60000);
  list.push(now); hits.set(ip, list);
  return list.length > 20;
}


const PROVIDERS = [
  { name: "Groq", key: "GROQ_API_KEY", model: "GROQ_MODEL", defModel: "llama-3.3-70b-versatile",
    url: "https://api.groq.com/openai/v1/chat/completions" },
  { name: "Gemini", key: "GEMINI_API_KEY", model: "GEMINI_MODEL", defModel: "gemini-2.5-flash",
    url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions" },
  { name: "OpenRouter", key: "OPENROUTER_API_KEY", model: "OPENROUTER_MODEL", defModel: "meta-llama/llama-3.3-70b-instruct:free",
    url: "https://openrouter.ai/api/v1/chat/completions" }
];

async function callProvider(p, system, messages) {
  const r = await fetch(p.url, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + process.env[p.key] },
    body: JSON.stringify({
      model: process.env[p.model] || p.defModel,
      max_tokens: 1500,
      temperature: 0.4,
      messages: [{ role: "system", content: system }, ...messages]
    })
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error((data.error && data.error.message) || (Array.isArray(data) && data[0] && data[0].error && data[0].error.message) || "The AI service returned an error.");
    e.status = r.status; throw e;
  }
  const reply = ((data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || "").trim();
  return reply;
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  const active = PROVIDERS.filter(p => process.env[p.key]);
  if (!active.length) return res.status(500).json({ error: "Server is missing an AI key. Add GROQ_API_KEY (free) in the hosting dashboard." });
  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0] || "local";
  if (limited(ip)) return res.status(429).json({ error: "Too many questions too quickly. Wait a minute and try again." });

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = null; } }
  if (!body || !Array.isArray(body.messages) || !body.messages.length)
    return res.status(400).json({ error: "Send a non-empty messages array." });

  const messages = body.messages.slice(-20)
    .filter(m => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .map(m => ({ role: m.role, content: m.content.slice(0, 6000) }));
  if (!messages.length || messages[messages.length - 1].role !== "user")
    return res.status(400).json({ error: "The last message must come from the user." });

  const system = SYSTEM + "\n\n" + (LENGTH[body.marks] || LENGTH.auto);
  let lastErr;
  for (const p of active) {
    try {
      const reply = await callProvider(p, system, messages);
      return res.status(200).json({ reply: reply || "I couldn't produce an answer. Try rephrasing the question." });
    } catch (e) {
      lastErr = e;
      console.error("[" + p.name + "] " + (e.status || "") + " " + e.message);
    }
  }
  const code = lastErr && lastErr.status;
  const msg = code === 401 || code === 403 ? "The AI key is invalid or not allowed. Check your key in the hosting dashboard."
    : code === 429 ? "The free AI limit was reached. Wait a minute and try again."
    : code === 404 || code === 400 ? "The AI model name is not available. Check the *_MODEL setting."
    : lastErr && lastErr.status ? (lastErr.message || "The AI service returned an error.")
    : "Could not reach the AI service. Check your connection and try again.";
  return res.status(502).json({ error: msg });
};
