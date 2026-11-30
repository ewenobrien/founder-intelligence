import type { Book, ChapterNote } from '../types';
import { NOTE_TEXT_FIELDS } from '../types';

export function normalise(s: string): string {
  return s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
}

/** Every whitespace-separated term must appear somewhere in the haystack (case/accent-insensitive, partial). */
export function matchesQuery(haystack: string, query: string): boolean {
  const terms = normalise(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const h = normalise(haystack);
  return terms.every((t) => h.includes(t));
}

export function bookHaystack(book: Book): string {
  return [book.title, book.author].join(' \n ');
}

export function noteHaystack(note: ChapterNote, book: Book | undefined): string {
  const parts = [note.chapterLabel, ...NOTE_TEXT_FIELDS.map((f) => note[f])];
  if (book) parts.push(book.title, book.author);
  return parts.join(' \n ');
}

export function hasText(s: string): boolean {
  return s.trim().length > 0;
}

export function preview(s: string, max = 220): string {
  const t = s.trim().replace(/\n{3,}/g, '\n\n');
  return t.length > max ? `${t.slice(0, max).trimEnd()}…` : t;
}
