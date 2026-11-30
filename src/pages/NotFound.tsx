import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui';
import { useDocumentTitle } from '../lib/hooks';

export function NotFound({ what = 'page' }: { what?: 'page' | 'book' | 'note' }) {
  useDocumentTitle('Not found');
  const text =
    what === 'book'
      ? 'This book no longer exists. It may have been deleted, possibly in another tab.'
      : what === 'note'
        ? 'This note no longer exists. It may have been deleted, possibly in another tab.'
        : 'There is nothing at this address.';
  return (
    <EmptyState
      title={`${what === 'page' ? 'Page' : what === 'book' ? 'Book' : 'Note'} not found`}
      action={
        <Link to={what === 'note' ? '/journal' : '/library'} className="btn btn-primary">
          {what === 'note' ? 'Go to Founder Journal' : 'Go to My Library'}
        </Link>
      }
    >
      {text}
    </EmptyState>
  );
}
