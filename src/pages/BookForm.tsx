import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../store';
import { BOOK_STATUSES, CATEGORIES } from '../types';
import { parseTags, validateBookDraft, type BookDraft, type Errors } from '../lib/validate';
import { useDocumentTitle, useUnsavedGuard } from '../lib/hooks';
import { Field, PageHeader, describedBy } from '../components/ui';
import { UnsavedDialog } from '../components/UnsavedDialog';
import { NotFound } from './NotFound';

const EMPTY: BookDraft = {
  title: '',
  author: '',
  description: '',
  coverImageUrl: '',
  totalChapters: '',
  category: '',
  tags: [],
  status: 'To Read',
  startDate: '',
  finishDate: '',
  readingGoal: '',
};

export function BookForm() {
  const { bookId } = useParams();
  const { books, ready } = useStore();
  const existing = bookId ? books.find((b) => b.id === bookId) : undefined;
  const editing = Boolean(bookId);

  useDocumentTitle(editing ? 'Edit book' : 'Add book');
  if (!ready) return null;
  if (editing && !existing) return <NotFound what="book" />;

  return <BookFormInner key={existing?.id ?? 'new'} initial={existing ? toDraft(existing) : EMPTY} bookId={existing?.id} />;
}

function toDraft(b: import('../types').Book): BookDraft {
  return {
    title: b.title,
    author: b.author,
    description: b.description,
    coverImageUrl: b.coverImageUrl,
    totalChapters: b.totalChapters === null ? '' : String(b.totalChapters),
    category: b.category,
    tags: b.tags,
    status: b.status,
    startDate: b.startDate,
    finishDate: b.finishDate,
    readingGoal: b.readingGoal,
  };
}

function BookFormInner({ initial, bookId }: { initial: BookDraft; bookId?: string }) {
  const navigate = useNavigate();
  const { addBook, updateBook } = useStore();
  const [draft, setDraft] = useState<BookDraft>(initial);
  const [tagText, setTagText] = useState(initial.tags.join(', '));
  const [errors, setErrors] = useState<Errors<BookDraft>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const dirty = useMemo(
    () => JSON.stringify({ ...draft, tags: parseTags(tagText) }) !== JSON.stringify(initial),
    [draft, tagText, initial],
  );
  const { blocker, allowNavigation } = useUnsavedGuard(dirty && !saving);

  const set = <K extends keyof BookDraft>(k: K, v: BookDraft[K]) => {
    setDraft((d) => ({ ...d, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const final = { ...draft, tags: parseTags(tagText) };
    const errs = validateBookDraft(final);
    setErrors(errs);
    const firstBad = (Object.keys(errs) as (keyof BookDraft)[])[0];
    if (firstBad) {
      document.getElementById(`book-${firstBad}`)?.focus();
      return;
    }
    setSaving(true);
    setSaveError('');
    const res = bookId ? await updateBook(bookId, final) : await addBook(final);
    if (!res.ok) {
      setSaving(false);
      setSaveError(res.error);
      return;
    }
    allowNavigation();
    navigate(`/books/${res.value.id}`, { replace: true });
  }

  const categoryOptions: string[] = [...CATEGORIES];
  if (draft.category && !categoryOptions.includes(draft.category)) categoryOptions.push(draft.category);

  const input = (k: keyof BookDraft) => ({
    id: `book-${k}`,
    'aria-invalid': errors[k] ? true : undefined,
    'aria-describedby': describedBy(`book-${k}`, false, Boolean(errors[k])),
  });

  return (
    <>
      <PageHeader
        title={bookId ? 'Edit book' : 'Add a book'}
        subtitle={bookId ? undefined : 'Only the title is required. You can fill in the rest any time.'}
        back={bookId ? { to: `/books/${bookId}`, label: 'Back to book' } : { to: '/library', label: 'My Library' }}
      />
      <form className="form" onSubmit={onSubmit} noValidate>
        <div className="form-grid">
          <Field id="book-title" label="Title *" error={errors.title}>
            <input
              {...input('title')}
              type="text"
              value={draft.title}
              onChange={(e) => set('title', e.target.value)}
              autoComplete="off"
              autoFocus={!bookId}
              required
            />
          </Field>
          <Field id="book-author" label="Author">
            <input id="book-author" type="text" value={draft.author} onChange={(e) => set('author', e.target.value)} autoComplete="off" />
          </Field>
        </div>

        <Field id="book-description" label="Short description">
          <textarea id="book-description" rows={3} value={draft.description} onChange={(e) => set('description', e.target.value)} />
        </Field>

        <Field
          id="book-readingGoal"
          label="Why I'm reading this"
          help="What do you hope to learn?"
        >
          <textarea
            id="book-readingGoal"
            aria-describedby="book-readingGoal-help"
            rows={3}
            value={draft.readingGoal}
            onChange={(e) => set('readingGoal', e.target.value)}
          />
        </Field>

        <div className="form-grid">
          <Field id="book-status" label="Status">
            <select id="book-status" value={draft.status} onChange={(e) => set('status', e.target.value as BookDraft['status'])}>
              {BOOK_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field id="book-category" label="Category">
            <select id="book-category" value={draft.category} onChange={(e) => set('category', e.target.value)}>
              <option value="">None</option>
              {categoryOptions.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
        </div>

        <div className="form-grid">
          <Field id="book-totalChapters" label="Total chapters" help="Leave blank if you don't know. Progress is then shown as chapters captured." error={errors.totalChapters}>
            <input
              {...input('totalChapters')}
              aria-describedby={describedBy('book-totalChapters', true, Boolean(errors.totalChapters))}
              type="text"
              inputMode="numeric"
              value={draft.totalChapters}
              onChange={(e) => set('totalChapters', e.target.value)}
            />
          </Field>
          <Field id="book-tags" label="Tags" help="Separate with commas.">
            <input
              id="book-tags"
              aria-describedby="book-tags-help"
              type="text"
              value={tagText}
              onChange={(e) => setTagText(e.target.value)}
              placeholder="semiconductors, hardware"
            />
          </Field>
        </div>

        <div className="form-grid">
          <Field id="book-startDate" label="Start date" error={errors.startDate}>
            <input {...input('startDate')} type="date" value={draft.startDate} onChange={(e) => set('startDate', e.target.value)} />
          </Field>
          <Field id="book-finishDate" label="Finish date" error={errors.finishDate}>
            <input {...input('finishDate')} type="date" value={draft.finishDate} onChange={(e) => set('finishDate', e.target.value)} />
          </Field>
        </div>

        <Field id="book-coverImageUrl" label="Cover image URL" help="Optional. A neutral placeholder is used otherwise." error={errors.coverImageUrl}>
          <input
            {...input('coverImageUrl')}
            aria-describedby={describedBy('book-coverImageUrl', true, Boolean(errors.coverImageUrl))}
            type="url"
            value={draft.coverImageUrl}
            onChange={(e) => set('coverImageUrl', e.target.value)}
            placeholder="https://…"
          />
        </Field>

        {saveError && (
          <p className="form-error" role="alert">
            {saveError}
          </p>
        )}

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : bookId ? 'Save changes' : 'Add book'}
          </button>
          <Link to={bookId ? `/books/${bookId}` : '/library'} className="btn">
            Cancel
          </Link>
          {dirty && <span className="save-state save-state-dirty" role="status">Unsaved changes</span>}
        </div>
      </form>
      <UnsavedDialog blocker={blocker} />
    </>
  );
}
