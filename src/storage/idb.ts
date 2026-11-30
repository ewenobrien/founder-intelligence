import type { Book, ChapterNote } from '../types';
import type { Storage } from './storage';

const DB_NAME = 'founder-intelligence';
const DB_VERSION = 1;
const BOOKS = 'books';
const NOTES = 'notes';

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error ?? new Error('IndexedDB request failed'));
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

export function friendlyStorageError(e: unknown): string {
  if (e instanceof DOMException && e.name === 'QuotaExceededError') {
    return 'Browser storage is full. Export a backup and free some space, then try again.';
  }
  const msg = e instanceof Error ? e.message : String(e);
  return `Could not save to browser storage (${msg}).`;
}

export async function openIndexedDbStorage(factory: IDBFactory = indexedDB): Promise<Storage> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    let r: IDBOpenDBRequest;
    try {
      r = factory.open(DB_NAME, DB_VERSION);
    } catch (e) {
      reject(e);
      return;
    }
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains(BOOKS)) d.createObjectStore(BOOKS, { keyPath: 'id' });
      if (!d.objectStoreNames.contains(NOTES)) {
        const notes = d.createObjectStore(NOTES, { keyPath: 'id' });
        notes.createIndex('bookId', 'bookId', { unique: false });
      }
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error ?? new Error('Could not open IndexedDB'));
    r.onblocked = () => reject(new Error('Database is blocked by another tab'));
  });

  // If another tab upgrades the schema later, close so it isn't blocked.
  db.onversionchange = () => db.close();

  return {
    kind: 'indexeddb',

    async loadAll() {
      const tx = db.transaction([BOOKS, NOTES], 'readonly');
      const [books, notes] = await Promise.all([
        req(tx.objectStore(BOOKS).getAll() as IDBRequest<Book[]>),
        req(tx.objectStore(NOTES).getAll() as IDBRequest<ChapterNote[]>),
      ]);
      return { books, notes };
    },

    async putBook(book) {
      const tx = db.transaction(BOOKS, 'readwrite');
      tx.objectStore(BOOKS).put(book);
      await done(tx);
    },

    async deleteBook(id) {
      const tx = db.transaction([BOOKS, NOTES], 'readwrite');
      tx.objectStore(BOOKS).delete(id);
      const notes = tx.objectStore(NOTES);
      const keys = await req(notes.index('bookId').getAllKeys(id));
      for (const k of keys) notes.delete(k);
      await done(tx);
    },

    async putNote(note) {
      // Enforce referential integrity inside the same transaction as the write.
      const tx = db.transaction([BOOKS, NOTES], 'readwrite');
      const book = await req(tx.objectStore(BOOKS).getKey(note.bookId));
      if (book === undefined) {
        tx.abort();
        await done(tx).catch(() => undefined);
        throw new Error('The book for this note no longer exists.');
      }
      tx.objectStore(NOTES).put(note);
      await done(tx);
    },

    async deleteNote(id) {
      const tx = db.transaction(NOTES, 'readwrite');
      tx.objectStore(NOTES).delete(id);
      await done(tx);
    },

    async replaceAll(books, notes) {
      const tx = db.transaction([BOOKS, NOTES], 'readwrite');
      tx.objectStore(BOOKS).clear();
      tx.objectStore(NOTES).clear();
      for (const b of books) tx.objectStore(BOOKS).put(b);
      for (const n of notes) tx.objectStore(NOTES).put(n);
      await done(tx);
    },

    async mergeAll(books, notes) {
      const tx = db.transaction([BOOKS, NOTES], 'readwrite');
      const bs = tx.objectStore(BOOKS);
      const ns = tx.objectStore(NOTES);
      let addedBooks = 0;
      let addedNotes = 0;
      for (const b of books) {
        if ((await req(bs.getKey(b.id))) === undefined) {
          bs.put(b);
          addedBooks++;
        }
      }
      for (const n of notes) {
        if ((await req(ns.getKey(n.id))) === undefined && (await req(bs.getKey(n.bookId))) !== undefined) {
          ns.put(n);
          addedNotes++;
        }
      }
      await done(tx);
      return { addedBooks, addedNotes };
    },
  };
}
