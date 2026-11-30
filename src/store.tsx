import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Book, ChapterNote } from './types';
import type { Storage } from './storage/storage';
import { friendlyStorageError, openIndexedDbStorage } from './storage/idb';
import { createMemoryStorage } from './storage/memory';
import { deriveChapterOrder } from './lib/progress';
import { nowISO } from './lib/dates';
import { parseTags, type BookDraft } from './lib/validate';
import type { ParsedBackup } from './storage/backup';

export type Result<T = void> = { ok: true; value: T } | { ok: false; error: string };

interface StoreValue {
  ready: boolean;
  books: Book[];
  notes: ChapterNote[];
  /** 'memory' means nothing will survive a refresh. */
  storageKind: 'indexeddb' | 'memory';
  storageProblem: string | null;
  dismissProblem(): void;
  addBook(draft: BookDraft): Promise<Result<Book>>;
  updateBook(id: string, draft: BookDraft): Promise<Result<Book>>;
  setBookStatus(id: string, status: Book['status']): Promise<Result<Book>>;
  deleteBook(id: string): Promise<Result>;
  saveNote(note: NoteInput): Promise<Result<ChapterNote>>;
  deleteNote(id: string): Promise<Result>;
  importBackup(data: ParsedBackup, mode: 'merge' | 'replace'): Promise<Result<{ books: number; notes: number }>>;
}

export type NoteInput = Omit<ChapterNote, 'id' | 'createdAt' | 'updatedAt' | 'chapterOrder'> & {
  id?: string;
};

const Ctx = createContext<StoreValue | null>(null);

export function useStore(): StoreValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore must be used inside <StoreProvider>');
  return v;
}

function newId(): string {
  return crypto.randomUUID();
}

function draftToBookFields(d: BookDraft) {
  const total = d.totalChapters.trim();
  return {
    title: d.title.trim(),
    author: d.author.trim(),
    description: d.description.trim(),
    coverImageUrl: d.coverImageUrl.trim(),
    totalChapters: total === '' ? null : Number(total),
    category: d.category,
    tags: d.tags,
    status: d.status,
    startDate: d.startDate,
    finishDate: d.finishDate,
    readingGoal: d.readingGoal.trim(),
  };
}

export { parseTags };

