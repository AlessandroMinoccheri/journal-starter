const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
  todayKey,
  uid,
  ensureDay,
  formatTitle,
  formatWeekday,
  preview,
  hasContent,
  onThisDay,
  yearsAgo,
  monthGrid,
  formatMonth,
  escapeHtml,
} = require("../public/journal.js");

describe("todayKey", () => {
  it("formats a date as YYYY-MM-DD", () => {
    assert.equal(todayKey(new Date(2026, 0, 5)), "2026-01-05");
    assert.equal(todayKey(new Date(2026, 8, 16)), "2026-09-16");
  });

  it("pads month and day", () => {
    assert.equal(todayKey(new Date(2026, 2, 9)), "2026-03-09");
  });
});

describe("uid", () => {
  it("returns a non-empty unique string", () => {
    const a = uid();
    const b = uid();
    assert.equal(typeof a, "string");
    assert.ok(a.length > 0);
    assert.notEqual(a, b);
  });
});

describe("ensureDay", () => {
  it("creates an empty entry for a missing date", () => {
    const journal = { entries: {} };
    const entry = ensureDay(journal, "2026-09-16");
    assert.deepEqual(entry, { date: "2026-09-16", blocks: [] });
    assert.equal(journal.entries["2026-09-16"], entry);
  });

  it("returns the existing entry without replacing it", () => {
    const existing = { date: "2026-09-16", blocks: [{ id: "1", type: "text", content: "hi" }] };
    const journal = { entries: { "2026-09-16": existing } };
    assert.equal(ensureDay(journal, "2026-09-16"), existing);
  });
});

describe("formatTitle", () => {
  it("includes month, day, and year", () => {
    const title = formatTitle("2026-09-16");
    assert.match(title, /September/);
    assert.match(title, /16/);
    assert.match(title, /2026/);
  });
});

describe("formatWeekday", () => {
  it("returns the weekday name", () => {
    assert.equal(formatWeekday("2026-09-16"), "Wednesday");
  });
});

describe("preview", () => {
  it("uses the first non-empty text block, truncated to 48 chars", () => {
    const long = "x".repeat(60);
    assert.equal(
      preview({
        blocks: [
          { type: "text", content: "   " },
          { type: "text", content: `  ${long}` },
        ],
      }),
      long.slice(0, 48)
    );
  });

  it("returns Photo when there is an image and no text", () => {
    assert.equal(preview({ blocks: [{ type: "image", src: "/images/a.png" }] }), "Photo");
  });

  it("returns Empty when there are no useful blocks", () => {
    assert.equal(preview({ blocks: [] }), "Empty");
    assert.equal(preview({}), "Empty");
  });
});

describe("hasContent", () => {
  it("is true for non-empty text or images", () => {
    assert.ok(hasContent({ blocks: [{ type: "text", content: "hi" }] }));
    assert.ok(hasContent({ blocks: [{ type: "image", src: "/images/a.png" }] }));
  });

  it("is false for empty or whitespace-only entries", () => {
    assert.ok(!hasContent({ blocks: [] }));
    assert.ok(!hasContent({ blocks: [{ type: "text", content: "  " }] }));
    assert.ok(!hasContent({}));
  });
});

describe("onThisDay", () => {
  const text = (date, content) => ({ date, blocks: [{ type: "text", content }] });
  const journal = {
    entries: {
      "2024-09-16": text("2024-09-16", "two years ago"),
      "2025-09-16": text("2025-09-16", "last year"),
      "2025-09-17": text("2025-09-17", "different day"),
      "2023-09-16": { date: "2023-09-16", blocks: [] },
      "2026-09-16": text("2026-09-16", "today"),
      "2027-09-16": text("2027-09-16", "future"),
    },
  };

  it("returns earlier years on the same day with content, newest first", () => {
    assert.deepEqual(
      onThisDay(journal, "2026-09-16").map((e) => e.date),
      ["2025-09-16", "2024-09-16"]
    );
  });

  it("returns an empty list when nothing matches", () => {
    assert.deepEqual(onThisDay(journal, "2026-01-01"), []);
  });
});

describe("yearsAgo", () => {
  it("describes the year difference", () => {
    assert.equal(yearsAgo("2025-09-16", "2026-09-16"), "1 year ago");
    assert.equal(yearsAgo("2020-09-16", "2026-09-16"), "6 years ago");
  });
});

describe("monthGrid", () => {
  it("pads the start so weeks begin on Monday", () => {
    // September 2026 starts on a Tuesday
    const cells = monthGrid(2026, 8);
    assert.equal(cells[0], null);
    assert.equal(cells[1], "2026-09-01");
    assert.equal(cells.at(-1), "2026-09-30");
    assert.equal(cells.length, 31);
  });

  it("handles leap years", () => {
    assert.equal(monthGrid(2028, 1).at(-1), "2028-02-29");
    assert.equal(monthGrid(2026, 1).at(-1), "2026-02-28");
  });
});

describe("formatMonth", () => {
  it("includes month and year", () => {
    const title = formatMonth(2026, 8);
    assert.match(title, /September/);
    assert.match(title, /2026/);
  });
});

describe("escapeHtml", () => {
  it("escapes &, <, and >", () => {
    assert.equal(escapeHtml("<script>a & b</script>"), "&lt;script&gt;a &amp; b&lt;/script&gt;");
  });
});
