import { createContext, useContext, useState, useEffect, useCallback, ReactNode, useMemo } from 'react';
import {
  api,
  BibleBook,
  GalleryItem,
  HighlightColor,
  LinkedVerseRef,
  NoteKind,
  NoteRecord,
  setStoredToken,
  getStoredToken,
  UserProfile
} from '../lib/api';
import { AppLanguage } from '../lib/fonts';

export type AppTab = 'home' | 'bible' | 'plan' | 'books' | 'gallery' | 'notes' | 'profile';

export interface NoteDraft {
  kind: NoteKind;
  bookId: number;
  chapter: number;
  verse: number;
  reference: string;
  linkedVerses?: LinkedVerseRef[];
  selectedWords?: string[];
  originalWords?: NoteRecord['originalWords'];
  crossRefs?: NoteRecord['crossRefs'];
  highlightColor?: HighlightColor;
  content?: string;
}

interface ToastItem {
  id: number;
  text: string;
  tone: 'default' | 'error';
}

interface AppContextValue {
  tab: AppTab;
  setTab: (tab: AppTab) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  readerFont: string;
  setReaderFont: (font: string) => void;
  readerSize: number;
  setReaderSize: (size: number) => void;

  // Auth
  user: UserProfile | null;
  authChecked: boolean;
  setAuthSession: (user: UserProfile, token: string) => void;
  signOut: () => void;

  // Bible state
  books: BibleBook[];
  booksLoading: boolean;
  booksError: string | null;
  bookId: number;
  chapter: number;
  highlightVerse: number | null;
  setBookId: (id: number) => void;
  setChapter: (ch: number) => void;
  clearHighlight: () => void;
  jumpToVerse: (bookId: number, chapter: number, verse?: number) => void;

  // Multi-verse cross-book/chapter selection basket
  selectedVerses: LinkedVerseRef[];
  toggleSelectVerse: (v: LinkedVerseRef) => void;
  clearSelectedVerses: () => void;
  isVerseSelected: (bookId: number, chapter: number, verse: number) => boolean;

  // Persistent highlight colors
  highlights: Record<string, HighlightColor>;
  applyHighlight: (verses: LinkedVerseRef[], color: HighlightColor) => Promise<void>;
  removeHighlight: (keys: string[]) => Promise<void>;

  // Notes / Summaries indexed per verse (`${bookId}-${chapter}-${verse}`)
  allNotes: NoteRecord[];
  summariesByVerse: Record<string, NoteRecord[]>;

  // Cross-tab handoffs
  galleryEditorItem: GalleryItem | null;
  openGalleryEditor: (item: GalleryItem) => void;
  clearGalleryEditor: () => void;

  noteDraft: NoteDraft | null;
  openNoteDraft: (draft: NoteDraft) => void;
  clearNoteDraft: () => void;

  notesVersion: number;
  bumpNotesVersion: () => void;

  // Global search trigger
  globalSearchQuery: string;
  setGlobalSearchQuery: (q: string) => void;

