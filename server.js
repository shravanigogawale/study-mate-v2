// Local dev server (no dependencies): node server.js  ->  http://localhost:3000
const http = require("http"), fs = require("fs"), path = require("path");
try { fs.readFileSync(".env", "utf8").split("\n").forEach(l => { const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2]; }); } catch {}
const handler = require("./api/chat.js");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml" };
module.exports = http.createServer((req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff"); res.setHeader("Referrer-Policy", "same-origin");
  if (req.url === "/healthz") { res.setHeader("content-type", "text/plain"); return res.end("ok"); }
  if (req.url.startsWith("/api/chat")) {
    let raw = ""; req.on("data", c => raw += c);
    req.on("end", () => {
      req.body = raw; res.status = c => { res.statusCode = c; return res; };
      res.json = o => { res.setHeader("content-type", "application/json"); res.end(JSON.stringify(o)); };
      handler(req, res);
    });
    return;
  }
  let p = req.url.split("?")[0]; if (p === "/") p = "/index.html";
  const f = path.join(__dirname, "public", path.normalize(p));
  if (!f.startsWith(path.join(__dirname, "public")) || !fs.existsSync(f)) { res.statusCode = 404; return res.end("Not found"); }
  res.setHeader("content-type", types[path.extname(f)] || "application/octet-stream"); fs.createReadStream(f).pipe(res);
}).listen(process.env.PORT || 3000, "0.0.0.0", function () { if (require.main === module) console.log("STUDY MATE on http://localhost:" + this.address().port); });
