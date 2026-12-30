import fs from 'fs';
import path from 'path';

export interface TeluguVerseEntry {
  verse: string;
  text: string;
}

export interface TeluguChapterEntry {
  chapter: string;
  verses: TeluguVerseEntry[];
}

export interface TeluguBookEntry {
  book: { english: string; telugu: string };
  count: string;
  chapters: TeluguChapterEntry[];
}

export const TELUGU_BOOK_FILE_MAP: Record<number, string> = {
  1: 'Genesis', 2: 'Exodus', 3: 'Leviticus', 4: 'Numbers', 5: 'Deuteronomy',
  6: 'Joshua', 7: 'Judges', 8: 'Ruth', 9: '1Samuel', 10: '2Samuel',
  11: '1Kings', 12: '2Kings', 13: '1Chronicles', 14: '2Chronicles', 15: 'Ezra',
  16: 'Nehemiah', 17: 'Esther', 18: 'Job', 19: 'Psalms', 20: 'Proverbs',
  21: 'Ecclesiastes', 22: 'SongofSongs', 23: 'Isaiah', 24: 'Jeremiah', 25: 'Lamentations',
  26: 'Ezekiel', 27: 'Daniel', 28: 'Hosea', 29: 'Joel', 30: 'Amos',
  31: 'Obadiah', 32: 'Jonah', 33: 'Micah', 34: 'Nahum', 35: 'Habakkuk',
  36: 'Zephaniah', 37: 'Haggai', 38: 'Zechariah', 39: 'Malachi',
  40: 'Matthew', 41: 'Mark', 42: 'Luke', 43: 'John', 44: 'Acts',
  45: 'Romans', 46: '1Corinthians', 47: '2Corinthians', 48: 'Galatians', 49: 'Ephesians',
  50: 'Philippians', 51: 'Colossians', 52: '1Thessalonians', 53: '2Thessalonians', 54: '1Timothy',
  55: '2Timothy', 56: 'Titus', 57: 'Philemon', 58: 'Hebrews', 59: 'James',
  60: '1Peter', 61: '2Peter', 62: '1John', 63: '2John', 64: '3John',
  65: 'Jude', 66: 'Revelation'
};

const teluguBookCache = new Map<number, TeluguBookEntry>();

export function getTeluguBook(bookId: number): TeluguBookEntry | null {
  if (teluguBookCache.has(bookId)) {
    return teluguBookCache.get(bookId)!;
  }
  const filename = TELUGU_BOOK_FILE_MAP[bookId];
  if (!filename) return null;
  const filePath = path.join(__dirname, '../../data/telugu', `${filename}.json`);
  if (!fs.existsSync(filePath)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as TeluguBookEntry;
    teluguBookCache.set(bookId, parsed);
    return parsed;
  } catch (err) {
    console.error(`[TeluguStore] Failed loading book ${bookId}:`, err);
    return null;
  }
}

export function getTeluguVerseText(bookId: number, chapter: number, verse: number): string {
  const book = getTeluguBook(bookId);
  if (!book) return '';
  const ch = book.chapters.find(c => parseInt(c.chapter, 10) === chapter);
  if (!ch) return '';
  const v = ch.verses.find(x => parseInt(x.verse, 10) === verse);
  return v?.text || '';
}

export function getTeluguBookName(bookId: number): string {
  return getTeluguBook(bookId)?.book.telugu || '';
}
