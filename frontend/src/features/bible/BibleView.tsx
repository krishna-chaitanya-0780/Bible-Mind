import { useEffect, useState, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Bookmark,
  Image as ImageIcon,
  Copy,
  Layers,
  Loader2,
  X,
  ArrowUpRight,
  BookOpen,
  FileText,
  Check,
  Highlighter
} from 'lucide-react';
import { playPageTurnSfx } from '../../lib/audioEffects';
import {
  api,
  BibleVerse,
  GalleryPreset,
  HighlightColor,
  LinkedVerseRef,
  OccurrenceItem,
  VerseStudyResult,
  VerseWordBreakdown
} from '../../lib/api';
import { VerseStudyPopup, PopupTab } from './VerseStudyPopup';
import { useApp } from '../../contexts/AppContext';
import { AppLanguage, EDITOR_FONTS, LANGUAGE_OPTIONS, resolveCssFont } from '../../lib/fonts';

const HIGHLIGHT_OPTIONS: Array<{ id: HighlightColor; label: string; dot: string }> = [
  { id: 'amber', label: 'Amber', dot: '#C88A1E' },
  { id: 'sage', label: 'Sage', dot: '#3A7A5D' },
  { id: 'sky', label: 'Sky', dot: '#3870A6' },
  { id: 'rose', label: 'Rose', dot: '#B9554F' },
  { id: 'lavender', label: 'Lavender', dot: '#7254A8' }
];

