import { Link } from 'react-router-dom';
import type { Book, ChapterNote } from '../types';
import { formatDate } from '../lib/dates';
import { hasText, preview } from '../lib/search';
import { StatusBadge } from './ui';
import { IconEdit } from './Icons';

/** Compact card used on the book page, the journal and the dashboard. */
export function NoteCard({
  note,
  book,
  showBook = false,
}: {
  note: ChapterNote;
  book?: Book;
  showBook?: boolean;
}) {
  const headline = hasText(note.keyLessons) ? note.keyLessons : '';
  return (
    <article className="note-card">
      <header className="note-card-head">
        <div>
          {showBook && book && (
            <p className="note-book">
              <Link to={`/books/${book.id}`}>{book.title}</Link>
              {book.author && <span className="muted"> · {book.author}</span>}
            </p>
          )}
          <h3 className="note-chapter">
            <Link to={`/notes/${note.id}`}>{note.chapterLabel}</Link>
          </h3>
          <p className="note-meta">
            <time dateTime={note.noteDate}>{formatDate(note.noteDate)}</time>
            {!showBook && book && <span className="visually-hidden"> in {book.title}</span>}
            <StatusBadge status={note.readingStatus} />
          </p>
        </div>
        <Link
          to={`/notes/${note.id}/edit`}
          className="btn btn-ghost btn-icon"
          aria-label={`Edit note: ${note.chapterLabel}${book ? ` in ${book.title}` : ''}`}
        >
          <IconEdit />
        </Link>
      </header>

      {headline ? (
        <div className="note-snippet">
          <h4>Key lessons</h4>
          <p className="prewrap">{preview(headline, 280)}</p>
        </div>
      ) : (
        <p className="muted note-snippet">
          {fallbackPreview(note) || 'No details captured yet.'}
        </p>
      )}

      {hasText(note.opportunities) && (
        <div className="note-extra note-extra-opp">
          <h4>Opportunity</h4>
          <p className="prewrap">{preview(note.opportunities, 200)}</p>
        </div>
      )}
      {hasText(note.questions) && (
        <div className="note-extra">
          <h4>Question</h4>
          <p className="prewrap">{preview(note.questions, 200)}</p>
        </div>
      )}
    </article>
  );
}

function fallbackPreview(n: ChapterNote): string {
  const first = [n.businessInsight, n.technologyAndSystems, n.interestingDecisions, n.personalApplication, n.generalNotes, n.quotesAndReferences].find(hasText);
  return first ? preview(first, 200) : '';
}
