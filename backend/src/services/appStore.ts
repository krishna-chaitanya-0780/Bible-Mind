import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export interface StoredUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  createdAt: string;
  lastLoginAt?: string;
  preferredLanguage: 'en' | 'te' | 'hi' | 'he' | 'el';
  readerFont: string;
  unlockedAllBooks: boolean;
  failedLoginAttempts?: number;
  lockedUntil?: string | null;
  tokenVersion?: number;
}

export type NoteKind = 'summary' | 'point' | 'bookmark' | 'word' | 'crossref';

export type HighlightColor = 'amber' | 'sage' | 'sky' | 'rose' | 'lavender';

export interface LinkedVerseRef {
  bookId: number;
  chapter: number;
  verse: number;
  reference: string;
  text?: string;
}

export interface StoredHighlight {
  key: string; // `${bookId}-${chapter}-${verse}`
  ownerId: string;
  bookId: number;
  chapter: number;
  verse: number;
  reference: string;
  color: HighlightColor;
  updatedAt: string;
}

export interface NoteOriginalWord {
  word: string;
  strongsNumber?: string;
  transliteration?: string;
  meaning?: string;
  translatedMeaning?: string;
  occurrences?: number;
}

export interface NoteCrossRef {
  bookId: number;
  chapter: number;
  verse: number;
  reference: string;
  preview?: string;
  hidden?: boolean;
}

