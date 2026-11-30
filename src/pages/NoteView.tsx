import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../store';
import { GENERAL_NOTES_SECTION, NOTE_SECTIONS } from '../types';
import { formatDate } from '../lib/dates';
import { hasText } from '../lib/search';
import { useDocumentTitle } from '../lib/hooks';
import { ConfirmDialog, PageHeader, StatusBadge } from '../components/ui';
import { IconEdit, IconTrash } from '../components/Icons';
import { NotFound } from './NotFound';

export function NoteView() {
  const { noteId } = useParams();
  const { notes, books, deleteNote, ready } = useStore();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const note = notes.find((n) => n.id === noteId);
  const book = note ? books.find((b) => b.id === note.bookId) : undefined;
  useDocumentTitle(note ? `${note.chapterLabel} — ${book?.title ?? ''}` : 'Note');

  if (!ready) return null;
  if (!note || !book) return <NotFound what="note" />;

  const sections = [...NOTE_SECTIONS, GENERAL_NOTES_SECTION].filter((s) => hasText(note[s.field]));

  return (
    <>
      <PageHeader
        title={note.chapterLabel}
        back={{ to: `/books/${book.id}`, label: book.title }}
        subtitle={
          <>
            <Link to={`/books/${book.id}`}>{book.title}</Link>
            {book.author && ` · ${book.author}`} · <time dateTime={note.noteDate}>{formatDate(note.noteDate)}</time>{' '}
            <StatusBadge status={note.readingStatus} />
          </>
        }
        actions={
          <>
            <Link to={`/notes/${note.id}/edit`} className="btn">
              <IconEdit /> Edit
            </Link>
            <button type="button" className="btn btn-ghost btn-danger-text" onClick={() => setConfirming(true)}>
              <IconTrash /> Delete
            </button>
          </>
        }
      />

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {sections.length === 0 ? (
        <div className="empty empty-inline">
          <p>This note has no details yet.</p>
          <Link to={`/notes/${note.id}/edit`} className="btn btn-primary">
            Add details
          </Link>
        </div>
      ) : (
        <div className="note-full">
          {sections.map((s) => (
            <section key={s.field} className={`note-section ${s.field === 'opportunities' ? 'note-section-opp' : ''}`}>
              <h2>{s.label}</h2>
              <p className="prewrap">{note[s.field]}</p>
            </section>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={confirming}
        title="Delete this note?"
        confirmLabel="Delete note"
        danger
        busy={busy}
        onCancel={() => setConfirming(false)}
        onConfirm={async () => {
          setBusy(true);
          const r = await deleteNote(note.id);
          setBusy(false);
          if (r.ok) navigate(`/books/${book.id}`, { replace: true });
          else {
            setConfirming(false);
            setError(r.error);
          }
        }}
      >
        <p>
          “{note.chapterLabel}” will be permanently removed from <strong>{book.title}</strong>. This can’t be undone.
        </p>
      </ConfirmDialog>
    </>
  );
}
