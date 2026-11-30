import { useRef, useState } from 'react';
import { useStore } from '../store';
import { BackupError, backupFilename, buildBackup, parseBackup, type ParsedBackup } from '../storage/backup';
import { formatDate } from '../lib/dates';
import { useDocumentTitle } from '../lib/hooks';
import { ConfirmDialog, PageHeader } from '../components/ui';

function download(filename: string, text: string) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function DataPage() {
  useDocumentTitle('Backup & data');
  const { books, notes, importBackup, storageKind, ready } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ data: ParsedBackup; fileName: string } | null>(null);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [backupFirst, setBackupFirst] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  if (!ready) return null;

  function exportAll(label = 'Exported') {
    download(backupFilename(), JSON.stringify(buildBackup(books, notes), null, 2));
    setMessage(`${label} ${books.length} ${books.length === 1 ? 'book' : 'books'} and ${notes.length} ${notes.length === 1 ? 'note' : 'notes'}.`);
  }

  async function onFile(file: File | undefined) {
    setError('');
    setMessage('');
    if (!file) return;
    try {
      const text = await file.text();
      const data = parseBackup(text);
      setMode('merge');
      setBackupFirst(true);
      setPending({ data, fileName: file.name });
    } catch (e) {
      setError(e instanceof BackupError ? e.message : 'Could not read that file.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function confirmImport() {
    if (!pending) return;
    setBusy(true);
    if (mode === 'replace' && backupFirst && (books.length > 0 || notes.length > 0)) {
      exportAll('Saved a copy of your current data first:');
    }
    const res = await importBackup(pending.data, mode);
    setBusy(false);
    setPending(null);
    if (!res.ok) {
      setError(`Import failed and nothing was changed. ${res.error}`);
      return;
    }
    setMessage(
      mode === 'replace'
        ? `Replaced your library with ${res.value.books} books and ${res.value.notes} notes from the backup.`
        : `Added ${res.value.books} new ${res.value.books === 1 ? 'book' : 'books'} and ${res.value.notes} new ${res.value.notes === 1 ? 'note' : 'notes'}. Existing items were left untouched.`,
    );
  }

  const hasData = books.length > 0 || notes.length > 0;

  return (
    <>
      <PageHeader title="Backup & data" subtitle="Your books and notes live in this browser on this device." />

      <div className="callout">
        <p>
          <strong>Data is stored locally.</strong>{' '}
          {storageKind === 'indexeddb'
            ? 'It survives refreshes and restarts, but it does not sync between devices or browsers, and clearing site data will erase it.'
            : 'Browser storage is unavailable right now, so nothing is being kept between visits.'}{' '}
          Export a backup regularly, and before switching device or clearing your browser.
        </p>
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="inline-note" role="status">
          {message}
        </p>
      )}

      <section className="panel">
        <h2>Export</h2>
        <p>
          Download everything — {books.length} {books.length === 1 ? 'book' : 'books'} and {notes.length} chapter {notes.length === 1 ? 'note' : 'notes'} — as one JSON file.
        </p>
        <button type="button" className="btn btn-primary" onClick={() => exportAll()} disabled={!hasData}>
          Export backup (JSON)
        </button>
        {!hasData && <p className="muted small">Nothing to export yet.</p>}
      </section>

      <section className="panel">
        <h2>Import</h2>
        <p>Restore from a backup exported by this app. You’ll see what’s in the file and choose how to apply it before anything changes.</p>
        <input
          ref={fileRef}
          id="import-file"
          type="file"
          accept="application/json,.json"
          className="visually-hidden"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
        <label htmlFor="import-file" className="btn" tabIndex={0} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), fileRef.current?.click())}>
          Choose backup file…
        </label>
      </section>

      <ConfirmDialog
        open={Boolean(pending)}
        title="Import this backup?"
        confirmLabel={mode === 'replace' ? 'Replace my data' : 'Add to my library'}
        danger={mode === 'replace'}
        busy={busy}
        onCancel={() => setPending(null)}
        onConfirm={confirmImport}
      >
        {pending && (
          <>
            <p>
              <strong>{pending.fileName}</strong> contains {pending.data.books.length} {pending.data.books.length === 1 ? 'book' : 'books'} and{' '}
              {pending.data.notes.length} chapter {pending.data.notes.length === 1 ? 'note' : 'notes'}
              {pending.data.exportedAt && <> (exported {formatDate(pending.data.exportedAt)})</>}.
            </p>
            {pending.data.skippedNotes > 0 && (
              <p className="small">
                {pending.data.skippedNotes} {pending.data.skippedNotes === 1 ? 'note was' : 'notes were'} skipped because {pending.data.skippedNotes === 1 ? 'its' : 'their'} book isn’t in the file.
              </p>
            )}
            <p className="small">
              You currently have {books.length} {books.length === 1 ? 'book' : 'books'} and {notes.length} {notes.length === 1 ? 'note' : 'notes'}.
            </p>
            <fieldset className="radio-group">
              <legend>How should it be applied?</legend>
              <label className="radio">
                <input type="radio" name="import-mode" checked={mode === 'merge'} onChange={() => setMode('merge')} />
                <span>
                  <strong>Merge (recommended)</strong>
                  <br />
                  Add books and notes that aren’t here yet. Anything you already have is left exactly as it is.
                </span>
              </label>
              <label className="radio">
                <input type="radio" name="import-mode" checked={mode === 'replace'} onChange={() => setMode('replace')} />
                <span>
                  <strong>Replace everything</strong>
                  <br />
                  Delete all current books and notes, and use only what’s in the file.
                </span>
              </label>
            </fieldset>
            {mode === 'replace' && hasData && (
              <label className="check">
                <input type="checkbox" checked={backupFirst} onChange={(e) => setBackupFirst(e.target.checked)} />
                Download a backup of my current data first
              </label>
            )}
          </>
        )}
      </ConfirmDialog>
    </>
  );
}