export default function BibleView() {
  const {
    books,
    booksLoading,
    booksError,
    bookId,
    chapter,
    highlightVerse,
    setBookId,
    setChapter,
    clearHighlight,
    jumpToVerse,
    language,
    setLanguage,
    readerFont,
    setReaderFont,
    readerSize,
    setReaderSize,
    selectedVerses,
    toggleSelectVerse,
    clearSelectedVerses,
    isVerseSelected,
    highlights,
    applyHighlight,
    removeHighlight,
    summariesByVerse,
    openGalleryEditor,
    openNoteDraft,
    setTab,
    notify
  } = useApp();

  const [verses, setVerses] = useState<BibleVerse[]>([]);
  const [teluguMap, setTeluguMap] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showParallel, setShowParallel] = useState(false);
  const [studyEveryVerse, setStudyEveryVerse] = useState(false);
  const [activeVerse, setActiveVerse] = useState<number>(1);
  const [expandedVerses, setExpandedVerses] = useState<Set<number>>(new Set([1]));
  const [openSummaryBar, setOpenSummaryBar] = useState<Set<number>>(new Set());
  const [hlPopoverVerse, setHlPopoverVerse] = useState<number | null>(null);
  const [bookPickerOpen, setBookPickerOpen] = useState(false);
  const [bookFilterTestament, setBookFilterTestament] = useState<'all' | 'old' | 'new'>('all');
  const [fontMenuOpen, setFontMenuOpen] = useState(false);

  const [studyCache, setStudyCache] = useState<Record<string, VerseStudyResult>>({});
  const [studyLoading, setStudyLoading] = useState<Record<string, boolean>>({});
  const [studyError, setStudyError] = useState<Record<string, string>>({});

  const [selectedWord, setSelectedWord] = useState<VerseWordBreakdown | null>(null);
  const [mobileWordSheetOpen, setMobileWordSheetOpen] = useState(false);
  const [occurrencesData, setOccurrencesData] = useState<{
    word: string;
    totalCount: number;
    verseCount: number;
    items: OccurrenceItem[];
    loading: boolean;
  } | null>(null);
  const [visualizingVerse, setVisualizingVerse] = useState<number | null>(null);
  const [bookmarkedRefs, setBookmarkedRefs] = useState<Set<string>>(new Set());
  const [popupOpen, setPopupOpen] = useState(false);
  const [popupTab, setPopupTab] = useState<PopupTab>('meanings');
  const [galleryPresets, setGalleryPresets] = useState<GalleryPreset[]>([]);

  const verseRefs = useRef<Record<number, HTMLElement | null>>({});
  const holdTimerRef = useRef<number | null>(null);

  useEffect(() => {
    api.getGalleryPresets().then(setGalleryPresets).catch(() => {});
  }, []);

  const currentBook = useMemo(
    () => books.find(b => b.bookId === bookId) || books[0] || null,
    [books, bookId]
  );

  // Load chapter verses
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setSelectedWord(null);
    setOccurrencesData(null);
    setHlPopoverVerse(null);

    Promise.all([
      api.getChapter(bookId, chapter),
      api.getTeluguChapter(bookId, chapter).catch(() => null)
    ])
      .then(([chData, teData]) => {
        if (cancelled) return;
        const map: Record<number, string> = {};
        if (teData?.verses) {
          for (const tv of teData.verses) {
            map[tv.verse] = tv.teluguText;
          }
        }
        setTeluguMap(map);
        setVerses(chData.verses || []);
        const target = highlightVerse && chData.verses.some(v => v.verse === highlightVerse) ? highlightVerse : 1;
        setActiveVerse(target);
        setExpandedVerses(new Set([target]));
      })
      .catch(err => {
        if (!cancelled) setError(err.message || 'Could not load this chapter.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [bookId, chapter]);

  useEffect(() => {
    if (!highlightVerse || loading) return;
    setActiveVerse(highlightVerse);
    setExpandedVerses(prev => new Set(prev).add(highlightVerse));
    verseRefs.current[highlightVerse]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const t = window.setTimeout(clearHighlight, 2400);
    return () => window.clearTimeout(t);
  }, [highlightVerse, loading, clearHighlight]);

  const fetchStudyForVerse = async (verseNum: number, force = false) => {
    const key = `${bookId}-${chapter}-${verseNum}-${language}`;
    if (!force && (studyCache[key] || studyLoading[key])) return;
    setStudyLoading(prev => ({ ...prev, [key]: true }));
    setStudyError(prev => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    try {
      const data = await api.getVerseStudy(bookId, chapter, verseNum, language);
      setStudyCache(prev => ({ ...prev, [key]: data }));
    } catch (err: any) {
      setStudyError(prev => ({ ...prev, [key]: err.message || 'Could not load word meanings.' }));
    } finally {
      setStudyLoading(prev => ({ ...prev, [key]: false }));
    }
  };

  useEffect(() => {
    if (verses.length === 0) return;
    fetchStudyForVerse(activeVerse);
  }, [bookId, chapter, activeVerse, language, verses.length]);

  useEffect(() => {
    if (!studyEveryVerse || verses.length === 0) return;
    let cancelled = false;
    (async () => {
      for (const v of verses) {
        if (cancelled) break;
        const key = `${bookId}-${chapter}-${v.verse}-${language}`;
        if (!studyCache[key]) await fetchStudyForVerse(v.verse);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [studyEveryVerse, bookId, chapter, language, verses.length]);

  const getPrimaryText = (v: BibleVerse): string => {
    if (language === 'te') return teluguMap[v.verse] || v.kjvText || v.webText;
    if (language === 'he') return v.hebrewText || v.kjvText;
    if (language === 'el') return v.greekText || v.kjvText;
    return v.kjvText || v.webText;
  };

  const getSecondaryText = (v: BibleVerse): string | null => {
    if (!showParallel) return null;
    if (language === 'te') return v.kjvText || v.webText;
    return teluguMap[v.verse] || v.webText || null;
  };

  const toLinkedRef = (v: BibleVerse): LinkedVerseRef => ({
    bookId,
    chapter,
    verse: v.verse,
    reference: `${currentBook?.bookName || v.bookName} ${chapter}:${v.verse}`,
    text: getPrimaryText(v)
  });

  const inspectWord = async (word: VerseWordBreakdown, verseNum: number) => {
    setActiveVerse(verseNum);
    setSelectedWord(word);
    if (window.innerWidth < 1280) setMobileWordSheetOpen(true);
    setOccurrencesData({
      word: word.word,
      totalCount: word.bibleMatchedOccurrences,
      verseCount: word.verseCount,
      items: word.sampleOccurrences || [],
      loading: true
    });
    try {
      const testament = bookId <= 39 ? 'old' : 'new';
      const queryWord = word.matchType === 'defective-spelling' ? word.word : word.lemma || word.word;
      const occ = await api.getWordOccurrences(queryWord, testament, language, 30);
      setOccurrencesData({
        word: word.word,
        totalCount: occ.totalCount,
        verseCount: occ.verseCount,
        items: occ.occurrences,
        loading: false
      });
    } catch {
      setOccurrencesData(prev => (prev ? { ...prev, loading: false } : null));
    }
  };

  const handleBookmark = async (v: BibleVerse) => {
    const ref = `${currentBook?.bookName || v.bookName} ${chapter}:${v.verse}`;
    const text = getPrimaryText(v);
    try {
      await api.createNote({
        kind: 'bookmark',
        bookId,
        chapter,
        verse: v.verse,
        reference: ref,
        language,
        title: '',
        content: text,
        linkedVerses: [toLinkedRef(v)],
        selectedWords: [],
        originalWords: [],
        crossRefs: [],
        fontFamily: readerFont,
        accentColor: '#C25E55',
        tags: ['bookmark']
      });
      setBookmarkedRefs(prev => new Set(prev).add(ref));
      notify(`Bookmarked ${ref}`);
    } catch (err: any) {
      notify(err.message || 'Could not bookmark verse', 'error');
    }
  };

  const openSummaryComposerForVerse = (v: BibleVerse) => {
    const linked = selectedVerses.length > 0 ? selectedVerses : [toLinkedRef(v)];
    const ref = linked.length === 1 ? linked[0].reference : `${linked[0].reference} (+${linked.length - 1})`;
    const studyKey = `${bookId}-${chapter}-${v.verse}-${language}`;
    const study = studyCache[studyKey];
    const selection = window.getSelection()?.toString().trim() || '';
    const selectedWords = selection ? selection.split(/\s+/).filter(w => w.length > 1).slice(0, 6) : [];

    openNoteDraft({
      kind: 'summary',
      bookId: linked[0].bookId,
      chapter: linked[0].chapter,
      verse: linked[0].verse,
      reference: ref,
      linkedVerses: linked,
      selectedWords,
      originalWords: (study?.words || []).slice(0, 4).map(w => ({
        word: w.word,
        strongsNumber: w.strongsNumber,
        transliteration: w.transliteration,
        meaning: w.englishMeaning,
        translatedMeaning: w.selectedMeaning,
        occurrences: w.strongsTotalOccurrences
      })),
      crossRefs: (study?.crossReferences || []).map((cr, idx) => ({
        bookId: cr.bookId,
        chapter: cr.chapter,
        verse: cr.verse,
        reference: cr.reference,
        preview: idx < 20 ? cr.previewText.slice(0, 140) : '',
        hidden: true
      })),
      highlightColor: highlights[`${linked[0].bookId}-${linked[0].chapter}-${linked[0].verse}`],
      content: ''
    });
  };

  const openSummaryComposerForSelection = () => {
    if (selectedVerses.length === 0) return;
    const first = selectedVerses[0];
    openNoteDraft({
      kind: 'summary',
      bookId: first.bookId,
      chapter: first.chapter,
      verse: first.verse,
      reference: selectedVerses.length === 1 ? first.reference : `${first.reference} (+${selectedVerses.length - 1})`,
      linkedVerses: selectedVerses,
      selectedWords: [],
      originalWords: [],
      crossRefs: [],
      content: ''
    });
  };

  const handleAddWordToNote = (w: VerseWordBreakdown, verseNum: number) => {
    const vObj = verses.find(x => x.verse === verseNum);
    const ref = `${currentBook?.bookName || ''} ${chapter}:${verseNum}`;
    openNoteDraft({
      kind: 'word',
      bookId,
      chapter,
      verse: verseNum,
      reference: ref,
      linkedVerses: vObj ? [toLinkedRef(vObj)] : [],
      selectedWords: [w.selectedMeaning || w.englishMeaning || w.word],
      originalWords: [
        {
          word: w.word,
          strongsNumber: w.strongsNumber,
          transliteration: w.transliteration,
          meaning: w.englishMeaning,
          translatedMeaning: w.selectedMeaning,
          occurrences: w.strongsTotalOccurrences
        }
      ],
      content: `${w.word}${w.strongsNumber ? ` (${w.strongsNumber})` : ''}\n${
        w.transliteration ? `Pronunciation: ${w.transliteration}\n` : ''
      }Original meaning: ${w.englishMeaning || '—'}\n${
        w.teluguMeaning ? `Telugu: ${w.teluguMeaning}\n` : ''
      }Total occurrences: ${w.strongsTotalOccurrences} (${w.verseCount} verses matched)`
    });
  };

  const handleVisualizeVerse = async (v: BibleVerse) => {
    setActiveVerse(v.verse);
    setPopupTab('image');
    setPopupOpen(true);
    setVisualizingVerse(null);
  };

  const openVersePopup = (verseNum: number, tab: PopupTab = 'meanings') => {
    setActiveVerse(verseNum);
    setPopupTab(tab);
    setPopupOpen(true);
    void fetchStudyForVerse(verseNum);
  };

  const handleCopyVerse = (v: BibleVerse) => {
    const ref = `${currentBook?.bookName || v.bookName} ${chapter}:${v.verse}`;
    navigator.clipboard?.writeText(`${getPrimaryText(v)}\n— ${ref}`).then(
      () => notify(`Copied ${ref}`),
      () => notify('Copy blocked by browser', 'error')
    );
  };

  // Press-and-hold (420ms) selects a verse into multi-select basket
  const startHold = (v: BibleVerse) => {
    if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
    holdTimerRef.current = window.setTimeout(() => {
      toggleSelectVerse(toLinkedRef(v));
      notify(`Selected ${currentBook?.bookName || ''} ${chapter}:${v.verse}`);
    }, 420);
  };

  const cancelHold = () => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const goPrevChapter = () => {
    playPageTurnSfx();
    if (chapter > 1) return setChapter(chapter - 1);
    if (bookId > 1) {
      const prevBook = books.find(b => b.bookId === bookId - 1);
      if (prevBook) {
        setBookId(prevBook.bookId);
        setChapter(prevBook.chapterCount);
      }
    }
  };

  const goNextChapter = () => {
    playPageTurnSfx();
    if (currentBook && chapter < currentBook.chapterCount) return setChapter(chapter + 1);
    if (bookId < 66) {
      setBookId(bookId + 1);
      setChapter(1);
    }
  };

  const activeVerseObj = verses.find(v => v.verse === activeVerse) || null;
  const activeStudy = studyCache[`${bookId}-${chapter}-${activeVerse}-${language}`];
  const filteredBooks = books.filter(b =>
    bookFilterTestament === 'all' ? true : b.testament === bookFilterTestament
  );

  if (booksError) {
    return (
      <div className="max-w-xl mx-auto py-20 px-6 text-center">
        <BookOpen size={28} className="mx-auto text-muted mb-3" />
        <h2 className="font-display text-2xl text-ink mb-2">Bible API unavailable</h2>
        <p className="text-sm text-muted">{booksError}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_350px] h-full overflow-hidden">
      {/* Main Reading Column — toolbar pinned right below top search bar; ONLY verses scroll */}
      <section className="min-w-0 min-h-0 h-full flex flex-col overflow-hidden">
        {/* Pinned Selector Toolbar */}
        <div className="shrink-0 bg-paper/95 backdrop-blur-sm px-4 sm:px-8 lg:px-12 pt-4 pb-3.5 border-b border-rule/60 z-20">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {/* Book selector */}
            <div className="relative">
              <button
                onClick={() => setBookPickerOpen(o => !o)}
                className="btn-press h-10 px-4 rounded-full bg-pure border border-rule/70 text-sm font-medium text-ink inline-flex items-center gap-2 hover:border-muted/50"
              >
                <span>{currentBook ? currentBook.bookName : booksLoading ? 'Loading…' : 'Book'}</span>
                <ChevronDown size={15} className="text-muted" />
              </button>

              <AnimatePresence>
                {bookPickerOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: 0.16 }}
                    className="absolute left-0 mt-2 w-[310px] sm:w-[380px] bg-pure border border-rule rounded-2xl shadow-book z-40 overflow-hidden"
                  >
                    <div className="flex items-center justify-between px-3 py-2.5 border-b border-rule/60">
                      <div className="flex gap-1">
                        {(['all', 'old', 'new'] as const).map(tf => (
                          <button
                            key={tf}
                            onClick={() => setBookFilterTestament(tf)}
                            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                              bookFilterTestament === tf
                                ? 'bg-primary text-primary-fg'
                                : 'text-muted hover:text-ink hover:bg-subtle'
                            }`}
                          >
                            {tf === 'all' ? 'All 66' : tf === 'old' ? 'Old' : 'New'}
                          </button>
                        ))}
                      </div>
                      <button
                        onClick={() => setBookPickerOpen(false)}
                        aria-label="Close book selector"
                        className="w-7 h-7 rounded-full flex items-center justify-center text-muted hover:text-ink"
                      >
                        <X size={15} />
                      </button>
                    </div>
                    <div className="max-h-[340px] overflow-y-auto p-2 grid grid-cols-2 gap-1">
                      {filteredBooks.map(b => (
                        <button
                          key={b.bookId}
                          onClick={() => {
                            setBookId(b.bookId);
                            setBookPickerOpen(false);
                          }}
                          className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${
                            b.bookId === bookId
                              ? 'bg-accent-soft text-accent font-medium'
                              : 'text-ink hover:bg-sheet'
                          }`}
                        >
                          <div className="truncate">{b.bookName}</div>
                          <div className="text-[11px] text-muted">{b.chapterCount} ch</div>
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <select
              aria-label="Chapter"
              value={chapter}
              onChange={e => setChapter(Number(e.target.value))}
              className="h-10 px-3.5 py-0 leading-[38px] rounded-full bg-pure border border-rule/70 text-sm font-medium text-ink cursor-pointer"
            >
              {Array.from({ length: currentBook?.chapterCount || 1 }, (_, i) => i + 1).map(ch => (
                <option key={ch} value={ch}>
                  Ch. {ch}
                </option>
              ))}
            </select>

            <select
              aria-label="Verse"
              value={activeVerse}
              onChange={e => {
                const num = Number(e.target.value);
                setActiveVerse(num);
                setExpandedVerses(prev => new Set(prev).add(num));
                verseRefs.current[num]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              className="h-10 px-3.5 py-0 leading-[38px] rounded-full bg-pure border border-rule/70 text-sm font-medium text-ink cursor-pointer"
            >
              {verses.map(v => (
                <option key={v.verse} value={v.verse}>
                  v. {v.verse}
                </option>
              ))}
            </select>

            <select
              aria-label="Language"
              value={language}
              onChange={e => setLanguage(e.target.value as AppLanguage)}
              className="h-10 px-3.5 py-0 leading-[38px] rounded-full bg-pure border border-rule/70 text-sm font-medium text-ink cursor-pointer"
            >
              {LANGUAGE_OPTIONS.map(opt => (
                <option key={opt.code} value={opt.code}>
                  {opt.nativeLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowParallel(p => !p)}
              className={`btn-press h-10 px-3.5 rounded-full text-xs font-medium border inline-flex items-center gap-1.5 ${
                showParallel
                  ? 'bg-primary text-primary-fg border-primary'
                  : 'bg-pure text-muted border-rule/70 hover:text-ink'
              }`}
            >
              <Layers size={14} />
              <span className="hidden sm:inline">Parallel</span>
            </button>

            <button
              onClick={() => setStudyEveryVerse(s => !s)}
              className={`btn-press h-10 px-3.5 rounded-full text-xs font-medium border ${
                studyEveryVerse
                  ? 'bg-accent text-white border-accent'
                  : 'bg-pure text-muted border-rule/70 hover:text-ink'
              }`}
            >
              {studyEveryVerse ? 'All meanings on' : 'Study all'}
            </button>

            <div className="relative">
              <button
                onClick={() => setFontMenuOpen(o => !o)}
                aria-label="Reading font settings"
                className="btn-press h-10 px-3 rounded-full bg-pure border border-rule/70 text-xs font-medium text-ink"
              >
                Aa
              </button>
              <AnimatePresence>
                {fontMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 mt-2 w-60 bg-pure border border-rule rounded-2xl shadow-book p-4 z-40 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-muted">Text size</span>
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => setReaderSize(readerSize - 1)} className="w-7 h-7 rounded-full border border-rule text-xs hover:bg-subtle">A−</button>
                        <span className="text-xs font-mono text-muted w-7 text-center">{readerSize}</span>
                        <button onClick={() => setReaderSize(readerSize + 1)} className="w-7 h-7 rounded-full border border-rule text-xs hover:bg-subtle">A+</button>
                      </div>
                    </div>
                    <div className="space-y-1">
                      {EDITOR_FONTS.slice(0, 5).map(f => (
                        <button
                          key={f.id}
                          onClick={() => {
                            setReaderFont(f.id);
                            setFontMenuOpen(false);
                          }}
                          style={{ fontFamily: f.cssFamily }}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg text-sm ${
                            readerFont === f.id ? 'bg-accent-soft text-accent' : 'hover:bg-sheet text-ink'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
        </div>

        {/* Pinned Multi-Verse Selection Bar (stays anchored beneath toolbar) */}
        <AnimatePresence>
          {selectedVerses.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="shrink-0 mx-4 sm:mx-8 lg:mx-12 mt-3 z-20 rounded-2xl bg-pure/95 backdrop-blur-md border border-rule shadow-soft px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-accent">
                  {`${selectedVerses.length} ${selectedVerses.length === 1 ? 'verse' : 'verses'} selected`}
                </p>
                <p className="text-[11px] text-muted truncate">
                  {selectedVerses.map(v => v.reference).join(' · ')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {HIGHLIGHT_OPTIONS.map(opt => (
                  <button
                    key={opt.id}
                    title={`Highlight selected with ${opt.label}`}
                    onClick={() => applyHighlight(selectedVerses, opt.id)}
                    className="btn-press w-6 h-6 rounded-full"
                    style={{ backgroundColor: opt.dot }}
                  />
                ))}
                <button
                  onClick={() => removeHighlight(selectedVerses.map(v => `${v.bookId}-${v.chapter}-${v.verse}`))}
                  className="text-[11px] text-muted hover:text-ink px-1.5"
                >
                  Clear color
                </button>
                <button
                  onClick={openSummaryComposerForSelection}
                  className="btn-press h-9 px-4 rounded-full bg-primary text-primary-fg text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <FileText size={13} />
                  Prepare summary
                </button>
                <button
                  onClick={clearSelectedVerses}
                  aria-label="Clear selected verses"
                  className="btn-press w-8 h-8 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-subtle"
                >
                  <X size={15} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Scrollable Bible Verses Pane — ONLY this region scrolls */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 lg:px-12 py-6">
        {/* Chapter Header */}
        <div className="max-w-[74ch] mx-auto pb-8">
          <div className="flex items-end justify-between gap-4 mb-7">
            <div>
              <h1 className="font-display text-4xl sm:text-5xl font-medium tracking-[-0.02em] text-ink leading-[1.08]">
                {currentBook?.bookName || 'Genesis'}{' '}
                <span className="italic font-normal text-muted">{chapter}</span>
              </h1>
              <p className="mt-2.5 text-sm text-muted flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>
                  <span className="text-accent font-medium">{chapter}</span> / {currentBook?.chapterCount || 50} chapters
                </span>
                {currentBook?.hebrewName && currentBook.testament === 'old' && (
                  <>
                    <span className="text-muted/40">·</span>
                    <span className="hebrew-text text-base text-ink/80">{currentBook.hebrewName}</span>
                    {currentBook.hebrewMeaning && <span>({currentBook.hebrewMeaning})</span>}
                  </>
                )}
                {currentBook?.greekName && currentBook.testament === 'new' && (
                  <>
                    <span className="text-muted/40">·</span>
                    <span className="greek-text text-base text-ink/80">{currentBook.greekName}</span>
                  </>
                )}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={goPrevChapter}
                disabled={bookId === 1 && chapter === 1}
                aria-label="Previous chapter"
                className="btn-press w-10 h-10 rounded-full border border-rule/70 bg-pure flex items-center justify-center text-ink hover:bg-subtle disabled:opacity-35"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                onClick={goNextChapter}
                disabled={bookId === 66 && currentBook ? chapter >= currentBook.chapterCount : false}
                aria-label="Next chapter"
                className="btn-press w-10 h-10 rounded-full border border-rule/70 bg-pure flex items-center justify-center text-ink hover:bg-subtle disabled:opacity-35"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>

          {loading && (
            <div className="py-24 flex items-center justify-center gap-2.5 text-sm text-muted">
              <Loader2 size={18} className="animate-spin" />
              <span>Opening chapter…</span>
            </div>
          )}

          {!loading && error && (
            <div className="py-12 px-6 rounded-2xl bg-pure text-center shadow-soft">
              <p className="text-sm text-danger mb-3">{error}</p>
              <button onClick={() => setChapter(chapter)} className="btn-press px-5 py-2 rounded-full bg-primary text-primary-fg text-sm font-medium">
                Try again
              </button>
            </div>
          )}

          {/* Reading Sheet — ZERO harsh horizontal divider lines between verses! */}
          {!loading && !error && (
            <div className="bg-pure rounded-3xl shadow-soft px-4 sm:px-8 py-6 sm:py-8 space-y-2">
              {verses.map(v => {
                const vKey = `${bookId}-${chapter}-${v.verse}`;
                const hlColor = highlights[vKey];
                const isSelected = isVerseSelected(bookId, chapter, v.verse);
                const isFocused = activeVerse === v.verse;
                const isExpanded = studyEveryVerse || expandedVerses.has(v.verse);
                const isHighlightedFromJump = highlightVerse === v.verse;
                const studyKey = `${bookId}-${chapter}-${v.verse}-${language}`;
                const study = studyCache[studyKey];
                const isLoadingStudy = !!studyLoading[studyKey];
                const studyErr = studyError[studyKey];
                const refLabel = `${currentBook?.bookName || v.bookName} ${chapter}:${v.verse}`;
                const isBookmarked = bookmarkedRefs.has(refLabel);
                const verseSummaries = summariesByVerse[vKey] || [];
                const isSummaryOpen = openSummaryBar.has(v.verse);
                const secondary = getSecondaryText(v);

                return (
                  <article
                    key={v.verse}
                    ref={el => {
                      verseRefs.current[v.verse] = el;
                    }}
                    onPointerDown={() => startHold(v)}
                    onPointerUp={cancelHold}
                    onPointerLeave={cancelHold}
                    onPointerCancel={cancelHold}
                    className={`group relative rounded-2xl px-3 sm:px-4 py-3 transition-colors duration-200 ${
                      hlColor ? `verse-hl-${hlColor}` : ''
                    } ${
                      isHighlightedFromJump
                        ? 'bg-accent-soft'
                        : isSelected
                        ? 'ring-1 ring-accent/45 bg-accent-soft/40'
                        : isFocused && !hlColor
                        ? 'bg-sheet/80'
                        : !hlColor
                        ? 'hover:bg-sheet/50'
                        : ''
                    }`}
                  >
                    <div className="flex items-baseline gap-3">
                      {/* Multi-select circle + verse number */}
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          toggleSelectVerse(toLinkedRef(v));
                        }}
                        title="Select verse (or press & hold) to highlight or build a summary"
                        className={`shrink-0 w-7 h-7 -ml-1 rounded-full flex items-center justify-center font-mono text-xs transition-all ${
                          isSelected
                            ? 'bg-accent text-white'
                            : 'text-muted/80 hover:bg-subtle hover:text-ink'
                        }`}
                      >
                        {isSelected ? <Check size={13} strokeWidth={2.5} /> : v.verse}
                      </button>

                      {/* Verse Text (click opens full Verse Study Popup with slide tabs) */}
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => openVersePopup(v.verse, 'meanings')}
                        onKeyDown={e => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openVersePopup(v.verse, 'meanings');
                          }
                        }}
                        className="flex-1 min-w-0 cursor-pointer"
                      >
                        <p
                          style={{
                            fontFamily: resolveCssFont(language === 'te' ? 'Noto Serif Telugu' : readerFont),
                            fontSize: `${readerSize}px`
                          }}
                          className={`text-ink leading-[1.82] ${
                            language === 'he' ? 'hebrew-text text-right' : language === 'el' ? 'greek-text' : ''
                          }`}
                        >
                          {getPrimaryText(v)}
                        </p>
                        {secondary && (
                          <p
                            style={{ fontSize: `${Math.max(readerSize - 4, 14)}px` }}
                            className="mt-1.5 text-muted leading-relaxed font-scripture"
                          >
                            {secondary}
                          </p>
                        )}
                      </div>

                      {/* Subtle quick pill to jump straight into the Verse Popup */}
                      <div className="shrink-0 flex items-center gap-1 self-start mt-1">
                        {verseSummaries.length > 0 && (
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              openVersePopup(v.verse, 'summaries');
                            }}
                            title="View saved summary"
                            className="btn-press h-7 px-2 rounded-full bg-pine-soft text-pine text-[10px] font-medium inline-flex items-center gap-1"
                          >
                            <FileText size={11} />
                            {verseSummaries.length}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            openVersePopup(v.verse, 'meanings');
                          }}
                          title="Study meanings, cross-refs, summary & image"
                          className={`btn-press h-7 px-2.5 rounded-full text-[11px] font-medium bg-sheet text-muted hover:text-ink hover:bg-subtle transition-opacity ${
                            isFocused ? 'opacity-100' : 'opacity-65 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100'
                          }`}
                        >
                          Study
                        </button>
                      </div>
                    </div>

                    {/* Inline Controls + Summary Bar + Original Meanings */}
                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden"
                        >
                          <div className="ml-9 mt-3.5 pt-2.5 space-y-3">
                            {/* Clean action bar with Summary icon button + Highlight swatches */}
                            <div className="flex flex-wrap items-center gap-1.5 relative">
                              <button
                                onClick={() => {
                                  if (verseSummaries.length > 0) {
                                    setOpenSummaryBar(prev => {
                                      const next = new Set(prev);
                                      if (next.has(v.verse)) next.delete(v.verse);
                                      else next.add(v.verse);
                                      return next;
                                    });
                                  } else {
                                    openSummaryComposerForVerse(v);
                                  }
                                }}
                                className={`btn-press h-8 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5 ${
                                  verseSummaries.length > 0
                                    ? 'bg-pine-soft text-pine'
                                    : 'bg-sheet text-ink hover:bg-subtle'
                                }`}
                              >
                                <FileText size={13} />
                                {verseSummaries.length > 0 ? `Summary (${verseSummaries.length})` : 'Summary'}
                              </button>

                              {/* Highlight color picker button */}
                              <div className="relative">
                                <button
                                  onClick={() => setHlPopoverVerse(prev => (prev === v.verse ? null : v.verse))}
                                  className="btn-press h-8 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5 bg-sheet text-ink hover:bg-subtle"
                                >
                                  <Highlighter size={13} />
                                  Highlight
                                </button>
                                <AnimatePresence>
                                  {hlPopoverVerse === v.verse && (
                                    <motion.div
                                      initial={{ opacity: 0, y: 4, scale: 0.96 }}
                                      animate={{ opacity: 1, y: 0, scale: 1 }}
                                      exit={{ opacity: 0, y: 2, scale: 0.96 }}
                                      transition={{ duration: 0.14 }}
                                      className="absolute left-0 mt-1.5 z-30 flex items-center gap-2 px-3 py-2 rounded-full bg-pure border border-rule/80 shadow-book"
                                    >
                                      {HIGHLIGHT_OPTIONS.map(opt => (
                                        <button
                                          key={opt.id}
                                          title={opt.label}
                                          onClick={() => {
                                            applyHighlight([toLinkedRef(v)], opt.id);
                                            setHlPopoverVerse(null);
                                          }}
                                          className="btn-press w-6 h-6 rounded-full"
                                          style={{ backgroundColor: opt.dot }}
                                        />
                                      ))}
                                      {hlColor && (
                                        <button
                                          onClick={() => {
                                            removeHighlight([vKey]);
                                            setHlPopoverVerse(null);
                                          }}
                                          className="text-[11px] text-muted hover:text-ink pl-1"
                                        >
                                          Clear
                                        </button>
                                      )}
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>

                              <button
                                onClick={() => handleBookmark(v)}
                                className={`btn-press h-8 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5 ${
                                  isBookmarked ? 'bg-accent-soft text-accent' : 'bg-sheet text-ink hover:bg-subtle'
                                }`}
                              >
                                <Bookmark size={13} fill={isBookmarked ? 'currentColor' : 'none'} />
                                {isBookmarked ? 'Saved' : 'Bookmark'}
                              </button>

                              <button
                                onClick={() => handleVisualizeVerse(v)}
                                disabled={visualizingVerse === v.verse}
                                className="btn-press h-8 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5 bg-primary text-primary-fg disabled:opacity-60"
                              >
                                {visualizingVerse === v.verse ? <Loader2 size={13} className="animate-spin" /> : <ImageIcon size={13} />}
                                Turn into image
                              </button>

                              <button
                                onClick={() => handleCopyVerse(v)}
                                aria-label="Copy verse"
                                className="btn-press h-8 w-8 rounded-full inline-flex items-center justify-center bg-sheet text-muted hover:text-ink hover:bg-subtle"
                              >
                                <Copy size={13} />
                              </button>
                            </div>

                            {/* Compact Inline Summary Bar (visible when clicked or when summaries exist) */}
                            <AnimatePresence>
                              {isSummaryOpen && verseSummaries.length > 0 && (
                                <motion.div
                                  initial={{ opacity: 0, y: -4 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, y: -4 }}
                                  transition={{ duration: 0.18 }}
                                  className="rounded-2xl bg-companion p-4 space-y-3"
                                >
                                  {verseSummaries.map(sum => (
                                    <div key={sum.id} className="space-y-1.5">
                                      <div className="flex items-start justify-between gap-2">
                                        <div>
                                          <p className="text-[11px] font-medium text-pine">
                                            {sum.kind.toUpperCase()} · {sum.reference}
                                          </p>
                                          <h4 className="font-scripture text-base font-medium text-ink">{sum.title}</h4>
                                        </div>
                                        <button
                                          onClick={() => setTab('notes')}
                                          className="text-[11px] font-medium text-accent hover:underline shrink-0"
                                        >
                                          Open in Notes
                                        </button>
                                      </div>
                                      {sum.content && (
                                        <p className="text-sm text-ink/85 leading-relaxed line-clamp-4 whitespace-pre-line">
                                          {sum.content}
                                        </p>
                                      )}
                                      {sum.linkedVerses && sum.linkedVerses.length > 1 && (
                                        <div className="flex flex-wrap gap-1 pt-1">
                                          {sum.linkedVerses.map(lv => (
                                            <span key={lv.reference} className="px-2 py-0.5 rounded-full bg-pure text-[10px] font-medium text-muted">
                                              {lv.reference}
                                            </span>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                  <button
                                    onClick={() => openSummaryComposerForVerse(v)}
                                    className="btn-press h-8 px-3 rounded-full bg-primary text-primary-fg text-xs font-medium"
                                  >
                                    Write another summary
                                  </button>
                                </motion.div>
                              )}
                            </AnimatePresence>

                            {/* Original Language Meanings */}
                            {isLoadingStudy && !study && (
                              <div className="flex items-center gap-2 text-xs text-muted py-1">
                                <Loader2 size={13} className="animate-spin" />
                                <span>Loading original {bookId <= 39 ? 'Hebrew' : 'Greek'} meanings…</span>
                              </div>
                            )}

                            {studyErr && <p className="text-xs text-danger">{studyErr}</p>}

                            {study && study.words.length > 0 && (
                              <div className="space-y-1.5">
                                <p className="text-[11px] font-medium text-muted">
                                  {study.originalLanguage} meaning → {LANGUAGE_OPTIONS.find(l => l.code === language)?.label}
                                  {bookId > 39 && !study.originalText && ' (key Greek lexicon matches)'}
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {study.words.map((w, idx) => (
                                    <button
                                      key={`${w.word}-${idx}`}
                                      onClick={() => inspectWord(w, v.verse)}
                                      className={`btn-press text-left px-2.5 py-1.5 rounded-xl transition-colors ${
                                        selectedWord?.word === w.word && activeVerse === v.verse
                                          ? 'bg-pine-soft text-ink'
                                          : 'bg-sheet hover:bg-subtle text-ink'
                                      }`}
                                    >
                                      <div className="flex items-baseline gap-1.5">
                                        <span className={w.language === 'Hebrew' ? 'hebrew-text text-[15px] font-medium' : 'greek-text text-[15px] font-medium'}>
                                          {w.word}
                                        </span>
                                        {w.strongsNumber && <span className="font-mono text-[10px] text-muted">{w.strongsNumber}</span>}
                                      </div>
                                      <div className="text-[11px] text-muted flex items-center gap-1.5 mt-0.5">
                                        <span className="truncate max-w-[140px]">
                                          {w.selectedMeaning || w.englishMeaning || '—'}
                                        </span>
                                        {(w.strongsTotalOccurrences > 0 || w.bibleMatchedOccurrences > 0) && (
                                          <span className="font-mono text-[10px] text-accent shrink-0">
                                            {w.strongsTotalOccurrences || w.bibleMatchedOccurrences}×
                                          </span>
                                        )}
                                      </div>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Cross-References (full list — zero cap!) */}
                            {study && study.crossReferences.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  onClick={() => openVersePopup(v.verse, 'crossrefs')}
                                  className="text-[11px] font-medium text-muted hover:text-ink mr-1"
                                >
                                  Refs ({study.crossReferences.length}):
                                </button>
                                {study.crossReferences.map((cr, idx) => (
                                  <button
                                    key={`${cr.reference}-${idx}`}
                                    onClick={() => jumpToVerse(cr.bookId, cr.chapter, cr.verse)}
                                    title={cr.previewText}
                                    className="btn-press inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sheet text-xs font-medium text-pine hover:bg-pine-soft"
                                  >
                                    <span>{cr.reference}</span>
                                    <ArrowUpRight size={11} />
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </article>
                );
              })}
            </div>
          )}

          {/* Bottom chapter pager */}
          {!loading && !error && (
            <div className="flex items-center justify-between mt-8">
              <button
                onClick={goPrevChapter}
                disabled={bookId === 1 && chapter === 1}
                className="btn-press h-11 px-5 rounded-full bg-pure border border-rule/70 text-sm font-medium text-ink inline-flex items-center gap-2 hover:bg-subtle disabled:opacity-35"
              >
                <ChevronLeft size={16} />
                Previous chapter
              </button>
              <button
                onClick={goNextChapter}
                className="btn-press h-11 px-5 rounded-full bg-primary text-primary-fg text-sm font-medium inline-flex items-center gap-2"
              >
                Next chapter
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
        </div>
      </section>

      {/* Calm Right Companion Pane — independently scrollable */}
      <aside className="hidden xl:block bg-sheet/40 px-7 py-8 h-full min-h-0 overflow-y-auto border-l border-rule/40">
        <div className="space-y-7">
          <div>
            <p className="text-xs font-medium text-accent">
              {currentBook?.bookName} {chapter}:{activeVerse}
            </p>
            {activeVerseObj ? (
              <p className="mt-2 font-scripture text-lg text-ink leading-relaxed">
                “{getPrimaryText(activeVerseObj)}”
              </p>
            ) : (
              <p className="mt-2 text-sm text-muted">Tap any verse to study meanings, write summaries, or highlight.</p>
            )}
          </div>

          {selectedWord ? (
            <div className="pt-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className={selectedWord.language === 'Hebrew' ? 'hebrew-text text-3xl text-ink' : 'greek-text text-3xl text-ink'}>
                    {selectedWord.word}
                  </p>
                  <p className="mt-1 text-xs font-mono text-muted">
                    {selectedWord.strongsNumber || 'Lexicon'}{selectedWord.transliteration ? ` · ${selectedWord.transliteration}` : ''}
                  </p>
                </div>
                <button
                  onClick={() => handleAddWordToNote(selectedWord, activeVerse)}
                  className="btn-press shrink-0 h-8 px-3 rounded-full bg-primary text-primary-fg text-xs font-medium"
                >
                  Save word
                </button>
              </div>

              <div className="space-y-2 text-sm">
                {selectedWord.teluguMeaning && (
                  <div>
                    <span className="text-xs text-muted block">Telugu</span>
                    <span className="telugu-text text-base text-ink">{selectedWord.teluguMeaning}</span>
                  </div>
                )}
                {selectedWord.englishMeaning && (
                  <div>
                    <span className="text-xs text-muted block">Original meaning</span>
                    <span className="text-ink">{selectedWord.englishMeaning}</span>
                  </div>
                )}
                {selectedWord.hindiMeaning && (
                  <div>
                    <span className="text-xs text-muted block">Hindi</span>
                    <span className="text-ink">{selectedWord.hindiMeaning}</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-pure p-3 shadow-soft">
                  <div className="font-mono text-lg font-medium text-accent">
                    {selectedWord.strongsTotalOccurrences || occurrencesData?.totalCount || 0}
                  </div>
                  <div className="text-[11px] text-muted">Total occurrences</div>
                </div>
                <div className="rounded-xl bg-pure p-3 shadow-soft">
                  <div className="font-mono text-lg font-medium text-pine">
                    {occurrencesData?.verseCount ?? selectedWord.verseCount}
                  </div>
                  <div className="text-[11px] text-muted">Verses matched</div>
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-muted mb-2">
                  Where this word appears
                  {selectedWord.firstReference && <span className="font-normal"> · first in {selectedWord.firstReference}</span>}
                </p>
                {occurrencesData?.loading ? (
                  <div className="py-4 flex items-center gap-2 text-xs text-muted">
                    <Loader2 size={13} className="animate-spin" />
                    <span>Searching all 66 books…</span>
                  </div>
                ) : occurrencesData && occurrencesData.items.length > 0 ? (
                  <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                    {occurrencesData.items.map(occ => (
                      <button
                        key={occ.reference}
                        onClick={() => jumpToVerse(occ.bookId, occ.chapter, occ.verse)}
                        className="w-full text-left p-2.5 rounded-xl bg-pure hover:bg-subtle/60 transition-colors shadow-soft"
                      >
                        <div className="flex items-center justify-between text-xs font-medium text-accent">
                          <span>{occ.reference}</span>
                          <ArrowUpRight size={12} />
                        </div>
                        <p className="mt-1 text-xs text-muted line-clamp-2 font-scripture">
                          {occ.teluguText || occ.englishText}
                        </p>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted">No exact word matches found in this manuscript text.</p>
                )}
              </div>
            </div>
          ) : (
            <div className="pt-4">
              <p className="text-xs font-medium text-muted mb-2">Original language study</p>
              <p className="text-sm text-muted leading-relaxed">
                Click any Hebrew or Greek word beneath a verse to see its core meaning, Telugu translation, and real occurrences across Scripture.
              </p>
            </div>
          )}

          {activeStudy && activeStudy.crossReferences.length > 0 && (
            <div className="pt-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted">
                  Cross-references ({activeStudy.crossReferences.length})
                </p>
                <button
                  onClick={() => openVersePopup(activeVerse, 'crossrefs')}
                  className="text-[11px] font-medium text-accent hover:underline"
                >
                  Open box
                </button>
              </div>
              {activeStudy.crossReferences.map((cr, idx) => (
                <button
                  key={`${cr.reference}-${idx}`}
                  onClick={() => jumpToVerse(cr.bookId, cr.chapter, cr.verse)}
                  className="w-full text-left p-3 rounded-xl bg-pure hover:bg-subtle/60 transition-colors shadow-soft"
                >
                  <div className="flex items-center justify-between text-xs font-medium text-pine">
                    <span>{cr.reference}</span>
                    <ArrowUpRight size={12} />
                  </div>
                  <p className="mt-1 text-xs text-muted line-clamp-2 font-scripture">{cr.previewText}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* Unified Verse Study Popup with Slide Tabs (Meanings, ALL Cross-refs, Summaries, Free FLUX Image) */}
      {activeVerseObj && (
        <VerseStudyPopup
          open={popupOpen}
          onClose={() => setPopupOpen(false)}
          initialTab={popupTab}
          bookId={bookId}
          bookName={currentBook?.bookName || activeVerseObj.bookName}
          chapter={chapter}
          verse={activeVerseObj.verse}
          totalVerses={verses.length}
          primaryText={getPrimaryText(activeVerseObj)}
          englishText={activeVerseObj.kjvText || activeVerseObj.webText || ''}
          secondaryText={getSecondaryText(activeVerseObj)}
          language={language}
          readerFont={readerFont}
          highlightColor={highlights[`${bookId}-${chapter}-${activeVerseObj.verse}`]}
          isBookmarked={bookmarkedRefs.has(`${currentBook?.bookName || activeVerseObj.bookName} ${chapter}:${activeVerseObj.verse}`)}
          study={activeStudy}
          studyLoading={!!studyLoading[`${bookId}-${chapter}-${activeVerseObj.verse}-${language}`]}
          studyError={studyError[`${bookId}-${chapter}-${activeVerseObj.verse}-${language}`]}
          summaries={summariesByVerse[`${bookId}-${chapter}-${activeVerseObj.verse}`] || []}
          presets={galleryPresets}
          onPrevVerse={() => {
            if (activeVerseObj.verse > 1) {
              const prev = activeVerseObj.verse - 1;
              setActiveVerse(prev);
              void fetchStudyForVerse(prev);
            }
          }}
          onNextVerse={() => {
            if (activeVerseObj.verse < verses.length) {
              const next = activeVerseObj.verse + 1;
              setActiveVerse(next);
              void fetchStudyForVerse(next);
            }
          }}
          onApplyHighlight={color => applyHighlight([toLinkedRef(activeVerseObj)], color)}
          onClearHighlight={() => removeHighlight([`${bookId}-${chapter}-${activeVerseObj.verse}`])}
          onBookmark={() => void handleBookmark(activeVerseObj)}
          onWriteSummary={() => {
            setPopupOpen(false);
            openSummaryComposerForVerse(activeVerseObj);
          }}
          onCopyVerse={() => handleCopyVerse(activeVerseObj)}
          onSaveWord={w => {
            setPopupOpen(false);
            handleAddWordToNote(w, activeVerseObj.verse);
          }}
          onOpenNotes={() => {
            setPopupOpen(false);
            setTab('notes');
          }}
          onJumpToVerse={(tb, tc, tv) => {
            setPopupOpen(false);
            jumpToVerse(tb, tc, tv);
          }}
          onOpenInGallery={item => openGalleryEditor(item)}
          notify={notify}
        />
      )}

      {/* Mobile / Tablet Word Occurrence Drawer */}
      <AnimatePresence>
        {mobileWordSheetOpen && selectedWord && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileWordSheetOpen(false)}
            className="xl:hidden fixed inset-0 z-50 bg-ink/30 backdrop-blur-[2px] flex items-end justify-center"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 30, opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-lg max-h-[82vh] overflow-y-auto rounded-t-3xl bg-pure p-6 space-y-4 shadow-book"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className={selectedWord.language === 'Hebrew' ? 'hebrew-text text-3xl text-ink' : 'greek-text text-3xl text-ink'}>
                    {selectedWord.word}
                  </p>
                  <p className="text-xs font-mono text-muted mt-1">{selectedWord.strongsNumber}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setMobileWordSheetOpen(false);
                      handleAddWordToNote(selectedWord, activeVerse);
                    }}
                    className="btn-press h-8 px-3 rounded-full bg-primary text-primary-fg text-xs font-medium"
                  >
                    Save word
                  </button>
                  <button onClick={() => setMobileWordSheetOpen(false)} aria-label="Close" className="w-8 h-8 rounded-full flex items-center justify-center text-muted">
                    <X size={16} />
                  </button>
                </div>
              </div>
              {selectedWord.teluguMeaning && <p className="telugu-text text-base text-ink">{selectedWord.teluguMeaning}</p>}
              {selectedWord.englishMeaning && <p className="text-sm text-ink">{selectedWord.englishMeaning}</p>}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-sheet p-3">
                  <div className="font-mono text-lg font-medium text-accent">{selectedWord.strongsTotalOccurrences || occurrencesData?.totalCount || 0}</div>
                  <div className="text-[11px] text-muted">Total occurrences</div>
                </div>
                <div className="rounded-xl bg-sheet p-3">
                  <div className="font-mono text-lg font-medium text-pine">{occurrencesData?.verseCount ?? selectedWord.verseCount}</div>
                  <div className="text-[11px] text-muted">Verses matched</div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