  // Toast
  notify: (text: string, tone?: 'default' | 'error') => void;
  toast: ToastItem | null;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [tab, setTab] = useState<AppTab>('home');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('bm_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [language, setLanguageState] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem('bm_lang');
      if (saved === 'en' || saved === 'te' || saved === 'hi' || saved === 'he' || saved === 'el') {
        return saved;
      }
    } catch {}
    return 'te';
  });
  const [readerFont, setReaderFontState] = useState<string>(() => {
    try {
      return localStorage.getItem('bm_reader_font') || 'Newsreader';
    } catch {
      return 'Newsreader';
    }
  });
  const [readerSize, setReaderSizeState] = useState<number>(() => {
    try {
      const n = parseInt(localStorage.getItem('bm_reader_size') || '19', 10);
      return Number.isNaN(n) ? 19 : Math.min(Math.max(n, 15), 28);
    } catch {
      return 19;
    }
  });

  const [user, setUser] = useState<UserProfile | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [books, setBooks] = useState<BibleBook[]>([]);
  const [booksLoading, setBooksLoading] = useState(true);
  const [booksError, setBooksError] = useState<string | null>(null);
  const [bookId, setBookIdState] = useState<number>(() => {
    try {
      const n = parseInt(localStorage.getItem('bm_book_id') || '1', 10);
      return n >= 1 && n <= 66 ? n : 1;
    } catch {
      return 1;
    }
  });
  const [chapter, setChapterState] = useState<number>(() => {
    try {
      const n = parseInt(localStorage.getItem('bm_chapter') || '1', 10);
      return n >= 1 ? n : 1;
    } catch {
      return 1;
    }
  });
  const [highlightVerse, setHighlightVerse] = useState<number | null>(null);

  const [selectedVerses, setSelectedVerses] = useState<LinkedVerseRef[]>([]);
  const [highlights, setHighlights] = useState<Record<string, HighlightColor>>({});
  const [allNotes, setAllNotes] = useState<NoteRecord[]>([]);

  const [galleryEditorItem, setGalleryEditorItem] = useState<GalleryItem | null>(null);
  const [noteDraft, setNoteDraft] = useState<NoteDraft | null>(null);
  const [notesVersion, setNotesVersion] = useState(0);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [toast, setToast] = useState<ToastItem | null>(null);

  // Apply theme to document root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#141311' : '#F3F0EA');
    try {
      localStorage.setItem('bm_theme', theme);
    } catch {}
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
    try {
      localStorage.setItem('bm_lang', lang);
    } catch {}
    if (getStoredToken()) {
      api.updatePreferences({ preferredLanguage: lang }).catch(() => {});
    }
  }, []);

  const setReaderFont = useCallback((font: string) => {
    setReaderFontState(font);
    try {
      localStorage.setItem('bm_reader_font', font);
    } catch {}
    if (getStoredToken()) {
      api.updatePreferences({ readerFont: font }).catch(() => {});
    }
  }, []);

  const setReaderSize = useCallback((size: number) => {
    const clamped = Math.min(Math.max(size, 15), 28);
    setReaderSizeState(clamped);
    try {
      localStorage.setItem('bm_reader_size', String(clamped));
    } catch {}
  }, []);

  const setBookId = useCallback((id: number) => {
    setBookIdState(id);
    setChapterState(1);
    setHighlightVerse(null);
    try {
      localStorage.setItem('bm_book_id', String(id));
      localStorage.setItem('bm_chapter', '1');
    } catch {}
  }, []);

  const setChapter = useCallback((ch: number) => {
    setChapterState(ch);
    setHighlightVerse(null);
    try {
      localStorage.setItem('bm_chapter', String(ch));
    } catch {}
  }, []);

  const jumpToVerse = useCallback((targetBookId: number, targetChapter: number, targetVerse?: number) => {
    setBookIdState(targetBookId);
    setChapterState(targetChapter);
    setHighlightVerse(targetVerse || null);
    setTab('bible');
    try {
      localStorage.setItem('bm_book_id', String(targetBookId));
      localStorage.setItem('bm_chapter', String(targetChapter));
    } catch {}
  }, []);

  const notify = useCallback((text: string, tone: 'default' | 'error' = 'default') => {
    const id = Date.now();
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast(prev => (prev?.id === id ? null : prev));
    }, 3200);
  }, []);

  const setAuthSession = useCallback((u: UserProfile, token: string) => {
    setStoredToken(token);
    setUser(u);
    if (u.preferredLanguage) {
      setLanguageState(u.preferredLanguage);
    }
    setNotesVersion(v => v + 1);
  }, []);

  const signOut = useCallback(() => {
    if (getStoredToken()) {
      api.logout().catch(() => {});
    }
    setStoredToken(null);
    setUser(null);
    setNotesVersion(v => v + 1);
    notify('Signed out and session revoked');
  }, [notify]);

  // Verify existing token on startup
  useEffect(() => {
    if (!getStoredToken()) {
      setAuthChecked(true);
      return;
    }
    api
      .getMe()
      .then(res => setUser(res.user))
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => setAuthChecked(true));
  }, []);

  // Load 66 books once
  useEffect(() => {
    setBooksLoading(true);
    setBooksError(null);
    api
      .getBooks()
      .then(list => setBooks(list))
      .catch(err => setBooksError(err.message || 'Could not load Bible books.'))
      .finally(() => setBooksLoading(false));
  }, []);

  // Load persistent highlights + notes (for inline summaries per verse)
  useEffect(() => {
    api
      .getHighlights()
      .then(list => {
        const map: Record<string, HighlightColor> = {};
        for (const h of list) map[h.key] = h.color;
        setHighlights(map);
      })
      .catch(() => {});
    api
      .getNotes()
      .then(setAllNotes)
      .catch(() => {});
  }, [notesVersion, user?.id]);

  // Index summaries/notes across primary verse AND every linkedVerse!
  const summariesByVerse = useMemo(() => {
    const map: Record<string, NoteRecord[]> = {};
    const push = (k: string, note: NoteRecord) => {
      if (!map[k]) map[k] = [];
      if (!map[k].some(x => x.id === note.id)) {
        map[k].push(note);
      }
    };
    for (const note of allNotes) {
      push(`${note.bookId}-${note.chapter}-${note.verse}`, note);
      if (note.linkedVerses) {
        for (const lv of note.linkedVerses) {
          push(`${lv.bookId}-${lv.chapter}-${lv.verse}`, note);
        }
      }
    }
    return map;
  }, [allNotes]);

  const toggleSelectVerse = useCallback((v: LinkedVerseRef) => {
    const key = `${v.bookId}-${v.chapter}-${v.verse}`;
    setSelectedVerses(prev => {
      const exists = prev.some(x => `${x.bookId}-${x.chapter}-${x.verse}` === key);
      if (exists) return prev.filter(x => `${x.bookId}-${x.chapter}-${x.verse}` !== key);
      return [...prev, v];
    });
  }, []);

  const isVerseSelected = useCallback(
    (b: number, c: number, v: number) =>
      selectedVerses.some(x => x.bookId === b && x.chapter === c && x.verse === v),
    [selectedVerses]
  );

  const applyHighlight = useCallback(
    async (verses: LinkedVerseRef[], color: HighlightColor) => {
      if (verses.length === 0) return;
      try {
        const saved = await api.setHighlights(verses, color);
        setHighlights(prev => {
          const next = { ...prev };
          for (const h of saved) next[h.key] = h.color;
          return next;
        });
        notify(`Highlighted ${verses.length} verse${verses.length > 1 ? 's' : ''}`);
      } catch (err: any) {
        notify(err.message || 'Could not save highlight', 'error');
      }
    },
    [notify]
  );

  const removeHighlight = useCallback(
    async (keys: string[]) => {
      if (keys.length === 0) return;
      try {
        await api.clearHighlights(keys);
        setHighlights(prev => {
          const next = { ...prev };
          for (const k of keys) delete next[k];
          return next;
        });
        notify('Highlight cleared');
      } catch (err: any) {
        notify(err.message || 'Could not clear highlight', 'error');
      }
    },
    [notify]
  );

  return (
    <AppContext.Provider
      value={{
        tab,
        setTab,
        theme,
        toggleTheme,
        language,
        setLanguage,
        readerFont,
        setReaderFont,
        readerSize,
        setReaderSize,
        user,
        authChecked,
        setAuthSession,
        signOut,
        books,
        booksLoading,
        booksError,
        bookId,
        chapter,
        highlightVerse,
        setBookId,
        setChapter,
        clearHighlight: () => setHighlightVerse(null),
        jumpToVerse,
        selectedVerses,
        toggleSelectVerse,
        clearSelectedVerses: () => setSelectedVerses([]),
        isVerseSelected,
        highlights,
        applyHighlight,
        removeHighlight,
        allNotes,
        summariesByVerse,
        galleryEditorItem,
        openGalleryEditor: item => {
          setGalleryEditorItem(item);
          setTab('gallery');
        },
        clearGalleryEditor: () => setGalleryEditorItem(null),
        noteDraft,
        openNoteDraft: draft => setNoteDraft(draft),
        clearNoteDraft: () => setNoteDraft(null),
        notesVersion,
        bumpNotesVersion: () => setNotesVersion(v => v + 1),
        globalSearchQuery,
        setGlobalSearchQuery,
        notify,
        toast
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
