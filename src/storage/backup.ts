import {
  BOOK_STATUSES,
  NOTE_TEXT_FIELDS,
  READING_STATUSES,
  type BackupFile,
  type Book,
  type BookStatus,
  type ChapterNote,
  type ReadingStatus,
} from '../types';
import { isValidDateOnly, nowISO } from '../lib/dates';

export class BackupError extends Error {}

export function buildBackup(books: Book[], notes: ChapterNote[]): BackupFile {
  return { app: 'founder-intelligence', version: 1, exportedAt: nowISO(), books, notes };
}

export function backupFilename(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `founder-intelligence-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`;
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function timestamp(v: unknown, fallback: string): string {
  return typeof v === 'string' && !Number.isNaN(new Date(v).getTime()) ? v : fallback;
}
function dateOnly(v: unknown): string {
  return typeof v === 'string' && isValidDateOnly(v) ? v : '';
}

export interface ParsedBackup {
  books: Book[];
  notes: ChapterNote[];
  /** notes dropped because they referenced a book that isn't in the file */
  skippedNotes: number;
  exportedAt: string;
}

/** Validate and normalise untrusted JSON. Throws BackupError with a readable message. */
export function parseBackup(text: string): ParsedBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('This file is not valid JSON.');
  }
  if (!isObj(raw) || raw.app !== 'founder-intelligence') {
    throw new BackupError('This does not look like a Founder Intelligence backup.');
  }
  if (raw.version !== 1) {
    throw new BackupError(
      `Unsupported backup version (${String(raw.version)}). This app understands version 1.`,
    );
  }
  if (!Array.isArray(raw.books) || !Array.isArray(raw.notes)) {
    throw new BackupError('The backup is missing its books or notes list.');
  }

  const now = nowISO();
  const books: Book[] = [];
  const bookIds = new Set<string>();

  raw.books.forEach((b, i) => {
    if (!isObj(b)) throw new BackupError(`Book #${i + 1} is malformed.`);
    const id = str(b.id).trim();
    const title = str(b.title).trim();
    if (!id) throw new BackupError(`Book #${i + 1} has no id.`);
    if (!title) throw new BackupError(`Book #${i + 1} has no title.`);
    if (bookIds.has(id)) throw new BackupError(`Duplicate book id found in the backup ("${id}").`);
    bookIds.add(id);
    const total = typeof b.totalChapters === 'number' && Number.isInteger(b.totalChapters) && b.totalChapters > 0 ? b.totalChapters : null;
    const createdAt = timestamp(b.createdAt, now);
    books.push({
      id,
      title,
      author: str(b.author),
      description: str(b.description),
      coverImageUrl: str(b.coverImageUrl),
      totalChapters: total,
      category: str(b.category),
      tags: Array.isArray(b.tags) ? b.tags.filter((t): t is string => typeof t === 'string').map((t) => t.trim()).filter(Boolean) : [],
      status: (BOOK_STATUSES as readonly string[]).includes(str(b.status)) ? (b.status as BookStatus) : 'To Read',
      startDate: dateOnly(b.startDate),
      finishDate: dateOnly(b.finishDate),
      readingGoal: str(b.readingGoal),
      createdAt,
      updatedAt: timestamp(b.updatedAt, createdAt),
    });
  });

  const notes: ChapterNote[] = [];
  const noteIds = new Set<string>();
  let skippedNotes = 0;

  raw.notes.forEach((n, i) => {
    if (!isObj(n)) throw new BackupError(`Note #${i + 1} is malformed.`);
    const id = str(n.id).trim();
    const label = str(n.chapterLabel).trim();
    if (!id) throw new BackupError(`Note #${i + 1} has no id.`);
    if (!label) throw new BackupError(`Note #${i + 1} has no chapter label.`);
    if (noteIds.has(id)) throw new BackupError(`Duplicate note id found in the backup ("${id}").`);
    noteIds.add(id);
    const bookId = str(n.bookId).trim();
    if (!bookIds.has(bookId)) {
      skippedNotes++;
      return;
    }
    const createdAt = timestamp(n.createdAt, now);
    const note = {
      id,
      bookId,
      chapterLabel: label,
      chapterOrder: typeof n.chapterOrder === 'number' && Number.isFinite(n.chapterOrder) ? n.chapterOrder : null,
      readingStatus: (READING_STATUSES as readonly string[]).includes(str(n.readingStatus))
        ? (n.readingStatus as ReadingStatus)
        : 'Not started',
      noteDate: dateOnly(n.noteDate) || createdAt.slice(0, 10),
      createdAt,
      updatedAt: timestamp(n.updatedAt, createdAt),
    } as ChapterNote;
    for (const f of NOTE_TEXT_FIELDS) note[f] = str(n[f]);
    notes.push(note);
  });

  return { books, notes, skippedNotes, exportedAt: timestamp(raw.exportedAt, '') };
}
