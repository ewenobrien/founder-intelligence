import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../store';
import {
  GENERAL_NOTES_SECTION,
  NOTE_SECTIONS,
  READING_STATUSES,
  type Book,
  type ChapterNote,
  type NoteTextField,
  type ReadingStatus,
} from '../types';
import { todayISO } from '../lib/dates';
import { chapterKey } from '../lib/progress';
import { validateNoteDraft } from '../lib/validate';
import { useDocumentTitle, useUnsavedGuard } from '../lib/hooks';
import { ConfirmDialog, Field, PageHeader, describedBy } from '../components/ui';
import { UnsavedDialog } from '../components/UnsavedDialog';
import { NotFound } from './NotFound';

interface NoteDraft {
  chapterLabel: string;
  readingStatus: ReadingStatus;
  noteDate: string;
  keyLessons: string;
  interestingDecisions: string;
  technologyAndSystems: string;
  businessInsight: string;
  opportunities: string;
  questions: string;
  quotesAndReferences: string;
  personalApplication: string;
  generalNotes: string;
}

function blankDraft(): NoteDraft {
  return {
    chapterLabel: '',
    readingStatus: 'In progress',
    noteDate: todayISO(),
    keyLessons: '',
    interestingDecisions: '',
    technologyAndSystems: '',
    businessInsight: '',
    opportunities: '',
    questions: '',
    quotesAndReferences: '',
    personalApplication: '',
    generalNotes: '',
  };
}

function toDraft(n: ChapterNote): NoteDraft {
  const { chapterLabel, readingStatus, noteDate, keyLessons, interestingDecisions, technologyAndSystems, businessInsight, opportunities, questions, quotesAndReferences, personalApplication, generalNotes } = n;
  return { chapterLabel, readingStatus, noteDate, keyLessons, interestingDecisions, technologyAndSystems, businessInsight, opportunities, questions, quotesAndReferences, personalApplication, generalNotes };
}

/** Route wrapper: resolves the book/note, then mounts the editor fresh for each navigation. */
export function NoteEditor() {
  const { bookId, noteId } = useParams();
  const { books, notes, ready } = useStore();
  const location = useLocation();
  useDocumentTitle(noteId ? 'Edit note' : 'New note');
  if (!ready) return null;

  const note = noteId ? notes.find((n) => n.id === noteId) : undefined;
  if (noteId && !note) return <NotFound what="note" />;
  const book = books.find((b) => b.id === (note ? note.bookId : bookId));
  if (!book) return <NotFound what="book" />;

  return <NoteEditorInner key={`${location.key}:${note?.id ?? 'new'}`} book={book} note={note} />;
}

