import type { Book, ChapterNote } from '../types';
import { isValidDateOnly } from './dates';

export type Errors<T> = Partial<Record<keyof T | 'form', string>>;

export type BookDraft = Pick<
  Book,
  | 'title'
  | 'author'
  | 'description'
  | 'coverImageUrl'
  | 'category'
  | 'tags'
  | 'status'
  | 'startDate'
  | 'finishDate'
  | 'readingGoal'
> & { totalChapters: string };

export function validateBookDraft(d: BookDraft): Errors<BookDraft> {
  const e: Errors<BookDraft> = {};
  if (!d.title.trim()) e.title = 'Give the book a title.';
  const t = d.totalChapters.trim();
  if (t !== '' && !(/^\d+$/.test(t) && Number(t) > 0 && Number(t) <= 9999)) {
    e.totalChapters = 'Enter a whole number above zero, or leave blank if unknown.';
  }
  if (d.startDate && !isValidDateOnly(d.startDate)) e.startDate = 'Enter a valid date.';
  if (d.finishDate && !isValidDateOnly(d.finishDate)) e.finishDate = 'Enter a valid date.';
  if (!e.startDate && !e.finishDate && d.startDate && d.finishDate && d.finishDate < d.startDate) {
    e.finishDate = 'The finish date is before the start date.';
  }
  const url = d.coverImageUrl.trim();
  if (url && !/^https?:\/\//i.test(url) && !/^data:image\//i.test(url)) {
    e.coverImageUrl = 'Use a full image address starting with http:// or https://.';
  }
  return e;
}

export function validateNoteDraft(n: Pick<ChapterNote, 'chapterLabel' | 'noteDate'>): Errors<ChapterNote> {
  const e: Errors<ChapterNote> = {};
  if (!n.chapterLabel.trim()) e.chapterLabel = 'Add a chapter label, e.g. “Chapter 1” or “Introduction”.';
  if (!n.noteDate || !isValidDateOnly(n.noteDate)) e.noteDate = 'Enter a valid date.';
  return e;
}

export function parseTags(input: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of input.split(/[,\n]/)) {
    const t = raw.trim().replace(/\s+/g, ' ');
    const k = t.toLowerCase();
    if (t && !seen.has(k)) {
      seen.add(k);
      out.push(t);
    }
  }
  return out;
}
