import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import type { Book, ChapterNote } from '../types';
import { openIndexedDbStorage } from './idb';
import { BackupError, buildBackup, parseBackup } from './backup';
import type { Storage } from './storage';

const T = '2026-01-01T00:00:00.000Z';
const book = (id: string, title = id): Book => ({
  id, title, author: 'A', description: '', coverImageUrl: '', totalChapters: 10, category: 'Startups', tags: ['x'],
  status: 'Reading', startDate: '', finishDate: '', readingGoal: '', createdAt: T, updatedAt: T,
});
const note = (id: string, bookId: string): ChapterNote => ({
  id, bookId, chapterLabel: 'Chapter 1', chapterOrder: 1, readingStatus: 'Read', noteDate: '2026-01-01',
  keyLessons: 'line1\nline2', interestingDecisions: '', technologyAndSystems: '', businessInsight: '',
  opportunities: 'an idea', questions: '', quotesAndReferences: '', personalApplication: '', generalNotes: '',
  createdAt: T, updatedAt: T,
});

let s: Storage;
beforeEach(async () => {
  s = await openIndexedDbStorage(new IDBFactory());
});

describe('IndexedDB storage', () => {
  it('persists books and notes, preserving line breaks', async () => {
    await s.putBook(book('b1'));
    await s.putNote(note('n1', 'b1'));
    const { books, notes } = await s.loadAll();
    expect(books).toHaveLength(1);
    expect(notes[0].keyLessons).toBe('line1\nline2');
  });
  it('survives reopening the database', async () => {
    const factory = new IDBFactory();
    const a = await openIndexedDbStorage(factory);
    await a.putBook(book('b1'));
    const b = await openIndexedDbStorage(factory);
    expect((await b.loadAll()).books.map((x) => x.id)).toEqual(['b1']);
  });
  it('refuses a note whose book does not exist', async () => {
    await expect(s.putNote(note('n1', 'ghost'))).rejects.toThrow(/no longer exists/);
    expect((await s.loadAll()).notes).toHaveLength(0);
  });
  it('deleting a book cascades to its notes only', async () => {
    await s.putBook(book('b1'));
    await s.putBook(book('b2'));
    await s.putNote(note('n1', 'b1'));
    await s.putNote(note('n2', 'b2'));
    await s.deleteBook('b1');
    const { books, notes } = await s.loadAll();
    expect(books.map((b) => b.id)).toEqual(['b2']);
    expect(notes.map((n) => n.id)).toEqual(['n2']);
  });
  it('merge only adds new ids and never overwrites', async () => {
    await s.putBook({ ...book('b1'), title: 'Mine' });
    const r = await s.mergeAll([book('b1', 'Theirs'), book('b2')], [note('n1', 'b1'), note('n2', 'b2')]);
    expect(r).toEqual({ addedBooks: 1, addedNotes: 2 });
    const { books } = await s.loadAll();
    expect(books.find((b) => b.id === 'b1')?.title).toBe('Mine');
  });
  it('replace swaps everything atomically', async () => {
    await s.putBook(book('old'));
    await s.replaceAll([book('new')], [note('n1', 'new')]);
    const { books, notes } = await s.loadAll();
    expect(books.map((b) => b.id)).toEqual(['new']);
    expect(notes).toHaveLength(1);
  });
});

describe('backup export/import', () => {
  it('round-trips exactly', () => {
    const b = [book('b1')];
    const n = [note('n1', 'b1')];
    const parsed = parseBackup(JSON.stringify(buildBackup(b, n)));
    expect(parsed.books).toEqual(b);
    expect(parsed.notes).toEqual(n);
    expect(parsed.skippedNotes).toBe(0);
  });
  it.each([
    ['not json', '{nope'],
    ['wrong app', JSON.stringify({ app: 'other', version: 1, books: [], notes: [] })],
    ['wrong version', JSON.stringify({ app: 'founder-intelligence', version: 99, books: [], notes: [] })],
    ['missing lists', JSON.stringify({ app: 'founder-intelligence', version: 1 })],
    ['book without title', JSON.stringify({ app: 'founder-intelligence', version: 1, books: [{ id: 'x', title: ' ' }], notes: [] })],
    ['duplicate book ids', JSON.stringify({ app: 'founder-intelligence', version: 1, books: [{ id: 'x', title: 'a' }, { id: 'x', title: 'b' }], notes: [] })],
    ['note without label', JSON.stringify({ app: 'founder-intelligence', version: 1, books: [{ id: 'x', title: 'a' }], notes: [{ id: 'n', bookId: 'x', chapterLabel: '' }] })],
  ])('rejects malformed backup: %s', (_name, text) => {
    expect(() => parseBackup(text)).toThrow(BackupError);
  });
  it('skips orphaned notes and normalises bad fields', () => {
    const text = JSON.stringify({
      app: 'founder-intelligence', version: 1,
      books: [{ id: 'b', title: 'T', status: 'weird', totalChapters: -4, startDate: 'nope', tags: ['a', 3] }],
      notes: [{ id: 'n1', bookId: 'b', chapterLabel: 'C' }, { id: 'n2', bookId: 'ghost', chapterLabel: 'C' }],
    });
    const p = parseBackup(text);
    expect(p.skippedNotes).toBe(1);
    expect(p.books[0]).toMatchObject({ status: 'To Read', totalChapters: null, startDate: '', tags: ['a'] });
    expect(p.notes[0].readingStatus).toBe('Not started');
  });
});
