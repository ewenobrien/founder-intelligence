import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../store';
import { BOOK_STATUSES, type BookStatus } from '../types';
import { formatDate } from '../lib/dates';
import { computeProgress } from '../lib/progress';
import { hasText, matchesQuery, noteHaystack, preview } from '../lib/search';
import { useDocumentTitle } from '../lib/hooks';
import { ConfirmDialog, Cover, EmptyState, ProgressMeter, StatusBadge, TagList } from '../components/ui';
import { NoteCard } from '../components/NoteCard';
import { IconEdit, IconPlus, IconSearch, IconTrash } from '../components/Icons';
import { NotFound } from './NotFound';

type NoteOrder = 'newest' | 'oldest' | 'chapter';

export function BookDetail() {
  const { bookId } = useParams();
  const { books, notes, ready, deleteBook, setBookStatus } = useStore();
  const navigate = useNavigate();
  const [order, setOrder] = useState<NoteOrder>('newest');
  const [query, setQuery] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const book = books.find((b) => b.id === bookId);
  useDocumentTitle(book?.title ?? 'Book');

  const bookNotes = useMemo(() => notes.filter((n) => n.bookId === bookId), [notes, bookId]);
  const progress = useMemo(() => (book ? computeProgress(book, bookNotes) : null), [book, bookNotes]);

  const visible = useMemo(() => {
    const filtered = bookNotes.filter((n) => matchesQuery(noteHaystack(n, undefined), query));
    const byDate = (a: (typeof filtered)[number], b: (typeof filtered)[number]) =>
      a.noteDate.localeCompare(b.noteDate) || a.createdAt.localeCompare(b.createdAt);
    const sorted = [...filtered];
    if (order === 'newest') sorted.sort((a, b) => byDate(b, a));
    else if (order === 'oldest') sorted.sort(byDate);
    else
      sorted.sort(
        (a, b) =>
          (a.chapterOrder ?? Number.MAX_SAFE_INTEGER) - (b.chapterOrder ?? Number.MAX_SAFE_INTEGER) ||
          a.chapterLabel.localeCompare(b.chapterLabel, undefined, { numeric: true }) ||
          byDate(a, b),
      );
    return sorted;
  }, [bookNotes, order, query]);

  const lessons = useMemo(
    () =>
      bookNotes
        .filter((n) => hasText(n.keyLessons))
        .sort(
          (a, b) =>
            (a.chapterOrder ?? Number.MAX_SAFE_INTEGER) - (b.chapterOrder ?? Number.MAX_SAFE_INTEGER) ||
            a.noteDate.localeCompare(b.noteDate),
        ),
    [bookNotes],
  );

  if (!ready) return null;
  if (!book || !progress) return <NotFound what="book" />;

  return (
    <>
      <div className="book-head">
        <Cover book={book} size="lg" />
        <div className="book-head-main">
          <Link to="/library" className="back-link">
            <span aria-hidden="true">←</span> My Library
          </Link>
          <h1>{book.title}</h1>
          {book.author && <p className="book-author">{book.author}</p>}
          <div className="book-meta-row">
            <StatusBadge status={book.status} />
            {book.category && <span className="chip">{book.category}</span>}
          </div>
          <TagList tags={book.tags} />
          <ProgressMeter progress={progress} />
          <dl className="facts">
            {book.startDate && (
              <div>
                <dt>Started</dt>
                <dd>{formatDate(book.startDate)}</dd>
              </div>
            )}
            {book.finishDate && (
              <div>
                <dt>Finished</dt>
                <dd>{formatDate(book.finishDate)}</dd>
              </div>
            )}
            <div>
              <dt>Last updated</dt>
              <dd>{formatDate(book.updatedAt)}</dd>
            </div>
          </dl>
          <div className="book-actions">
            <Link to={`/books/${book.id}/notes/new`} className="btn btn-primary">
              <IconPlus /> Add chapter note
            </Link>
            <Link to={`/books/${book.id}/edit`} className="btn">
              <IconEdit /> Edit book
            </Link>
            <label className="inline-select">
              <span>Status</span>
              <select
                value={book.status}
                onChange={async (e) => {
                  const r = await setBookStatus(book.id, e.target.value as BookStatus);
                  if (!r.ok) setError(r.error);
                }}
              >
                {BOOK_STATUSES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <button type="button" className="btn btn-ghost btn-danger-text" onClick={() => setConfirming(true)}>
              <IconTrash /> Delete
            </button>
          </div>
        </div>
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {(book.description || book.readingGoal) && (
        <div className="book-text">
          {book.description && (
            <section>
              <h2 className="h-small">About</h2>
              <p className="prewrap">{book.description}</p>
            </section>
          )}
          {book.readingGoal && (
            <section>
              <h2 className="h-small">Why I’m reading this</h2>
              <p className="prewrap">{book.readingGoal}</p>
            </section>
          )}
        </div>
      )}

      {lessons.length > 0 && (
        <section className="lessons" aria-labelledby="lessons-h">
          <details>
            <summary>
              <h2 id="lessons-h" className="h-small">
                Lessons at a glance <span className="muted">({lessons.length})</span>
              </h2>
            </summary>
            <ul>
              {lessons.map((n) => (
                <li key={n.id}>
                  <Link to={`/notes/${n.id}`}>{n.chapterLabel}</Link>
                  <span className="prewrap">{preview(n.keyLessons, 200)}</span>
                </li>
              ))}
            </ul>
          </details>
        </section>
      )}

      <section aria-labelledby="notes-h" className="section">
        <div className="section-head">
          <h2 id="notes-h">
            Chapter notes <span className="muted">({bookNotes.length})</span>
          </h2>
          {bookNotes.length > 0 && (
            <div className="toolbar">
              <div className="search-box search-box-sm">
                <IconSearch />
                <input type="search" aria-label="Search this book’s notes" placeholder="Search notes" value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
              <label className="inline-select">
                <span>Order</span>
                <select value={order} onChange={(e) => setOrder(e.target.value as NoteOrder)}>
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="chapter">Chapter order</option>
                </select>
              </label>
            </div>
          )}
        </div>

        {bookNotes.length === 0 ? (
          <EmptyState
            title="No chapter notes yet"
            action={
              <Link to={`/books/${book.id}/notes/new`} className="btn btn-primary">
                <IconPlus /> Add the first note
              </Link>
            }
          >
            Capture what you learn chapter by chapter. A single line is enough to start.
          </EmptyState>
        ) : visible.length === 0 ? (
          <EmptyState
            title="No notes match your search"
            action={
              <button type="button" className="btn" onClick={() => setQuery('')}>
                Clear search
              </button>
            }
          />
        ) : (
          <div className="note-list">
            {visible.map((n) => (
              <NoteCard key={n.id} note={n} book={book} />
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirming}
        title={`Delete “${book.title}”?`}
        confirmLabel="Delete book and notes"
        danger
        busy={busy}
        onCancel={() => setConfirming(false)}
        onConfirm={async () => {
          setBusy(true);
          const r = await deleteBook(book.id);
          setBusy(false);
          if (r.ok) navigate('/library', { replace: true });
          else {
            setConfirming(false);
            setError(r.error);
          }
        }}
      >
        <p>
          This permanently deletes the book{bookNotes.length > 0 && <> and its <strong>{bookNotes.length} chapter {bookNotes.length === 1 ? 'note' : 'notes'}</strong></>}. This can’t be undone — consider exporting a backup first.
        </p>
      </ConfirmDialog>
    </>
  );
}
