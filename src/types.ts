export const BOOK_STATUSES = ['To Read', 'Reading', 'Completed', 'Paused'] as const;
export type BookStatus = (typeof BOOK_STATUSES)[number];

export const READING_STATUSES = ['Not started', 'In progress', 'Read'] as const;
export type ReadingStatus = (typeof READING_STATUSES)[number];

export const CATEGORIES = [
  'Technology',
  'Startups',
  'Strategy',
  'Biography',
  'Engineering',
  'Other',
] as const;

export interface Book {
  id: string;
  title: string;
  author: string;
  description: string;
  coverImageUrl: string;
  /** null = unknown */
  totalChapters: number | null;
  category: string;
  tags: string[];
  status: BookStatus;
  /** YYYY-MM-DD or '' */
  startDate: string;
  /** YYYY-MM-DD or '' */
  finishDate: string;
  readingGoal: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChapterNote {
  id: string;
  bookId: string;
  chapterLabel: string;
  chapterOrder: number | null;
  readingStatus: ReadingStatus;
  /** YYYY-MM-DD */
  noteDate: string;
  keyLessons: string;
  interestingDecisions: string;
  technologyAndSystems: string;
  businessInsight: string;
  opportunities: string;
  questions: string;
  quotesAndReferences: string;
  personalApplication: string;
  generalNotes: string;
  createdAt: string;
  updatedAt: string;
}

export type NoteTextField =
  | 'keyLessons'
  | 'interestingDecisions'
  | 'technologyAndSystems'
  | 'businessInsight'
  | 'opportunities'
  | 'questions'
  | 'quotesAndReferences'
  | 'personalApplication'
  | 'generalNotes';

export interface NoteSectionDef {
  field: NoteTextField;
  label: string;
  help: string;
}

/** Prompted sections, in editor/display order. generalNotes is rendered separately. */
export const NOTE_SECTIONS: NoteSectionDef[] = [
  {
    field: 'keyLessons',
    label: 'Key lessons',
    help: 'What are the most important things I learned?',
  },
  {
    field: 'interestingDecisions',
    label: 'Interesting decisions',
    help: 'What decision did a founder or company make, and why might it have mattered?',
  },
  {
    field: 'technologyAndSystems',
    label: 'Technology & systems',
    help: 'What technical concept, system, or constraint did I understand better?',
  },
  {
    field: 'businessInsight',
    label: 'Business insight',
    help: 'What does this teach me about markets, customers, distribution, economics, or competition?',
  },
  {
    field: 'opportunities',
    label: 'Potential opportunities',
    help: 'Does this reveal a problem worth solving or an underserved market?',
  },
  {
    field: 'questions',
    label: 'Questions to investigate',
    help: 'What do I still not understand? What should I research?',
  },
  {
    field: 'quotesAndReferences',
    label: 'Quotes & page references',
    help: 'Short excerpts or paraphrases for my own study, plus the page number.',
  },
  {
    field: 'personalApplication',
    label: 'Personal application',
    help: 'How could I apply this to a project, product, or company?',
  },
];

export const GENERAL_NOTES_SECTION: NoteSectionDef = {
  field: 'generalNotes',
  label: 'General notes',
  help: 'Anything else worth keeping.',
};

export const NOTE_TEXT_FIELDS: NoteTextField[] = [
  ...NOTE_SECTIONS.map((s) => s.field),
  'generalNotes',
];

export interface BackupFile {
  app: 'founder-intelligence';
  version: 1;
  exportedAt: string;
  books: Book[];
  notes: ChapterNote[];
}