function NoteEditorInner({ book, note }: { book: Book; note?: ChapterNote }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { notes, saveNote, deleteNote, setBookStatus } = useStore();
  const initial = useMemo(() => (note ? toDraft(note) : blankDraft()), [note]);
  const [draft, setDraft] = useState<NoteDraft>(initial);
  const [baseline, setBaseline] = useState<NoteDraft>(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof NoteDraft, string>>>({});
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [justSaved, setJustSaved] = useState(Boolean((location.state as { saved?: boolean } | null)?.saved));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [statusPromptDismissed, setStatusPromptDismissed] = useState(false);
  const [statusChanged, setStatusChanged] = useState(false);

  const dirty = JSON.stringify(draft) !== JSON.stringify(baseline);
  const { blocker, allowNavigation } = useUnsavedGuard(dirty && !busy);

  const set = <K extends keyof NoteDraft>(k: K, v: NoteDraft[K]) => {
    setDraft((d) => ({ ...d, [k]: v }));
    setJustSaved(false);
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const siblings = useMemo(() => {
    const key = chapterKey(draft.chapterLabel);
    if (!key) return 0;
    return notes.filter((n) => n.bookId === book.id && n.id !== note?.id && chapterKey(n.chapterLabel) === key).length;
  }, [notes, book.id, note?.id, draft.chapterLabel]);

  async function persist(): Promise<ChapterNote | null> {
    const errs = validateNoteDraft(draft);
    setErrors(errs);
    if (errs.chapterLabel) {
      document.getElementById('note-chapterLabel')?.focus();
      return null;
    }
    if (errs.noteDate) {
      document.getElementById('note-noteDate')?.focus();
      return null;
    }
    setBusy(true);
    setSaveError('');
    const res = await saveNote({ ...draft, id: note?.id, bookId: book.id });
    setBusy(false);
    if (!res.ok) {
      setSaveError(res.error);
      return null;
    }
    setBaseline(draft);
    return res.value;
  }

  async function onSave(e?: FormEvent) {
    e?.preventDefault();
    const saved = await persist();
    if (!saved) return;
    setJustSaved(true);
    if (!note) {
      allowNavigation();
      navigate(`/notes/${saved.id}/edit`, { replace: true, state: { saved: true } });
    }
  }

  async function onSaveAndAnother() {
    const saved = await persist();
    if (!saved) return;
    allowNavigation();
    navigate(`/books/${book.id}/notes/new`);
  }

  async function onDelete() {
    if (!note) return;
    setBusy(true);
    const res = await deleteNote(note.id);
    setBusy(false);
    if (!res.ok) {
      setConfirmDelete(false);
      setSaveError(res.error);
      return;
    }
    allowNavigation();
    navigate(`/books/${book.id}`, { replace: true });
  }

  // Cmd/Ctrl+S saves.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!busy) void onSave();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const showStatusPrompt = book.status === 'To Read' && !statusPromptDismissed;
  const leaveTo = note ? `/notes/${note.id}` : `/books/${book.id}`;

  return (
    <>
      <PageHeader
        title={note ? 'Edit chapter note' : 'New chapter note'}
        subtitle={
          <>
            <Link to={`/books/${book.id}`}>{book.title}</Link>
            {book.author && ` · ${book.author}`}
          </>
        }
        back={{ to: note ? `/notes/${note.id}` : `/books/${book.id}`, label: note ? 'Back to note' : 'Back to book' }}
      />

      {showStatusPrompt && (
        <div className="banner banner-info" role="region" aria-label="Book status">
          <p>
            <strong>{book.title}</strong> is marked <em>To Read</em>. Mark it as Reading now?
          </p>
          <div className="banner-actions">
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={async () => {
                const r = await setBookStatus(book.id, 'Reading');
                if (r.ok) setStatusChanged(true);
                setStatusPromptDismissed(true);
              }}
            >
              Mark as Reading
            </button>
            <button type="button" className="btn btn-sm" onClick={() => setStatusPromptDismissed(true)}>
              Keep as To Read
            </button>
          </div>
        </div>
      )}
      {statusChanged && (
        <p className="inline-note" role="status">
          {book.title} is now marked as Reading.
        </p>
      )}

      <form className="form note-form" onSubmit={onSave} noValidate>
        <div className="form-grid form-grid-3">
          <Field id="note-chapterLabel" label="Chapter *" error={errors.chapterLabel} help="A number, title or label, e.g. “Chapter 3”, “The GPU Revolution”, “Afterword”.">
            <input
              id="note-chapterLabel"
              aria-invalid={errors.chapterLabel ? true : undefined}
              aria-describedby={describedBy('note-chapterLabel', true, Boolean(errors.chapterLabel))}
              type="text"
              value={draft.chapterLabel}
              onChange={(e) => set('chapterLabel', e.target.value)}
              autoComplete="off"
              autoFocus={!note}
              required
            />
          </Field>
          <Field id="note-readingStatus" label="Chapter status">
            <select id="note-readingStatus" value={draft.readingStatus} onChange={(e) => set('readingStatus', e.target.value as ReadingStatus)}>
              {READING_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field id="note-noteDate" label="Date" error={errors.noteDate}>
            <input
              id="note-noteDate"
              aria-invalid={errors.noteDate ? true : undefined}
              aria-describedby={describedBy('note-noteDate', false, Boolean(errors.noteDate))}
              type="date"
              value={draft.noteDate}
              onChange={(e) => set('noteDate', e.target.value)}
            />
          </Field>
        </div>

        {siblings > 0 && (
          <p className="inline-note" role="status">
            You already have {siblings} {siblings === 1 ? 'note' : 'notes'} for this chapter. Saving adds another.
          </p>
        )}

        {NOTE_SECTIONS.map((s) => (
          <NoteTextArea key={s.field} section={s} value={draft[s.field]} onChange={(v) => set(s.field, v)} />
        ))}
        <NoteTextArea section={GENERAL_NOTES_SECTION} value={draft.generalNotes} onChange={(v) => set('generalNotes', v)} />

        {saveError && (
          <p className="form-error" role="alert">
            {saveError}
          </p>
        )}

        <div className="form-actions form-actions-sticky">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save note'}
          </button>
          <button type="button" className="btn" onClick={onSaveAndAnother} disabled={busy}>
            Save &amp; add another
          </button>
          <Link to={leaveTo} className="btn btn-ghost">
            {dirty ? 'Cancel' : 'Close'}
          </Link>
          <span className={`save-state ${dirty ? 'save-state-dirty' : justSaved ? 'save-state-saved' : ''}`} role="status">
            {dirty ? 'Unsaved changes' : justSaved ? '✓ Saved' : ''}
          </span>
          {note && (
            <button type="button" className="btn btn-ghost btn-danger-text push-right" onClick={() => setConfirmDelete(true)} disabled={busy}>
              Delete note
            </button>
          )}
        </div>
      </form>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this note?"
        confirmLabel="Delete note"
        danger
        busy={busy}
        onConfirm={onDelete}
        onCancel={() => setConfirmDelete(false)}
      >
        <p>
          “{note?.chapterLabel}” will be permanently removed from <strong>{book.title}</strong>. This can’t be undone.
        </p>
      </ConfirmDialog>
      <UnsavedDialog blocker={blocker} />
    </>
  );
}

function NoteTextArea({
  section,
  value,
  onChange,
}: {
  section: { field: NoteTextField; label: string; help: string };
  value: string;
  onChange: (v: string) => void;
}) {
  const id = `note-${section.field}`;
  return (
    <Field id={id} label={section.label} help={section.help}>
      <textarea id={id} aria-describedby={`${id}-help`} rows={3} value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}