export interface StoredNote {
  id: string;
  userId: string;
  kind: NoteKind;
  bookId: number;
  chapter: number;
  verse: number;
  reference: string;
  language: string;
  title: string;
  content: string;
  linkedVerses?: LinkedVerseRef[];
  selectedWords: string[];
  originalWords: NoteOriginalWord[];
  crossRefs: NoteCrossRef[];
  highlightColor?: HighlightColor;
  fontFamily: string;
  accentColor: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface StoredGalleryItem {
  id: string;
  userId: string;
  bookId?: number;
  chapter?: number;
  verse?: number;
  reference: string;
  verseText: string;
  language: string;
  prompt: string;
  imageUrl: string;
  source: 'ai-generated' | 'library-artwork' | 'upload';
  theme?: string;
  createdAt: string;
}

export interface StoredSharedCard {
  id: string;
  imageUrl: string;
  reference: string;
  verseText: string;
  language: string;
  caption: string;
  fontFamily: string;
  aspectRatio: string;
  createdBy: string;
  createdAt: string;
  views: number;
}

export interface YearPromiseRecord {
  year: number;
  category: string;
  bookId: number;
  chapter: number;
  verse: number;
  reference: string;
  verseText: string;
  englishText: string;
  teluguText?: string;
  language: string;
  imageUrl: string;
  reflection: string;
  createdAt: string;
}

export interface ReflectionRecord {
  id: string;
  intents: string[];
  message: string;
  language: string;
  bookId: number;
  chapter: number;
  verse: number;
  reference: string;
  verseText: string;
  englishText: string;
  teluguText?: string;
  reason: string;
  keyOriginalWord?: NoteOriginalWord;
  imageUrl: string;
  fontSuggestion: string;
  engine: 'ai' | 'semantic-local';
  createdAt: string;
}

export interface StoredUserProfile {
  userId: string;
  yearPromise: YearPromiseRecord | null;
  intents: string[];
  recentNote: string;
  readingHistory: Array<{ bookId: number; chapter: number; verse?: number; visitedAt: string }>;
  reflectionHistory: ReflectionRecord[];
  updatedAt: string;
}

export type PlanMode = 'timer' | 'books';

export interface StoredReadingPlan {
  id: string;
  ownerId: string;
  title: string;
  mode: PlanMode;
  days: number;
  hoursPerDay: number;
  totalHoursTarget: number;
  totalSecondsLogged: number;
  todaySecondsLogged: number;
  lastLoggedDate: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  alarmEnabled: boolean;
  ringtoneId: string;
  startBookId?: number;
  endBookId?: number;
  startBookName?: string;
  endBookName?: string;
  totalChapters?: number;
  completedDays: number[];
  streakDays: number;
  createdAt: string;
  updatedAt: string;
}

const STORE_DIR = path.join(__dirname, '../../data/app_store');
const SHARED_DIR = path.join(__dirname, '../../public/shared_cards');
const UPLOADS_DIR = path.join(__dirname, '../../public/gallery_uploads');

function ensureDirs(): void {
  for (const dir of [STORE_DIR, SHARED_DIR, UPLOADS_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

function filePathFor(collection: string): string {
  ensureDirs();
  return path.join(STORE_DIR, `${collection}.json`);
}

function readJson<T>(collection: string, fallback: T): T {
  const fp = filePathFor(collection);
  if (!fs.existsSync(fp)) return fallback;
  try {
    const raw = fs.readFileSync(fp, 'utf-8');
    return JSON.parse(raw) as T;
  } catch (err) {
    console.error(`[AppStore] Failed to parse ${collection}.json:`, err);
    return fallback;
  }
}

function writeJsonAtomic<T>(collection: string, data: T): void {
  const fp = filePathFor(collection);
  const tmp = `${fp}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmp, fp);
}

export function generateId(prefix: string = ''): string {
  const rand = crypto.randomBytes(6).toString('hex');
  return prefix ? `${prefix}_${rand}` : rand;
}

export function getSharedCardsDir(): string {
  ensureDirs();
  return SHARED_DIR;
}

export function getGalleryUploadsDir(): string {
  ensureDirs();
  return UPLOADS_DIR;
}

class AppStore {
  // ---------------- Users ----------------
  listUsers(): StoredUser[] {
    return readJson<StoredUser[]>('users', []);
  }

  findUserByEmail(email: string): StoredUser | undefined {
    const normalized = email.trim().toLowerCase();
    return this.listUsers().find(u => u.email === normalized);
  }

  findUserById(id: string): StoredUser | undefined {
    return this.listUsers().find(u => u.id === id);
  }

  upsertUser(user: StoredUser): StoredUser {
    const users = this.listUsers();
    const idx = users.findIndex(u => u.id === user.id);
    if (idx >= 0) {
      users[idx] = user;
    } else {
      users.push(user);
    }
    writeJsonAtomic('users', users);
    return user;
  }

  // ---------------- Highlights ----------------
  listHighlights(ownerId: string): StoredHighlight[] {
    const all = readJson<StoredHighlight[]>('highlights', []);
    return all.filter(h => h.ownerId === ownerId);
  }

  upsertHighlights(ownerId: string, items: Array<Omit<StoredHighlight, 'ownerId' | 'updatedAt'>>): StoredHighlight[] {
    const all = readJson<StoredHighlight[]>('highlights', []);
    const now = new Date().toISOString();
    const saved: StoredHighlight[] = [];
    for (const item of items) {
      const idx = all.findIndex(h => h.ownerId === ownerId && h.key === item.key);
      const record: StoredHighlight = { ...item, ownerId, updatedAt: now };
      if (idx >= 0) all[idx] = record;
      else all.push(record);
      saved.push(record);
    }
    writeJsonAtomic('highlights', all);
    return saved;
  }

  removeHighlights(ownerId: string, keys: string[]): number {
    const keySet = new Set(keys);
    const all = readJson<StoredHighlight[]>('highlights', []);
    const next = all.filter(h => !(h.ownerId === ownerId && keySet.has(h.key)));
    const removed = all.length - next.length;
    if (removed > 0) writeJsonAtomic('highlights', next);
    return removed;
  }

  // ---------------- Notes ----------------
  listNotes(ownerId?: string): StoredNote[] {
    const notes = readJson<StoredNote[]>('notes', []);
    const filtered = ownerId ? notes.filter(n => n.userId === ownerId) : notes;
    return filtered.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  getNote(id: string): StoredNote | undefined {
    return readJson<StoredNote[]>('notes', []).find(n => n.id === id);
  }

  createNote(note: StoredNote): StoredNote {
    const notes = readJson<StoredNote[]>('notes', []);
    notes.push(note);
    writeJsonAtomic('notes', notes);
    return note;
  }

  updateNote(id: string, ownerId: string, patch: Partial<StoredNote>): StoredNote | null {
    const notes = readJson<StoredNote[]>('notes', []);
    const idx = notes.findIndex(n => n.id === id && n.userId === ownerId);
    if (idx < 0) return null;
    notes[idx] = {
      ...notes[idx],
      ...patch,
      id: notes[idx].id,
      userId: notes[idx].userId,
      createdAt: notes[idx].createdAt,
      updatedAt: new Date().toISOString()
    };
    writeJsonAtomic('notes', notes);
    return notes[idx];
  }

  deleteNote(id: string, ownerId: string): boolean {
    const notes = readJson<StoredNote[]>('notes', []);
    const next = notes.filter(n => !(n.id === id && n.userId === ownerId));
    if (next.length === notes.length) return false;
    writeJsonAtomic('notes', next);
    return true;
  }

  // ---------------- Gallery ----------------
  listGalleryItems(ownerId?: string): StoredGalleryItem[] {
    const items = readJson<StoredGalleryItem[]>('gallery_items', []);
    const filtered = ownerId
      ? items.filter(i => i.userId === ownerId || i.userId === 'public')
      : items;
    return filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  addGalleryItem(item: StoredGalleryItem): StoredGalleryItem {
    const items = readJson<StoredGalleryItem[]>('gallery_items', []);
    items.push(item);
    writeJsonAtomic('gallery_items', items);
    return item;
  }

  deleteGalleryItem(id: string, ownerId: string): boolean {
    const items = readJson<StoredGalleryItem[]>('gallery_items', []);
    const next = items.filter(i => !(i.id === id && i.userId === ownerId));
    if (next.length === items.length) return false;
    writeJsonAtomic('gallery_items', next);
    return true;
  }

  // ---------------- Shared Cards ----------------
  listSharedCards(): StoredSharedCard[] {
    return readJson<StoredSharedCard[]>('shared_cards', []);
  }

  getSharedCard(id: string, incrementView = false): StoredSharedCard | undefined {
    const cards = this.listSharedCards();
    const idx = cards.findIndex(c => c.id === id);
    if (idx < 0) return undefined;
    if (incrementView) {
      cards[idx].views = (cards[idx].views || 0) + 1;
      writeJsonAtomic('shared_cards', cards);
    }
    return cards[idx];
  }

  createSharedCard(card: StoredSharedCard): StoredSharedCard {
    const cards = this.listSharedCards();
    cards.push(card);
    writeJsonAtomic('shared_cards', cards);
    return card;
  }

  // ---------------- Profiles ----------------
  getProfile(userId: string): StoredUserProfile {
    const profiles = readJson<Record<string, StoredUserProfile>>('profiles', {});
    return (
      profiles[userId] || {
        userId,
        yearPromise: null,
        intents: [],
        recentNote: '',
        readingHistory: [],
        reflectionHistory: [],
        updatedAt: new Date().toISOString()
      }
    );
  }

  saveProfile(profile: StoredUserProfile): StoredUserProfile {
    const profiles = readJson<Record<string, StoredUserProfile>>('profiles', {});
    profile.updatedAt = new Date().toISOString();
    profiles[profile.userId] = profile;
    writeJsonAtomic('profiles', profiles);
    return profile;
  }

  // ---------------- Reading Plans ----------------
  listPlans(ownerId: string): StoredReadingPlan[] {
    const all = readJson<StoredReadingPlan[]>('plans', []);
    return all
      .filter(p => p.ownerId === ownerId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  getPlan(id: string, ownerId: string): StoredReadingPlan | undefined {
    return readJson<StoredReadingPlan[]>('plans', []).find(p => p.id === id && p.ownerId === ownerId);
  }

  upsertPlan(plan: StoredReadingPlan): StoredReadingPlan {
    const all = readJson<StoredReadingPlan[]>('plans', []);
    const idx = all.findIndex(p => p.id === plan.id);
    if (idx >= 0) all[idx] = plan;
    else all.push(plan);
    writeJsonAtomic('plans', all);
    return plan;
  }

  deletePlan(id: string, ownerId: string): boolean {
    const all = readJson<StoredReadingPlan[]>('plans', []);
    const next = all.filter(p => !(p.id === id && p.ownerId === ownerId));
    if (next.length === all.length) return false;
    writeJsonAtomic('plans', next);
    return true;
  }
}

export const appStore = new AppStore();
