# Founder Intelligence

A personal, local-first reading tracker for capturing what you learn **chapter by chapter**.
React + TypeScript + Vite. No backend, no accounts.

## Run it

Requires Node 20+.

```bash
npm install
npm run dev        # http://localhost:5173
```

Other scripts:

```bash
npm run build      # typecheck + production build into dist/
npm run preview    # serve the production build
npm test           # unit + UI-flow tests (Vitest)
```

`dist/` is fully static (hash-based routing), so it can be hosted on any static host or opened behind a simple file server.

## Where your data lives

Everything is stored in your browser's **IndexedDB** (database `founder-intelligence`), on this device and in this browser profile only.

- It survives refreshes and browser restarts.
- It does **not** sync between devices or browsers. Clearing site data erases it.
- Multiple tabs stay in sync (BroadcastChannel).
- If IndexedDB is unavailable (some private modes) the app falls back to memory and shows a prominent warning: nothing will persist, so export before leaving.
- Writes are confirmed by the database before the UI updates; failures (including a full disk) show a banner and the edit stays on screen rather than silently disappearing.

## Backup & restore

**Backup & data** (sidebar / bottom bar) offers:

- **Export** – downloads one JSON file (`founder-intelligence-backup-YYYY-MM-DD.json`) with all books and notes.
- **Import** – validates the file, shows what it contains, then asks how to apply it:
  - **Merge** (default): adds books/notes whose IDs don't exist yet; existing items are never touched.
  - **Replace everything**: swaps your data for the file's contents (in one transaction), with an option to download a backup of current data first.

Malformed or incompatible files are rejected with a message and nothing changes.

## Structure

```
src/
  types.ts            Book / ChapterNote model and note section definitions
  store.tsx           React context: in-memory state + write-through to storage
  storage/
    storage.ts        Storage interface (the only thing the UI depends on)
    idb.ts            IndexedDB implementation
    memory.ts         Non-persistent fallback
    backup.ts         Export format + import validation
  lib/                progress rules, search, validation, dates, hooks
  components/ pages/  UI
```

To add cloud sync later, implement the `Storage` interface and pass it to `StoreProvider`.

## Behaviour notes

- **Progress** with a known chapter total = distinct chapters (matched by label, ignoring case and spacing) whose most advanced note status is *Read*, divided by the total. Several notes on one chapter count once. With an unknown total, no percentage is shown, only "N chapters captured".
- Completed status is always set by you; it is never inferred from progress.
- Adding a note to a *To Read* book offers to switch it to *Reading*; it never changes silently.
- Notes are saved explicitly (Save button, Cmd/Ctrl+S) with visible saved/unsaved state, and leaving with unsaved changes asks for confirmation.
- Deleting a book deletes its notes and says so first.

## Limitations

- Single user, single device; no sync.
- Book covers are URLs only (no upload, no book-lookup API). A neutral placeholder is shown if the image is missing or fails to load.
- Chapter "status" lives on notes, so a chapter exists once it has at least one note.
