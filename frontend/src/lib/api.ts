import { AppLanguage } from './fonts';

// Normalize API origin & base once to avoid accidental `/api/api` paths in production.
const rawEnvUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
export const API_ORIGIN = rawEnvUrl
  ? rawEnvUrl.replace(/\/api$/i, '')
  : 'http://localhost:3001';
export const API_BASE = `${API_ORIGIN}/api`;

export function mediaUrl(relPath?: string | null): string {
  if (!relPath) return '';
  if (/^https?:\/\//i.test(relPath) || relPath.startsWith('data:') || relPath.startsWith('blob:')) {
    return relPath;
  }
  const clean = relPath.startsWith('/') ? relPath : `/${relPath}`;
  return `${API_ORIGIN}${clean}`;
}

export function getDeviceId(): string {
  const key = 'bm_device_id';
  let id = '';
  try {
    id = localStorage.getItem(key) || '';
    if (!id) {
      id = `dev_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
      localStorage.setItem(key, id);
    }
  } catch {
    id = 'dev_fallback';
  }
  return id;
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem('bm_auth_token');
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem('bm_auth_token', token);
    else localStorage.removeItem('bm_auth_token');
  } catch {}
}

async function request<T>(endpoint: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'X-Device-Id': getDeviceId(),
    ...(init.headers as Record<string, string> || {})
  };
  if (init.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const token = getStoredToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...init,
    headers
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok || payload?.success === false) {
    const err = new Error(payload?.error || `Request failed (${res.status})`) as Error & { status?: number; code?: string };
    err.status = res.status;
    err.code = payload?.code;
    throw err;
  }
  return (payload.data !== undefined ? payload.data : payload) as T;
}

// ---------- Types ----------
export type HighlightColor = 'amber' | 'sage' | 'sky' | 'rose' | 'lavender';

export interface StoredHighlight {
  key: string;
  bookId: number;
  chapter: number;
  verse: number;
  reference: string;
  color: HighlightColor;
  updatedAt: string;
}

export interface LinkedVerseRef {
  bookId: number;
  chapter: number;
  verse: number;
  reference: string;
  text?: string;
}

export interface ProofreadChange {
  from: string;
  to: string;
  reason: string;
}

export interface ProofreadResult {
  original: string;
  corrected: string;
  changes: ProofreadChange[];
  titleCorrected?: string;
  titleChanges?: ProofreadChange[];
}

export interface BibleBook {
  bookId: number;
  bookName: string;
  hebrewName: string;
  hebrewTransliteration: string;
  hebrewMeaning: string;
  greekName: string;
  greekTransliteration: string;
  chapterCount: number;
  verseCount: number;
  shortName: string;
  testament: 'old' | 'new';
}

export interface BibleVerse {
  id: number;
  bookId: number;
  bookName: string;
  chapter: number;
  verse: number;
  webText: string;
  kjvText: string;
  hebrewText: string;
  jpsText: string;
  greekText: string;
  brentonText: string;
  teluguText?: string;
}

export interface OccurrenceItem {
  bookId: number;
  bookName: string;
  chapter: number;
  verse: number;
  reference: string;
  originalText: string;
  englishText: string;
  teluguText?: string;
}

export interface VerseWordBreakdown {
  word: string;
  strongsNumber: string;
  lemma: string;
  transliteration: string;
  englishMeaning: string;
  teluguWord: string;
  teluguMeaning: string;
  hindiMeaning: string;
  selectedMeaning: string;
  partOfSpeech: string;
  language: 'Hebrew' | 'Greek' | 'Aramaic';
  strongsTotalOccurrences: number;
  bibleMatchedOccurrences: number;
  verseCount: number;
  firstReference: string;
  matchType: 'exact' | 'prefix-stem' | 'defective-spelling' | 'unmatched';
  sampleOccurrences: OccurrenceItem[];
}

export interface CrossRefPreview {
  bookId: number;
  bookName: string;
  chapter: number;
  verse: number;
  reference: string;
  votes: number;
  previewText: string;
  englishText: string;
  teluguText?: string;
}

export interface VerseStudyResult {
  bookId: number;
  bookName: string;
  chapter: number;
  verse: number;
  reference: string;
  testament: 'old' | 'new';
  originalLanguage: 'Hebrew' | 'Greek';
  originalText: string;
  selectedLanguage: AppLanguage;
  words: VerseWordBreakdown[];
  crossReferences: CrossRefPreview[];
}

export type BookCategory = 'holy' | 'stories' | 'history' | 'novels' | 'missionaries' | 'testimonials';

export interface LibraryBookMeta {
  id: string;
  title: string;
  teluguTitle?: string;
  author: string;
  year: string;
  category: BookCategory;
  categoryLabel: string;
  subtitle: string;
  coverTone: string;
  coverImage?: string;
  sourceNote: string;
  lockedForGuests: boolean;
  isLocked: boolean;
  pageCount: number;
}

export interface LibraryBookPage {
  pageNumber: number;
  heading?: string;
  body?: string;
  teluguBody?: string;
  imageUrl?: string;
  caption?: string;
}

export interface OnlineBookResult {
  identifier: string;
  title: string;
  author: string;
  year: string;
  coverImage?: string;
  sourceUrl: string;
  pdfStreamUrl?: string;
  source?: 'searxng' | 'archive.org';
}

export interface PdfBookInfo {
  identifier: string;
  fileName: string;
  size: number;
  title: string;
  author: string;
  year: string;
  coverImage: string;
  pdfUrl: string;
}

export interface MissionaryBookLink {
  title: string;
  year: string;
  coverImage?: string;
  coverTone: string;
  localBookId?: string;
  archiveId?: string;
  subtitle: string;
}

export interface MissionaryProfile {
  id: string;
  name: string;
  role: string;
  region: string;
  bornDate: string;
  bornPlace: string;
  diedDate: string;
  diedPlace: string;
  portraitUrl: string | null;
  summary: string;
  biography: string;
  keyQuote: string;
  mapCoords: { x: number; y: number };
  books: MissionaryBookLink[];
}

export interface GeneratedMusicTrack {
  id: string;
  title: string;
  prompt: string;
  model: string;
  url: string;
  mimeType: string;
  caption?: string;
  createdAt: string;
}

export interface GalleryPreset {
  id: string;
  label: string;
  cameraAngle: string;
  timeOfDay: string;
  lighting: string;
  lens: string;
  searchQuery: string;
  themes: string[];
}

export interface DiscoveredPhoto {
  id: string;
  title: string;
  imageUrl: string;
  source: 'searxng' | 'wikimedia-commons';
  sourcePageUrl?: string;
}

export type PlanMode = 'timer' | 'books';

export interface ReadingPlan {
  id: string;
  title: string;
  mode: PlanMode;
  days: number;
  hoursPerDay: number;
  totalHoursTarget: number;
  totalSecondsLogged: number;
  todaySecondsLogged: number;
  totalHoursLogged: number;
  dailyTargetMinutes: number;
  chaptersPerDay?: number;
  progressPct: number;
  stage: string;
  startTime: string;
  endTime: string;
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

export interface LibraryBookFull extends LibraryBookMeta {
  chapters?: Array<{ title: string; pageNumber: number }>;
  pages: LibraryBookPage[];
}

export interface GalleryItem {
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
  engine?: string;
  note?: string;
  createdAt: string;
}

export interface SharedCard {
  id: string;
  imageUrl: string;
  reference: string;
  verseText: string;
  language: string;
  caption: string;
  fontFamily: string;
  aspectRatio: string;
  createdAt: string;
  views: number;
  sharePath?: string;
}

export type NoteKind = 'summary' | 'point' | 'bookmark' | 'word' | 'crossref';

export interface NoteRecord {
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
  originalWords: Array<{
    word: string;
    strongsNumber?: string;
    transliteration?: string;
    meaning?: string;
    translatedMeaning?: string;
    occurrences?: number;
  }>;
  crossRefs: Array<{
    bookId: number;
    chapter: number;
    verse: number;
    reference: string;
    preview?: string;
    hidden?: boolean;
  }>;
  highlightColor?: HighlightColor;
  fontFamily: string;
  accentColor: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  preferredLanguage: AppLanguage;
  readerFont: string;
  unlockedAllBooks: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export interface ReflectionRecord {
  id: string;
  intents: string[];
  message: string;
  language: AppLanguage;
  bookId: number;
  chapter: number;
  verse: number;
  reference: string;
  verseText: string;
  englishText: string;
  teluguText?: string;
  reason: string;
  keyOriginalWord?: {
    word: string;
    strongsNumber?: string;
    transliteration?: string;
    meaning?: string;
    translatedMeaning?: string;
    occurrences?: number;
  };
  imageUrl: string;
  fontSuggestion: string;
  engine: 'ai' | 'semantic-local';
  createdAt: string;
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
  language: AppLanguage;
  imageUrl: string;
  reflection: string;
  createdAt: string;
}

export interface AccountState {
  userId: string;
  yearPromise: YearPromiseRecord | null;
  intents: string[];
  recentNote: string;
  reflectionHistory: ReflectionRecord[];
}

// ---------- API Client ----------
export const api = {
  // Bible
  getBooks: () => request<BibleBook[]>('/books'),
  getChapter: (bookId: number, chapter: number) =>
    request<{ book: string; bookId: number; chapter: number; verses: BibleVerse[] }>(`/verses/${bookId}/${chapter}`),
  getTeluguChapter: (bookId: number, chapter: number) =>
    request<{ bookId: number; englishName: string; teluguName: string; chapter: number; verses: Array<{ verse: number; teluguText: string }> }>(`/telugu/${bookId}/${chapter}`),
  searchEnglish: (q: string, limit = 40) =>
    request<Array<BibleVerse & { reference: string }>>(`/search?q=${encodeURIComponent(q)}&limit=${limit}`),
  searchTelugu: (q: string, limit = 40) =>
    request<Array<{ bookId: number; chapter: number; verse: number; teluguText: string; englishName: string; teluguName: string; reference: string }>>(`/telugu/search?q=${encodeURIComponent(q)}&limit=${limit}`),
  getVerseStudy: (bookId: number, chapter: number, verse: number, lang: AppLanguage) =>
    request<VerseStudyResult>(`/study/verse/${bookId}/${chapter}/${verse}?lang=${lang}`),
  getWordOccurrences: (word: string, testament: 'old' | 'new', lang: AppLanguage, limit = 40) =>
    request<{ word: string; testament: 'old' | 'new'; totalCount: number; verseCount: number; occurrences: OccurrenceItem[] }>(
      `/study/occurrences?word=${encodeURIComponent(word)}&testament=${testament}&lang=${lang}&limit=${limit}`
    ),

  // Highlights
  getHighlights: () => request<StoredHighlight[]>('/highlights'),
  setHighlights: (verses: LinkedVerseRef[], color: HighlightColor) =>
    request<StoredHighlight[]>('/highlights', { method: 'PUT', body: JSON.stringify({ verses, color }) }),
  clearHighlights: (keys: string[]) =>
    request<{ removed: number }>('/highlights', { method: 'DELETE', body: JSON.stringify({ keys }) }),

  // Library Books & Online Public-Domain Search
  getMissionaries: () => request<MissionaryProfile[]>('/library/missionaries'),
  getLibraryBooks: (q?: string, category?: string) => {
    const params = new URLSearchParams();
    if (q && q.trim()) params.set('q', q.trim());
    if (category && category !== 'all') params.set('category', category);
    const qs = params.toString();
    return request<LibraryBookMeta[]>(`/library/books${qs ? `?${qs}` : ''}`);
  },
  getLibraryBook: (id: string) => request<LibraryBookFull>(`/library/books/${encodeURIComponent(id)}`),
  discoverOnlineBooks: (q: string) =>
    request<OnlineBookResult[]>(`/library/discover?q=${encodeURIComponent(q)}`),
  getArchivePdfInfo: (identifier: string) =>
    request<PdfBookInfo>(`/library/pdf-info/${encodeURIComponent(identifier)}`),
  importArchiveBook: (identifier: string) =>
    request<LibraryBookFull>(`/library/import-archive/${encodeURIComponent(identifier)}`),

  // Gallery, Presets, Discover & Share
  getGalleryItems: () => request<{ saved: GalleryItem[]; library: GalleryItem[] }>('/gallery/items'),
  getGalleryPresets: () => request<GalleryPreset[]>('/gallery/presets'),
  discoverGalleryPhotos: (q?: string) =>
    request<DiscoveredPhoto[]>(`/gallery/discover${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  saveExternalPhoto: (payload: { imageUrl: string; reference: string; verseText?: string; language?: string; prompt?: string }) =>
    request<GalleryItem>('/gallery/save-external', { method: 'POST', body: JSON.stringify(payload) }),
  visualizeVerse: (payload: {
    bookId: number;
    chapter: number;
    verse: number;
    reference: string;
    verseText: string;
    englishText?: string;
    language: AppLanguage;
    moodPrompt?: string;
    presetId?: string;
    aspectRatio?: string;
  }) => request<GalleryItem>('/gallery/visualize', { method: 'POST', body: JSON.stringify(payload) }),

  // Reading Plans, Tree & Alarm
  getPlans: () => request<ReadingPlan[]>('/plans'),
  createPlan: (payload: {
    title?: string;
    mode: PlanMode;
    days: number;
    hoursPerDay: number;
    startTime: string;
    endTime: string;
    alarmEnabled: boolean;
    ringtoneId: string;
    startBookId?: number;
    endBookId?: number;
  }) => request<ReadingPlan>('/plans', { method: 'POST', body: JSON.stringify(payload) }),
  updatePlanLog: (
    id: string,
    payload: { addSeconds?: number; toggleDay?: number; alarmEnabled?: boolean; startTime?: string; endTime?: string; ringtoneId?: string }
  ) => request<ReadingPlan>(`/plans/${encodeURIComponent(id)}/log`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deletePlan: (id: string) => request<unknown>(`/plans/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getMusicStatus: () =>
    request<{ model: string; liveKeyConfigured: boolean; generatedCount?: number; message: string }>('/plans/music-status'),
  getGeneratedMusic: () => request<GeneratedMusicTrack[]>('/plans/music'),
  generateLyriaMusic: (payload: { title: string; prompt: string; style: 'instrumental' | 'song' }) =>
    request<GeneratedMusicTrack>('/plans/music/generate', { method: 'POST', body: JSON.stringify(payload) }),
  uploadGalleryPhoto: (payload: { imageDataUrl: string; reference?: string; verseText?: string; language?: string }) =>
    request<GalleryItem>('/gallery/upload', { method: 'POST', body: JSON.stringify(payload) }),
  deleteGalleryItem: (id: string) =>
    request<unknown>(`/gallery/items/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  createShareCard: (payload: {
    imageDataUrl: string;
    reference: string;
    verseText: string;
    language: string;
    caption: string;
    fontFamily: string;
    aspectRatio: string;
  }) => request<SharedCard>('/gallery/share', { method: 'POST', body: JSON.stringify(payload) }),
  getShareCard: (id: string) => request<SharedCard>(`/gallery/share/${encodeURIComponent(id)}`),

  // Notes & Summaries
  getNotes: (kind?: NoteKind, q?: string) => {
    const params = new URLSearchParams();
    if (kind) params.set('kind', kind);
    if (q) params.set('q', q);
    const qs = params.toString();
    return request<NoteRecord[]>(`/notes${qs ? `?${qs}` : ''}`);
  },
  autoTitleNote: (payload: {
    kind: NoteKind;
    reference: string;
    language: AppLanguage;
    selectedWords?: string[];
    originalWords?: NoteRecord['originalWords'];
    content?: string;
  }) => request<{ title: string }>('/notes/auto-title', { method: 'POST', body: JSON.stringify(payload) }),
  proofreadNote: (payload: { text: string; title?: string }) =>
    request<ProofreadResult>('/notes/proofread', { method: 'POST', body: JSON.stringify(payload) }),
  createNote: (payload: Omit<NoteRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) =>
    request<NoteRecord>('/notes', { method: 'POST', body: JSON.stringify(payload) }),
  updateNote: (id: string, patch: Partial<NoteRecord>) =>
    request<NoteRecord>(`/notes/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(patch) }),
  deleteNote: (id: string) =>
    request<unknown>(`/notes/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Auth & Profile
  register: (payload: { name: string; email: string; password: string; preferredLanguage: AppLanguage }) =>
    request<{ user: UserProfile; token: string }>('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload: { email: string; password: string }) =>
    request<{ user: UserProfile; token: string }>('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  logout: () => request<unknown>('/auth/logout', { method: 'POST' }),
  getMe: () => request<{ user: UserProfile }>('/auth/me'),
  updatePreferences: (payload: Partial<Pick<UserProfile, 'name' | 'preferredLanguage' | 'readerFont'>>) =>
    request<{ user: UserProfile }>('/auth/preferences', { method: 'PATCH', body: JSON.stringify(payload) }),
  getProfileState: () => request<AccountState>('/profile'),
  reflectOnIntent: (payload: { intents: string[]; message: string; language: AppLanguage }) =>
    request<ReflectionRecord>('/profile/reflect', { method: 'POST', body: JSON.stringify(payload) }),
  saveYearPromise: (payload: { category: string; year: number; language: AppLanguage }) =>
    request<YearPromiseRecord>('/profile/year-promise', { method: 'POST', body: JSON.stringify(payload) })
};
