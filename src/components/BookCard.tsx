import { Link } from 'react-router-dom';
import type { Book, ChapterNote } from '../types';
import { computeProgress } from '../lib/progress';
import { formatRelative } from '../lib/dates';
import { Cover, ProgressMeter, StatusBadge, TagList } from './ui';

export function BookCard({ book, notes, children }: { book: Book; notes: ChapterNote[]; children?: React.ReactNode }) {
  const progress = computeProgress(book, notes);
  return (
    <article className="book-card">
      <Cover book={book} size="md" />
      <div className="book-card-body">
        <h3 className="book-card-title">
          <Link to={`/books/${book.id}`} className="stretched">
            {book.title}
          </Link>
        </h3>
        {book.author && <p className="book-card-author">{book.author}</p>}
        <div className="book-meta-row">
          <StatusBadge status={book.status} />
          {book.category && <span className="chip">{book.category}</span>}
        </div>
        <ProgressMeter progress={progress} compact />
        <TagList tags={book.tags} />
        <p className="muted small">Updated {formatRelative(book.updatedAt)}</p>
        {children && <div className="book-card-actions">{children}</div>}
      </div>
    </article>
  );
}
