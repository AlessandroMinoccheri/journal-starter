const { after, before, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createApp, safeImageName } = require("../server.js");

const PIXEL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

describe("safeImageName", () => {
  it("keeps allowed extensions", () => {
    assert.equal(safeImageName("photo.JPG"), ".jpg");
    assert.equal(safeImageName("a.webp"), ".webp");
    assert.equal(safeImageName("a.jpeg"), ".jpeg");
    assert.equal(safeImageName("a.gif"), ".gif");
    assert.equal(safeImageName("a.png"), ".png");
  });

  it("falls back to .png for unknown or missing names", () => {
    assert.equal(safeImageName("file.exe"), ".png");
    assert.equal(safeImageName(""), ".png");
    assert.equal(safeImageName(), ".png");
  });
});

describe("HTTP API", () => {
  let dataDir;
  let server;
  let base;

  before(async () => {
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "journal-"));
    server = createApp({ dataDir });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();
    base = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    fs.rmSync(dataDir, { recursive: true, force: true });
  });

  async function request(pathname, options = {}) {
    const res = await fetch(`${base}${pathname}`, options);
    const text = await res.text();
    let body = text;
    try {
      body = JSON.parse(text);
    } catch {
      // keep raw text for HTML/binary responses
    }
    return { res, body, text };
  }

  it("creates an empty journal file on first run", () => {
    const journal = JSON.parse(fs.readFileSync(path.join(dataDir, "journal.json"), "utf8"));
    assert.deepEqual(journal, { entries: {} });
  });

  it("GET /api/journal returns the journal", async () => {
    const { res, body } = await request("/api/journal");
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), "application/json; charset=utf-8");
    assert.deepEqual(body, { entries: {} });
  });

  it("PUT /api/journal saves a valid payload", async () => {
    const payload = {
      entries: {
        "2026-09-16": {
          date: "2026-09-16",
          blocks: [{ id: "1", type: "text", content: "hello" }],
        },
      },
    };
    const put = await request("/api/journal", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    assert.equal(put.res.status, 200);
    assert.deepEqual(put.body, { ok: true });

    const get = await request("/api/journal");
    assert.deepEqual(get.body, payload);
  });

  it("PUT /api/journal rejects payloads without entries", async () => {
    const { res, body } = await request("/api/journal", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nope: true }),
    });
    assert.equal(res.status, 400);
    assert.equal(body.error, "Invalid journal payload");
  });

  it("PUT /api/journal returns 500 for invalid JSON", async () => {
    const { res, body } = await request("/api/journal", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: "{not json",
    });
    assert.equal(res.status, 500);
    assert.equal(typeof body.error, "string");
  });

  it("POST /api/images stores a data URL and GET serves it", async () => {
    const post = await request("/api/images", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "dot.png", data: PIXEL }),
    });
    assert.equal(post.res.status, 201);
    assert.match(post.body.src, /^\/images\/[a-f0-9]{16}\.png$/);

    const get = await request(post.body.src);
    assert.equal(get.res.status, 200);
    assert.equal(get.res.headers.get("content-type"), "image/png");
    assert.ok(get.text.length > 0);
  });

  it("POST /api/images keeps the file extension from the name", async () => {
    const post = await request("/api/images", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "photo.jpeg",
        data: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP///wA=",
      }),
    });
    assert.equal(post.res.status, 201);
    assert.match(post.body.src, /\.jpeg$/);
  });

  it("POST /api/images rejects non-image payloads", async () => {
    const { res, body } = await request("/api/images", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: "not-an-image" }),
    });
    assert.equal(res.status, 400);
    assert.equal(body.error, "Expected a data URL image");
  });

  it("GET /images/missing returns 404", async () => {
    const { res, body } = await request("/images/missing.png");
    assert.equal(res.status, 404);
    assert.equal(body.error, "Not found");
  });

  it("GET / serves the app HTML", async () => {
    const { res, text } = await request("/");
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type"), /text\/html/);
    assert.match(text, /<title>Journal<\/title>/);
  });

  it("GET /style.css serves CSS", async () => {
    const { res, text } = await request("/style.css");
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type"), /text\/css/);
    assert.ok(text.length > 0);
  });

  it("does not serve files outside public", async () => {
    const { res, text } = await request("/../server.js");
    assert.ok(res.status === 403 || res.status === 404);
    assert.doesNotMatch(text, /createApp/);
  });
});
