import type { Book, ChapterNote } from '../types';

/**
 * The only thing the UI knows about persistence. Swap the implementation
 * (e.g. for a cloud-synced one) without touching components.
 */
export interface Storage {
  readonly kind: 'indexeddb' | 'memory';
  loadAll(): Promise<{ books: Book[]; notes: ChapterNote[] }>;
  putBook(book: Book): Promise<void>;
  /** Deletes the book and all of its notes atomically. */
  deleteBook(id: string): Promise<void>;
  putNote(note: ChapterNote): Promise<void>;
  deleteNote(id: string): Promise<void>;
  /** Atomically replaces everything. */
  replaceAll(books: Book[], notes: ChapterNote[]): Promise<void>;
  /** Atomically adds records whose ids don't exist yet; never touches existing ones. */
  mergeAll(books: Book[], notes: ChapterNote[]): Promise<{ addedBooks: number; addedNotes: number }>;
}
