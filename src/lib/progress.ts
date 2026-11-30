import type { Book, ChapterNote, ReadingStatus } from '../types';

export function chapterKey(label: string): string {
  return label.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** Pull a sortable number out of labels such as "Chapter 3", "Ch. 12", "7". */
export function deriveChapterOrder(label: string): number | null {
  const m = label.trim().match(/^(?:chapter|chap\.?|ch\.?|part)?\s*(\d+)\b/i);
  return m ? Number(m[1]) : null;
}

const RANK: Record<ReadingStatus, number> = { 'Not started': 0, 'In progress': 1, Read: 2 };

export interface ChapterSummary {
  key: string;
  label: string;
  status: ReadingStatus;
  noteCount: number;
}

/** Collapse notes into distinct chapters. A chapter takes its most advanced note status. */
export function summariseChapters(notes: ChapterNote[]): ChapterSummary[] {
  const map = new Map<string, ChapterSummary>();
  for (const n of notes) {
    const key = chapterKey(n.chapterLabel);
    if (!key) continue;
    const cur = map.get(key);
    if (!cur) {
      map.set(key, { key, label: n.chapterLabel.trim(), status: n.readingStatus, noteCount: 1 });
    } else {
      cur.noteCount += 1;
      if (RANK[n.readingStatus] > RANK[cur.status]) cur.status = n.readingStatus;
    }
  }
  return [...map.values()];
}

export interface Progress {
  /** distinct chapters marked Read */
  chaptersRead: number;
  /** distinct chapters with at least one note */
  chaptersNoted: number;
  total: number | null;
  /** 0-100 integer, only when total is known */
  percent: number | null;
  /** short human text, never invents a percentage */
  label: string;
}

export function computeProgress(book: Pick<Book, 'totalChapters'>, notes: ChapterNote[]): Progress {
  const chapters = summariseChapters(notes);
  const chaptersRead = chapters.filter((c) => c.status === 'Read').length;
  const chaptersNoted = chapters.length;
  const total = book.totalChapters && book.totalChapters > 0 ? book.totalChapters : null;

  if (total === null) {
    return {
      chaptersRead,
      chaptersNoted,
      total,
      percent: null,
      label:
        chaptersNoted === 0
          ? 'No chapters captured yet'
          : `${chaptersNoted} ${chaptersNoted === 1 ? 'chapter' : 'chapters'} captured`,
    };
  }
  const read = Math.min(chaptersRead, total);
  return {
    chaptersRead,
    chaptersNoted,
    total,
    percent: Math.round((read / total) * 100),
    label: `${read} of ${total} chapters read`,
  };
}
