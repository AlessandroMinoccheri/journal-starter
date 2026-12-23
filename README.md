# Journal Starter

A local daily journal. Write text and add images, grouped by day. Data lives on disk as JSON plus image files — no database.

## Get started

```bash
git clone https://github.com/<your-username>/journal-starter.git
cd journal-starter
node server.js
```

No dependencies to install. Fork it and make it yours.

## Requirements

- [Node.js](https://nodejs.org/) 18 or later

## Run

```bash
node server.js
```

Then open [http://localhost:3333](http://localhost:3333).

Set a custom port with `PORT=4000 node server.js`.

```bash
npm test
```

## Usage

- The sidebar lists days. **Today** jumps to the current date.
- The calendar lets you pick any date. Days with entries are marked with a dot.
- **Add text** creates a note block. **Add image** uploads a photo.
- Paste or drop an image anywhere on the page.
- **On this day** shows what you wrote on the same date in earlier years. Click a memory to open that day.
- Changes save automatically to disk.

## Storage

| Path | Contents |
| --- | --- |
| `data/journal.json` | Entries keyed by `YYYY-MM-DD`, each with ordered text/image blocks |
| `data/images/` | Uploaded photos, referenced from the JSON |

`data/journal.json` and `data/images/` are gitignored, so your personal notes and photos never get committed. A welcome entry is created on first run.

## Layout

```
journal-starter/
├── server.js          HTTP server and API
├── public/            UI
│   ├── index.html
│   ├── journal.js
│   ├── style.css
│   └── app.js
└── data/              Local storage (not committed)
    ├── journal.json
    └── images/
```