export function StoreProvider({ children, storage: injected }: { children: ReactNode; storage?: Storage }) {
  const [ready, setReady] = useState(false);
  const [books, setBooks] = useState<Book[]>([]);
  const [notes, setNotes] = useState<ChapterNote[]>([]);
  const [storageKind, setStorageKind] = useState<'indexeddb' | 'memory'>('indexeddb');
  const [storageProblem, setProblem] = useState<string | null>(null);
  const storageRef = useRef<Storage | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  // Always-current copies so async actions never close over stale state.
  const booksRef = useRef<Book[]>([]);
  const notesRef = useRef<ChapterNote[]>([]);
  booksRef.current = books;
  notesRef.current = notes;

  const reload = useCallback(async () => {
    const s = storageRef.current;
    if (!s) return;
    try {
      const data = await s.loadAll();
      setBooks(data.books);
      setNotes(data.notes);
    } catch (e) {
      setProblem(`Could not read your saved data (${e instanceof Error ? e.message : String(e)}).`);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let s: Storage;
      try {
        s = injected ?? (await openIndexedDbStorage());
      } catch (e) {
        s = createMemoryStorage();
        setProblem(
          `Browser storage is unavailable (${e instanceof Error ? e.message : String(e)}). ` +
            'Anything you add now will be lost when you close or refresh this tab — export a backup before leaving.',
        );
      }
      if (cancelled) return;
      storageRef.current = s;
      setStorageKind(s.kind);
      await reload();
      if (cancelled) return;
      setReady(true);
      // Ask the browser not to evict our data under storage pressure. Best effort.
      navigator.storage?.persist?.().catch(() => undefined);

      if (typeof BroadcastChannel !== 'undefined' && s.kind === 'indexeddb') {
        const ch = new BroadcastChannel('founder-intelligence-sync');
        ch.onmessage = () => void reload();
        channelRef.current = ch;
      }
    })();
    return () => {
      cancelled = true;
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, [injected, reload]);

  const announce = () => channelRef.current?.postMessage('changed');

  /** Run a write; state is only updated after storage confirms, so the UI never shows unsaved data as saved. */
  const guard = useCallback(async <T,>(fn: (s: Storage) => Promise<T>): Promise<Result<T>> => {
    const s = storageRef.current;
    if (!s) return { ok: false, error: 'Storage is not ready yet.' };
    try {
      const value = await fn(s);
      setProblem((p) => (p && p.startsWith('Could not save') ? null : p));
      announce();
      return { ok: true, value };
    } catch (e) {
      const error = e instanceof Error && e.message.includes('no longer exists') ? e.message : friendlyStorageError(e);
      setProblem(error);
      return { ok: false, error };
    }
  }, []);

  const addBook = useCallback<StoreValue['addBook']>(
    (draft) =>
      guard(async (s) => {
        const now = nowISO();
        const book: Book = { id: newId(), ...draftToBookFields(draft), createdAt: now, updatedAt: now };
        await s.putBook(book);
        setBooks((prev) => [...prev, book]);
        return book;
      }),
    [guard],
  );

  const updateBook = useCallback<StoreValue['updateBook']>(
    (id, draft) =>
      guard(async (s) => {
        const existing = booksRef.current.find((b) => b.id === id);
        if (!existing) throw new Error('This book no longer exists.');
        const book: Book = { ...existing, ...draftToBookFields(draft), updatedAt: nowISO() };
        await s.putBook(book);
        setBooks((prev) => prev.map((b) => (b.id === id ? book : b)));
        return book;
      }),
    [guard],
  );

  const setBookStatus = useCallback<StoreValue['setBookStatus']>(
    (id, status) =>
      guard(async (s) => {
        const existing = booksRef.current.find((b) => b.id === id);
        if (!existing) throw new Error('This book no longer exists.');
        const book: Book = { ...existing, status, updatedAt: nowISO() };
        await s.putBook(book);
        setBooks((prev) => prev.map((b) => (b.id === id ? book : b)));
        return book;
      }),
    [guard],
  );

  const deleteBook = useCallback<StoreValue['deleteBook']>(
    (id) =>
      guard(async (s) => {
        await s.deleteBook(id);
        setBooks((prev) => prev.filter((b) => b.id !== id));
        setNotes((prev) => prev.filter((n) => n.bookId !== id));
      }),
    [guard],
  );

  const saveNote = useCallback<StoreValue['saveNote']>(
    (input) =>
      guard(async (s) => {
        const now = nowISO();
        const existing = input.id ? notesRef.current.find((n) => n.id === input.id) : undefined;
        const note: ChapterNote = {
          ...input,
          id: existing?.id ?? input.id ?? newId(),
          chapterLabel: input.chapterLabel.trim(),
          chapterOrder: deriveChapterOrder(input.chapterLabel),
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
        };
        await s.putNote(note);
        setNotes((prev) => (existing ? prev.map((n) => (n.id === note.id ? note : n)) : [...prev, note]));
        // Capturing a note counts as touching the book, so "recently updated" reflects real use.
        const book = booksRef.current.find((b) => b.id === note.bookId);
        if (book) {
          const touched = { ...book, updatedAt: now };
          await s.putBook(touched);
          setBooks((prev) => prev.map((b) => (b.id === book.id ? touched : b)));
        }
        return note;
      }),
    [guard],
  );

  const deleteNote = useCallback<StoreValue['deleteNote']>(
    (id) =>
      guard(async (s) => {
        await s.deleteNote(id);
        setNotes((prev) => prev.filter((n) => n.id !== id));
      }),
    [guard],
  );

  const importBackup = useCallback<StoreValue['importBackup']>(
    (data, mode) =>
      guard(async (s) => {
        if (mode === 'replace') {
          await s.replaceAll(data.books, data.notes);
          setBooks(data.books);
          setNotes(data.notes);
          return { books: data.books.length, notes: data.notes.length };
        }
        const added = await s.mergeAll(data.books, data.notes);
        const fresh = await s.loadAll();
        setBooks(fresh.books);
        setNotes(fresh.notes);
        return { books: added.addedBooks, notes: added.addedNotes };
      }),
    [guard],
  );

  const value = useMemo<StoreValue>(
    () => ({
      ready,
      books,
      notes,
      storageKind,
      storageProblem,
      dismissProblem: () => setProblem(null),
      addBook,
      updateBook,
      setBookStatus,
      deleteBook,
      saveNote,
      deleteNote,
      importBackup,
    }),
    [ready, books, notes, storageKind, storageProblem, addBook, updateBook, setBookStatus, deleteBook, saveNote, deleteNote, importBackup],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
