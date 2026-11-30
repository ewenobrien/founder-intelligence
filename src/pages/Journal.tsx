import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStore } from '../store';
import { formatDate } from '../lib/dates';
import { hasText, matchesQuery, noteHaystack, normalise } from '../lib/search';
import { useDocumentTitle } from '../lib/hooks';
import { EmptyState, PageHeader, StatusBadge } from '../components/ui';
import { NoteCard } from '../components/NoteCard';
import { IconSearch } from '../components/Icons';

type View = 'timeline' | 'ideas';

export function Journal() {
  const { books, notes, ready } = useStore();
  const [params, setParams] = useSearchParams();
  const view: View = params.get('view') === 'ideas' ? 'ideas' : 'timeline';
  const q = params.get('q') ?? '';
  const bookId = params.get('book') ?? '';
  const group = params.get('group') ?? ''; // "c:Category" | "t:tag"
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const onlyOpp = params.get('opp') === '1';
  const onlyQ = params.get('questions') === '1';
  useDocumentTitle(view === 'ideas' ? 'Ideas & Opportunities' : 'Founder Journal');

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const clearFilters = () => {
    const next = new URLSearchParams();
    if (view === 'ideas') next.set('view', 'ideas');
    setParams(next, { replace: true });
  };

  const bookById = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const categories = useMemo(() => [...new Set(books.map((b) => b.category).filter(Boolean))].sort(), [books]);
  const tags = useMemo(() => {
    const m = new Map<string, string>();
    for (const b of books) for (const t of b.tags) if (!m.has(normalise(t))) m.set(normalise(t), t);
    return [...m.values()].sort((a, b) => a.localeCompare(b));
  }, [books]);

  const results = useMemo(() => {
    return notes
      .filter((n) => {
        const book = bookById.get(n.bookId);
        if (!book) return false;
        if (bookId && n.bookId !== bookId) return false;
        if (group.startsWith('c:') && book.category !== group.slice(2)) return false;
        if (group.startsWith('t:') && !book.tags.some((t) => normalise(t) === normalise(group.slice(2)))) return false;
        if (from && n.noteDate < from) return false;
        if (to && n.noteDate > to) return false;
        if (view === 'ideas' || onlyOpp) {
          if (!hasText(n.opportunities)) return false;
        }
        if (onlyQ && !hasText(n.questions)) return false;
        const hay =
          view === 'ideas'
            ? [n.opportunities, n.chapterLabel, book.title, book.author].join(' \n ')
            : noteHaystack(n, book);
        return matchesQuery(hay, q);
      })
      .sort((a, b) => b.noteDate.localeCompare(a.noteDate) || b.createdAt.localeCompare(a.createdAt));
  }, [notes, bookById, bookId, group, from, to, onlyOpp, onlyQ, q, view]);

  if (!ready) return null;

  const filtering = Boolean(q || bookId || group || from || to || onlyOpp || onlyQ);
  const dateOrderBad = Boolean(from && to && to < from);

  return (
    <>
      <PageHeader title="Founder Journal" subtitle="Everything you’ve captured, across every book." />

      <div className="tabs" role="tablist" aria-label="Journal views">
        <button
          type="button"
          role="tab"
          aria-selected={view === 'timeline'}
          className="tab"
          onClick={() => {
            const next = new URLSearchParams(params);
            next.delete('view');
            setParams(next, { replace: true });
          }}
        >
          All notes
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === 'ideas'}
          className="tab"
          onClick={() => update('view', 'ideas')}
        >
          Ideas &amp; Opportunities
        </button>
      </div>

      {notes.length === 0 ? (
        <EmptyState
          title="No chapter notes yet"
          action={
            books.length > 0 ? (
              <Link to="/library" className="btn btn-primary">
                Choose a book
              </Link>
            ) : (
              <Link to="/books/new" className="btn btn-primary">
                Add your first book
              </Link>
            )
          }
        >
          Notes you capture in any book will collect here, newest first.
        </EmptyState>
      ) : (
        <>
          <div className="filters" role="search">
            <div className="search-box">
              <IconSearch />
              <input
                type="search"
                aria-label="Search notes"
                placeholder={view === 'ideas' ? 'Search opportunities' : 'Search books, chapters and notes'}
                value={q}
                onChange={(e) => update('q', e.target.value)}
              />
            </div>
            <div className="filter-row">
              <label className="inline-select">
                <span>Book</span>
                <select value={bookId} onChange={(e) => update('book', e.target.value)}>
                  <option value="">All books</option>
                  {[...books]
                    .sort((a, b) => a.title.localeCompare(b.title))
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.title}
                      </option>
                    ))}
                </select>
              </label>
              {(categories.length > 0 || tags.length > 0) && (
                <label className="inline-select">
                  <span>Category / tag</span>
                  <select value={group} onChange={(e) => update('group', e.target.value)}>
                    <option value="">Any</option>
                    {categories.length > 0 && (
                      <optgroup label="Category">
                        {categories.map((c) => (
                          <option key={c} value={`c:${c}`}>
                            {c}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {tags.length > 0 && (
                      <optgroup label="Tag">
                        {tags.map((t) => (
                          <option key={t} value={`t:${t}`}>
                            {t}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </label>
              )}
              <label className="inline-select">
                <span>From</span>
                <input type="date" value={from} onChange={(e) => update('from', e.target.value)} />
              </label>
              <label className="inline-select">
                <span>To</span>
                <input type="date" value={to} onChange={(e) => update('to', e.target.value)} />
              </label>
            </div>
            <div className="filter-row">
              {view === 'timeline' && (
                <label className="check">
                  <input type="checkbox" checked={onlyOpp} onChange={(e) => update('opp', e.target.checked ? '1' : '')} />
                  Has opportunities
                </label>
              )}
              <label className="check">
                <input type="checkbox" checked={onlyQ} onChange={(e) => update('questions', e.target.checked ? '1' : '')} />
                Has open questions
              </label>
              {filtering && (
                <button type="button" className="btn btn-sm btn-ghost" onClick={clearFilters}>
                  Clear filters
                </button>
              )}
            </div>
            {dateOrderBad && (
              <p className="field-error" role="alert">
                The “to” date is before the “from” date, so nothing can match.
              </p>
            )}
          </div>

          <p className="result-count" role="status" aria-live="polite">
            {results.length} {view === 'ideas' ? (results.length === 1 ? 'opportunity' : 'opportunities') : results.length === 1 ? 'note' : 'notes'}
            {filtering ? ' match' : ''}
          </p>

          {results.length === 0 ? (
            <EmptyState
              title={view === 'ideas' && !filtering ? 'No opportunities captured yet' : 'Nothing matches'}
              action={
                filtering && (
                  <button type="button" className="btn" onClick={clearFilters}>
                    Clear search and filters
                  </button>
                )
              }
            >
              {view === 'ideas' && !filtering
                ? 'When a chapter reveals a problem worth solving, add it under “Potential opportunities” in that note.'
                : 'Try fewer words or remove a filter.'}
            </EmptyState>
          ) : view === 'ideas' ? (
            <ul className="idea-list">
              {results.map((n) => {
                const book = bookById.get(n.bookId)!;
                return (
                  <li key={n.id} className="idea">
                    <p className="prewrap idea-text">{n.opportunities}</p>
                    <p className="idea-source">
                      <Link to={`/notes/${n.id}`}>
                        {book.title} — {n.chapterLabel}
                      </Link>
                      <span className="muted">
                        {book.author ? ` · ${book.author}` : ''} · {formatDate(n.noteDate)}
                      </span>{' '}
                      <StatusBadge status={n.readingStatus} />
                    </p>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="note-list">
              {results.map((n) => (
                <NoteCard key={n.id} note={n} book={bookById.get(n.bookId)} showBook />
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
