const daysEl = document.getElementById("days");
const blocksEl = document.getElementById("blocks");
const titleEl = document.getElementById("title");
const weekdayEl = document.getElementById("weekday");
const saveStateEl = document.getElementById("save-state");
const memoriesEl = document.getElementById("memories");
const calendarEl = document.getElementById("calendar");

let journal = { entries: {} };
let currentDate = todayKey();
let saveTimer;
let viewYear;
let viewMonth;

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function showMonthOf(date) {
  viewYear = Number(date.slice(0, 4));
  viewMonth = Number(date.slice(5, 7)) - 1;
}

function renderCalendar() {
  const today = todayKey();
  const cells = monthGrid(viewYear, viewMonth)
    .map((date) => {
      if (!date) return `<span></span>`;
      const entry = journal.entries[date];
      const classes = ["cal-day"];
      if (date === currentDate) classes.push("active");
      if (date === today) classes.push("today");
      if (entry && hasContent(entry)) classes.push("has-entry");
      return `<button class="${classes.join(" ")}" data-date="${date}">${Number(date.slice(8))}</button>`;
    })
    .join("");
  calendarEl.innerHTML = `<header class="cal-head">
      <button class="cal-nav" data-month="-1" aria-label="Previous month">‹</button>
      <strong>${formatMonth(viewYear, viewMonth)}</strong>
      <button class="cal-nav" data-month="1" aria-label="Next month">›</button>
    </header>
    <div class="cal-grid">
      ${WEEKDAYS.map((d) => `<span class="cal-weekday">${d}</span>`).join("")}
      ${cells}
    </div>`;
}

function renderDays() {
  const dates = Object.keys(journal.entries).sort((a, b) => b.localeCompare(a));
  if (!dates.includes(currentDate)) dates.unshift(currentDate);
  daysEl.innerHTML = dates
    .map((date) => {
      const entry = ensureDay(journal, date);
      const active = date === currentDate ? " active" : "";
      return `<button class="day${active}" data-date="${date}">
        <strong>${formatTitle(date)}</strong>
        <span>${preview(entry)}</span>
      </button>`;
    })
    .join("");
  renderCalendar();
}

function autosize(el) {
  el.style.height = "auto";
  el.style.height = `${Math.max(80, el.scrollHeight)}px`;
}

function renderMemories() {
  const past = onThisDay(journal, currentDate);
  memoriesEl.hidden = !past.length;
  memoriesEl.innerHTML = past.length
    ? `<h3>On this day</h3>` +
      past
        .map((entry) => {
          const blocks = entry.blocks
            .map((block) => {
              if (block.type === "image") return `<img src="${block.src}" alt="" />`;
              if (!block.content.trim()) return "";
              return `<p>${escapeHtml(block.content)}</p>`;
            })
            .join("");
          return `<article class="memory">
            <button class="memory-head" data-date="${entry.date}">
              <strong>${yearsAgo(entry.date, currentDate)}</strong>
              <span>${formatTitle(entry.date)}</span>
            </button>
            ${blocks}
          </article>`;
        })
        .join("")
    : "";
}

function renderEditor() {
  const entry = ensureDay(journal, currentDate);
  titleEl.textContent = formatTitle(currentDate);
  weekdayEl.textContent = formatWeekday(currentDate);
  renderMemories();

  if (!entry.blocks.length) {
    blocksEl.innerHTML = `<p class="empty">Write something about today, or add a photo.</p>`;
    return;
  }

  blocksEl.innerHTML = entry.blocks
    .map((block) => {
      if (block.type === "image") {
        return `<article class="block" data-id="${block.id}">
          <button class="remove" data-remove="${block.id}" aria-label="Remove">×</button>
          <img src="${block.src}" alt="" />
        </article>`;
      }
      return `<article class="block" data-id="${block.id}">
        <button class="remove" data-remove="${block.id}" aria-label="Remove">×</button>
        <textarea data-id="${block.id}" placeholder="What happened today?">${escapeHtml(block.content || "")}</textarea>
      </article>`;
    })
    .join("");

  blocksEl.querySelectorAll("textarea").forEach(autosize);
}

function scheduleSave() {
  saveStateEl.textContent = "Saving…";
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveJournal, 400);
}

async function saveJournal() {
  await fetch("/api/journal", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(journal),
  });
  saveStateEl.textContent = "Saved";
  renderDays();
}

function addText() {
  const entry = ensureDay(journal, currentDate);
  if (blocksEl.querySelector(".empty")) entry.blocks = [];
  entry.blocks.push({ id: uid(), type: "text", content: "" });
  renderEditor();
  const last = blocksEl.querySelector("textarea:last-of-type");
  if (last) last.focus();
  scheduleSave();
}

async function addImageFromFile(file) {
  if (!file || !file.type.startsWith("image/")) return;
  const data = await fileToDataUrl(file);
  const res = await fetch("/api/images", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: file.name, data }),
  });
  const { src } = await res.json();
  const entry = ensureDay(journal, currentDate);
  if (blocksEl.querySelector(".empty")) entry.blocks = [];
  entry.blocks.push({ id: uid(), type: "image", src });
  renderEditor();
  scheduleSave();
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function openDay(e) {
  const btn = e.target.closest("[data-date]");
  if (!btn) return;
  currentDate = btn.dataset.date;
  showMonthOf(currentDate);
  renderDays();
  renderEditor();
}

daysEl.addEventListener("click", openDay);
memoriesEl.addEventListener("click", openDay);
calendarEl.addEventListener("click", (e) => {
  const nav = e.target.closest("[data-month]");
  if (!nav) return openDay(e);
  const shown = new Date(viewYear, viewMonth + Number(nav.dataset.month), 1);
  viewYear = shown.getFullYear();
  viewMonth = shown.getMonth();
  renderCalendar();
});

document.getElementById("today-btn").addEventListener("click", () => {
  currentDate = todayKey();
  showMonthOf(currentDate);
  ensureDay(journal, currentDate);
  renderDays();
  renderEditor();
});

document.getElementById("add-text").addEventListener("click", addText);
document.getElementById("add-image").addEventListener("change", (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  addImageFromFile(file);
});

blocksEl.addEventListener("input", (e) => {
  if (e.target.tagName !== "TEXTAREA") return;
  const entry = ensureDay(journal, currentDate);
  const block = entry.blocks.find((b) => b.id === e.target.dataset.id);
  if (block) block.content = e.target.value;
  autosize(e.target);
  scheduleSave();
});

blocksEl.addEventListener("click", (e) => {
  const id = e.target.dataset.remove;
  if (!id) return;
  const entry = ensureDay(journal, currentDate);
  entry.blocks = entry.blocks.filter((b) => b.id !== id);
  renderEditor();
  scheduleSave();
});

document.addEventListener("paste", (e) => {
  const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith("image/"));
  if (file) addImageFromFile(file);
});

document.addEventListener("dragover", (e) => e.preventDefault());
document.addEventListener("drop", (e) => {
  e.preventDefault();
  const file = [...(e.dataTransfer?.files || [])].find((f) => f.type.startsWith("image/"));
  if (file) addImageFromFile(file);
});

async function init() {
  const res = await fetch("/api/journal");
  journal = await res.json();
  showMonthOf(currentDate);
  ensureDay(journal, currentDate);
  renderDays();
  renderEditor();
}

init();
