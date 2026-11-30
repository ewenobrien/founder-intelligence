import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStore } from '../store';
import { BOOK_STATUSES } from '../types';
import { computeProgress } from '../lib/progress';
import { bookHaystack, matchesQuery } from '../lib/search';
import { useDocumentTitle } from '../lib/hooks';
import { BookCard } from '../components/BookCard';
import { EmptyState, PageHeader } from '../components/ui';
import { IconPlus, IconSearch } from '../components/Icons';

type Sort = 'updated' | 'title' | 'progress';

export function Library() {
  useDocumentTitle('My Library');
  const { books, notes, ready } = useStore();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const sort = (params.get('sort') as Sort) || 'updated';

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value && !(key === 'sort' && value === 'updated')) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const rows = useMemo(() => {
    const byBook = new Map<string, typeof notes>();
    for (const n of notes) {
      const list = byBook.get(n.bookId);
      if (list) list.push(n);
      else byBook.set(n.bookId, [n]);
    }
    const items = books
      .filter((b) => (!status || b.status === status) && matchesQuery(bookHaystack(b), q))
      .map((b) => {
        const bn = byBook.get(b.id) ?? [];
        return { book: b, notes: bn, progress: computeProgress(b, bn) };
      });
    items.sort((a, b) => {
      if (sort === 'title') return a.book.title.localeCompare(b.book.title, undefined, { sensitivity: 'base' });
      if (sort === 'progress') {
        const pa = a.progress.percent ?? -1;
        const pb = b.progress.percent ?? -1;
        return pb - pa || b.progress.chaptersNoted - a.progress.chaptersNoted || a.book.title.localeCompare(b.book.title);
      }
      return b.book.updatedAt.localeCompare(a.book.updatedAt);
    });
    return items;
  }, [books, notes, q, status, sort]);

  if (!ready) return null;

  const filtering = Boolean(q || status);

  return (
    <>
      <PageHeader
        title="My Library"
        subtitle={books.length ? `${books.length} ${books.length === 1 ? 'book' : 'books'}` : undefined}
        actions={
          <Link to="/books/new" className="btn btn-primary">
            <IconPlus /> Add book
          </Link>
        }
      />

      {books.length === 0 ? (
        <EmptyState
          title="Your library is empty"
          action={
            <Link to="/books/new" className="btn btn-primary">
              <IconPlus /> Add your first book
            </Link>
          }
        >
          Add a book you’re reading, plan to read, or have finished, then capture what you learn chapter by chapter.
        </EmptyState>
      ) : (
        <>
          <div className="toolbar toolbar-wrap" role="search">
            <div className="search-box">
              <IconSearch />
              <input type="search" aria-label="Search by title or author" placeholder="Search title or author" value={q} onChange={(e) => update('q', e.target.value)} />
            </div>
            <label className="inline-select">
              <span>Status</span>
              <select value={status} onChange={(e) => update('status', e.target.value)}>
                <option value="">All</option>
                {BOOK_STATUSES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="inline-select">
              <span>Sort</span>
              <select value={sort} onChange={(e) => update('sort', e.target.value)}>
                <option value="updated">Recently updated</option>
                <option value="title">Title</option>
                <option value="progress">Reading progress</option>
              </select>
            </label>
          </div>

          <p className="visually-hidden" role="status" aria-live="polite">
            {rows.length} {rows.length === 1 ? 'book' : 'books'} shown
          </p>

          {rows.length === 0 ? (
            <EmptyState
              title="No books match"
              action={
                filtering && (
                  <button type="button" className="btn" onClick={() => setParams({}, { replace: true })}>
                    Clear search and filters
                  </button>
                )
              }
            >
              Try a different search or status.
            </EmptyState>
          ) : (
            <div className="book-grid">
              {rows.map((r) => (
                <BookCard key={r.book.id} book={r.book} notes={r.notes} />
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
