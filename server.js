const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, "public");
const DATA = path.join(ROOT, "data");
const PORT = Number(process.env.PORT) || 3333;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, headers);
  res.end(body);
}

function json(res, status, data) {
  send(res, status, JSON.stringify(data), {
    "Content-Type": "application/json; charset=utf-8",
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function serveFile(filePath, res) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      json(res, 404, { error: "Not found" });
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    send(res, 200, data, { "Content-Type": MIME[ext] || "application/octet-stream" });
  });
}

function safeImageName(name) {
  const ext = path.extname(name || "").toLowerCase();
  const allowed = { ".png": 1, ".jpg": 1, ".jpeg": 1, ".gif": 1, ".webp": 1 };
  return allowed[ext] ? ext : ".png";
}

function createApp(options = {}) {
  const publicDir = options.publicDir || PUBLIC;
  const dataDir = options.dataDir || DATA;
  const journalPath = path.join(dataDir, "journal.json");
  const imagesDir = path.join(dataDir, "images");

  fs.mkdirSync(imagesDir, { recursive: true });
  if (!fs.existsSync(journalPath)) {
    const initial = { entries: {} };
    if (!options.dataDir) {
      const today = new Date();
      const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
      initial.entries[date] = {
        date,
        blocks: [
          {
            id: crypto.randomUUID(),
            type: "text",
            content: "Welcome to your journal! Write here, add photos with Add image, or paste an image anywhere. Everything is saved locally in data/journal.json.",
          },
        ],
      };
    }
    fs.writeFileSync(journalPath, JSON.stringify(initial, null, 2));
  }

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);

    try {
      if (req.method === "GET" && url.pathname === "/api/journal") {
        const data = fs.readFileSync(journalPath, "utf8");
        send(res, 200, data, { "Content-Type": "application/json; charset=utf-8" });
        return;
      }

      if (req.method === "PUT" && url.pathname === "/api/journal") {
        const body = JSON.parse((await readBody(req)).toString("utf8"));
        if (!body || typeof body !== "object" || !body.entries) {
          json(res, 400, { error: "Invalid journal payload" });
          return;
        }
        fs.writeFileSync(journalPath, JSON.stringify(body, null, 2));
        json(res, 200, { ok: true });
        return;
      }

      if (req.method === "POST" && url.pathname === "/api/images") {
        const body = JSON.parse((await readBody(req)).toString("utf8"));
        const match = String(body.data || "").match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
        if (!match) {
          json(res, 400, { error: "Expected a data URL image" });
          return;
        }
        const ext = safeImageName(body.name || `.${match[1].split("/")[1]}`);
        const id = crypto.randomBytes(8).toString("hex");
        const filename = `${id}${ext}`;
        fs.writeFileSync(path.join(imagesDir, filename), Buffer.from(match[2], "base64"));
        json(res, 201, { src: `/images/${filename}` });
        return;
      }

      if (req.method === "GET" && url.pathname.startsWith("/images/")) {
        const filename = path.basename(url.pathname);
        serveFile(path.join(imagesDir, filename), res);
        return;
      }

      const file = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
      const resolved = path.normalize(path.join(publicDir, file));
      if (!resolved.startsWith(publicDir)) {
        json(res, 403, { error: "Forbidden" });
        return;
      }
      serveFile(resolved, res);
    } catch (err) {
      json(res, 500, { error: err.message || "Server error" });
    }
  });
}

if (require.main === module) {
  createApp().listen(PORT, () => {
    console.log(`Journal running at http://localhost:${PORT}`);
  });
}

module.exports = { createApp, safeImageName };
