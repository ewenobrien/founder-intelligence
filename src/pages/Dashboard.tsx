import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store';
import { formatDate } from '../lib/dates';
import { hasText, preview } from '../lib/search';
import { useDocumentTitle } from '../lib/hooks';
import { BookCard } from '../components/BookCard';
import { EmptyState, PageHeader } from '../components/ui';
import { IconPlus } from '../components/Icons';

export function Dashboard() {
  useDocumentTitle('');
  const { books, notes, ready } = useStore();

  const reading = useMemo(
    () => books.filter((b) => b.status === 'Reading').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [books],
  );
  const completed = books.filter((b) => b.status === 'Completed').length;
  const insights = useMemo(
    () =>
      notes
        .filter((n) => hasText(n.keyLessons))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 5),
    [notes],
  );
  const bookById = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);

  if (!ready) return null;

  if (books.length === 0) {
    return (
      <>
        <PageHeader title="Welcome to Founder Intelligence" />
        <div className="welcome">
          <p className="lede">A quiet place to turn what you read into what you know.</p>
          <ol className="welcome-steps">
            <li>
              <strong>Add a book.</strong> Only a title is needed.
            </li>
            <li>
              <strong>Capture a chapter.</strong> Jot down lessons, decisions, business insights, opportunities and open questions.
            </li>
            <li>
              <strong>Revisit.</strong> Search the Founder Journal and collect ideas that keep coming up.
            </li>
          </ol>
          <Link to="/books/new" className="btn btn-primary btn-lg">
            <IconPlus /> Add your first book
          </Link>
          <p className="muted small">Your data stays in this browser. You can export a backup at any time from Backup &amp; data.</p>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Dashboard" subtitle="What you’re reading, and what you’ve learned lately." />

      <dl className="summary" aria-label="Summary">
        <div>
          <dt>Currently reading</dt>
          <dd>{reading.length}</dd>
        </div>
        <div>
          <dt>Completed</dt>
          <dd>{completed}</dd>
        </div>
        <div>
          <dt>Chapter notes</dt>
          <dd>{notes.length}</dd>
        </div>
      </dl>

      <section className="section" aria-labelledby="reading-h">
        <div className="section-head">
          <h2 id="reading-h">Currently reading</h2>
        </div>
        {reading.length === 0 ? (
          <EmptyState
            title="Nothing in progress"
            action={
              <Link to="/library" className="btn">
                Open My Library
              </Link>
            }
          >
            Set a book’s status to Reading to see it here.
          </EmptyState>
        ) : (
          <div className="book-grid">
            {reading.map((b) => (
              <BookCard key={b.id} book={b} notes={notes.filter((n) => n.bookId === b.id)}>
                <Link to={`/books/${b.id}/notes/new`} className="btn btn-sm btn-raised" aria-label={`Add chapter note to ${b.title}`}>
                  <IconPlus /> Add note
                </Link>
              </BookCard>
            ))}
          </div>
        )}
      </section>

      <section className="section" aria-labelledby="insights-h">
        <div className="section-head">
          <h2 id="insights-h">Recently captured insights</h2>
          {notes.length > 0 && (
            <Link to="/journal" className="link-quiet">
              Open Founder Journal →
            </Link>
          )}
        </div>
        {insights.length === 0 ? (
          <EmptyState title="No insights captured yet">
            Add a chapter note with key lessons and it will show up here.
          </EmptyState>
        ) : (
          <ul className="insight-list">
            {insights.map((n) => {
              const book = bookById.get(n.bookId);
              return (
                <li key={n.id} className="insight">
                  <p className="insight-source">
                    <Link to={`/notes/${n.id}`}>
                      {book?.title ?? 'Unknown book'} — {n.chapterLabel}
                    </Link>
                    <span className="muted"> · {formatDate(n.noteDate)}</span>
                  </p>
                  <p className="prewrap clamp-3">{preview(n.keyLessons, 260)}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
