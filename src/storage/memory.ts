import type { Book, ChapterNote } from '../types';
import type { Storage } from './storage';

/** Fallback when IndexedDB is unavailable (e.g. some private modes). Not persistent. */
export function createMemoryStorage(): Storage {
  let books = new Map<string, Book>();
  let notes = new Map<string, ChapterNote>();
  return {
    kind: 'memory',
    async loadAll() {
      return { books: [...books.values()], notes: [...notes.values()] };
    },
    async putBook(b) {
      books.set(b.id, b);
    },
    async deleteBook(id) {
      books.delete(id);
      for (const [k, n] of notes) if (n.bookId === id) notes.delete(k);
    },
    async putNote(n) {
      if (!books.has(n.bookId)) throw new Error('The book for this note no longer exists.');
      notes.set(n.id, n);
    },
    async deleteNote(id) {
      notes.delete(id);
    },
    async replaceAll(b, n) {
      books = new Map(b.map((x) => [x.id, x]));
      notes = new Map(n.map((x) => [x.id, x]));
    },
    async mergeAll(b, n) {
      let addedBooks = 0;
      let addedNotes = 0;
      for (const x of b) if (!books.has(x.id)) (books.set(x.id, x), addedBooks++);
      for (const x of n) if (!notes.has(x.id) && books.has(x.bookId)) (notes.set(x.id, x), addedNotes++);
      return { addedBooks, addedNotes };
    },
  };
}
