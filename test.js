// Offline test: stubs the AI providers and checks the chat endpoint + static files.
process.env.GROQ_API_KEY = "test-key"; process.env.PORT = 0;
delete process.env.GEMINI_API_KEY; delete process.env.OPENROUTER_API_KEY;
let seen, groqStatus = 200;
const realFetch = global.fetch;
global.fetch = async (url, opts) => {
  const u = String(url);
  if (u.startsWith("https://api.groq.com")) {
    seen = JSON.parse(opts.body);
    if (opts.headers.authorization !== "Bearer test-key") return { ok: false, status: 401, json: async () => ({}) };
    if (groqStatus !== 200) return { ok: false, status: groqStatus, json: async () => ({ error: { message: "busy" } }) };
    return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: "**Stack** is LIFO." } }] }) };
  }
  if (u.startsWith("https://generativelanguage.googleapis.com"))
    return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: "Gemini backup answer" } }] }) };
  return realFetch(url, opts);
};
const server = require("./server.js");
const assert = require("assert");
server.on("listening", async () => {
  const base = "http://localhost:" + server.address().port;
  const post = b => fetch(base + "/api/chat", { method: "POST", body: JSON.stringify(b) }).then(async r => [r.status, await r.json()]);
  let [s, d] = await post({ messages: [{ role: "user", content: "What is a stack?" }], marks: "5" });
  assert.equal(s, 200); assert.match(d.reply, /LIFO/);
  assert(seen.messages[0].role === "system" && seen.messages[0].content.includes("5-mark") && seen.model && seen.messages.length === 2);
  [s, d] = await post({ messages: [] }); assert.equal(s, 400);
  [s] = await post({ messages: [{ role: "assistant", content: "hi" }] }); assert.equal(s, 400);
  // fallback: Groq busy -> Gemini backup
  process.env.GEMINI_API_KEY = "g"; groqStatus = 429;
  [s, d] = await post({ messages: [{ role: "user", content: "x" }] }); assert.equal(s, 200); assert.match(d.reply, /Gemini/);
  delete process.env.GEMINI_API_KEY;
  [s, d] = await post({ messages: [{ role: "user", content: "x" }] }); assert.equal(s, 502); assert.match(d.error, /limit/);
  groqStatus = 200;
  for (const p of ["/", "/qr.html", "/manifest.webmanifest", "/sw.js", "/icon-192.png", "/healthz"]) assert.equal((await fetch(base + p)).status, 200);
  assert.equal((await fetch(base + "/../server.js")).status, 404);
  delete process.env.GROQ_API_KEY;
  [s, d] = await post({ messages: [{ role: "user", content: "x" }] }); assert.equal(s, 500);
  console.log("All tests passed"); process.exit(0);
});
