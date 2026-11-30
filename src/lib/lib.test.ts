import { describe, expect, it } from 'vitest';
import type { ChapterNote } from '../types';
import { computeProgress, deriveChapterOrder } from './progress';
import { matchesQuery } from './search';
import { validateBookDraft, parseTags } from './validate';
import { isValidDateOnly } from './dates';

let n = 0;
const note = (label: string, readingStatus: ChapterNote['readingStatus'], extra: Partial<ChapterNote> = {}): ChapterNote => ({
  id: `n${++n}`, bookId: 'b', chapterLabel: label, chapterOrder: null, readingStatus, noteDate: '2026-01-01',
  keyLessons: '', interestingDecisions: '', technologyAndSystems: '', businessInsight: '', opportunities: '',
  questions: '', quotesAndReferences: '', personalApplication: '', generalNotes: '',
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', ...extra,
});

describe('progress', () => {
  it('counts distinct read chapters once, even with multiple notes', () => {
    const p = computeProgress({ totalChapters: 10 }, [
      note('Chapter 1', 'Read'), note('chapter  1', 'Read'), note('Chapter 2', 'Read'), note('Chapter 3', 'In progress'),
    ]);
    expect(p.chaptersRead).toBe(2);
    expect(p.percent).toBe(20);
    expect(p.label).toBe('2 of 10 chapters read');
  });
  it('a chapter takes its most advanced note status', () => {
    const p = computeProgress({ totalChapters: 4 }, [note('Intro', 'In progress'), note('Intro', 'Read')]);
    expect(p.chaptersRead).toBe(1);
  });
  it('does not invent a percentage when total is unknown', () => {
    const p = computeProgress({ totalChapters: null }, [note('A', 'Read'), note('B', 'Read'), note('B', 'In progress')]);
    expect(p.percent).toBeNull();
    expect(p.label).toBe('2 chapters captured');
  });
  it('recalculates when the total changes, never exceeding 100%', () => {
    const notes = [note('1', 'Read'), note('2', 'Read'), note('3', 'Read')];
    expect(computeProgress({ totalChapters: 6 }, notes).percent).toBe(50);
    expect(computeProgress({ totalChapters: 2 }, notes).percent).toBe(100);
  });
  it('handles a book with no notes', () => {
    expect(computeProgress({ totalChapters: 5 }, []).percent).toBe(0);
    expect(computeProgress({ totalChapters: null }, []).label).toBe('No chapters captured yet');
  });
  it('derives chapter order from labels', () => {
    expect(deriveChapterOrder('Chapter 12')).toBe(12);
    expect(deriveChapterOrder('7')).toBe(7);
    expect(deriveChapterOrder('Introduction')).toBeNull();
  });
});

describe('search', () => {
  it('is case-insensitive, partial and multi-term', () => {
    expect(matchesQuery('The GPU Revolution — Nvidia', 'gpu rev')).toBe(true);
    expect(matchesQuery('The GPU Revolution', 'nvidia')).toBe(false);
    expect(matchesQuery('Café economics', 'cafe')).toBe(true);
    expect(matchesQuery('anything', '   ')).toBe(true);
  });
});

describe('validation', () => {
  const base = { title: 'X', author: '', description: '', coverImageUrl: '', totalChapters: '', category: '', tags: [], status: 'To Read' as const, startDate: '', finishDate: '', readingGoal: '' };
  it('rejects blank titles', () => expect(validateBookDraft({ ...base, title: '   ' }).title).toBeTruthy());
  it('accepts blank/positive-integer chapter counts only', () => {
    expect(validateBookDraft(base).totalChapters).toBeUndefined();
    expect(validateBookDraft({ ...base, totalChapters: '12' }).totalChapters).toBeUndefined();
    for (const bad of ['0', '-3', '2.5', 'abc']) expect(validateBookDraft({ ...base, totalChapters: bad }).totalChapters).toBeTruthy();
  });
  it('flags finish before start', () => {
    expect(validateBookDraft({ ...base, startDate: '2026-05-02', finishDate: '2026-05-01' }).finishDate).toBeTruthy();
  });
  it('parses tags, de-duplicating case-insensitively', () => {
    expect(parseTags('AI, ai,  hardware ,, ')).toEqual(['AI', 'hardware']);
  });
  it('validates real calendar dates', () => {
    expect(isValidDateOnly('2026-02-30')).toBe(false);
    expect(isValidDateOnly('2026-02-28')).toBe(true);
  });
});
