function todayKey(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function uid() {
  return crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random());
}

function ensureDay(journal, date) {
  if (!journal.entries[date]) {
    journal.entries[date] = { date, blocks: [] };
  }
  return journal.entries[date];
}

function formatTitle(date) {
  return new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatWeekday(date) {
  return new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
    weekday: "long",
  });
}

function preview(entry) {
  const text = (entry.blocks || []).find((b) => b.type === "text" && b.content.trim());
  if (text) return text.content.trim().slice(0, 48);
  if ((entry.blocks || []).some((b) => b.type === "image")) return "Photo";
  return "Empty";
}

function hasContent(entry) {
  return (entry.blocks || []).some(
    (b) => b.type === "image" || (b.type === "text" && b.content.trim())
  );
}

function onThisDay(journal, date) {
  const year = date.slice(0, 4);
  const monthDay = date.slice(5);
  return Object.keys(journal.entries)
    .filter((d) => d.slice(5) === monthDay && d.slice(0, 4) < year)
    .filter((d) => hasContent(journal.entries[d]))
    .sort((a, b) => b.localeCompare(a))
    .map((d) => journal.entries[d]);
}

function yearsAgo(from, to) {
  const years = Number(to.slice(0, 4)) - Number(from.slice(0, 4));
  return years === 1 ? "1 year ago" : `${years} years ago`;
}

function monthGrid(year, month) {
  const first = new Date(year, month, 1);
  const leading = (first.getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  const cells = Array(leading).fill(null);
  for (let day = 1; day <= count; day++) {
    cells.push(todayKey(new Date(year, month, day)));
  }
  return cells;
}

function formatMonth(year, month) {
  return new Date(year, month, 1).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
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
  };
}
