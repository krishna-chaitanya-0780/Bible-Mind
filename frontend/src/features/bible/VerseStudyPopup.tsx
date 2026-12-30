import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  ChevronLeft,
  ChevronRight,
  FileText,
  Highlighter,
  Bookmark,
  Image as ImageIcon,
  Copy,
  Loader2,
  ArrowUpRight,
  ArrowLeft,
  Search,
  Wand2,
  RefreshCw
} from 'lucide-react';
import {
  api,
  GalleryItem,
  GalleryPreset,
  HighlightColor,
  mediaUrl,
  NoteRecord,
  OccurrenceItem,
  VerseStudyResult,
  VerseWordBreakdown
} from '../../lib/api';
import { AppLanguage, LANGUAGE_OPTIONS, resolveCssFont } from '../../lib/fonts';

export type PopupTab = 'meanings' | 'crossrefs' | 'summaries' | 'image';

const HIGHLIGHT_OPTIONS: Array<{ id: HighlightColor; label: string; dot: string }> = [
  { id: 'amber', label: 'Amber', dot: '#C88A1E' },
  { id: 'sage', label: 'Sage', dot: '#3A7A5D' },
  { id: 'sky', label: 'Sky', dot: '#3870A6' },
  { id: 'rose', label: 'Rose', dot: '#B9554F' },
  { id: 'lavender', label: 'Lavender', dot: '#7254A8' }
];

const FALLBACK_PRESETS: Array<Pick<GalleryPreset, 'id' | 'label' | 'timeOfDay'>> = [
  { id: 'golden-shore', label: 'Golden Hour Shore', timeOfDay: 'Sunrise' },
  { id: 'judean-dawn', label: 'Dawn Over Judean Hills', timeOfDay: 'First light' },
  { id: 'candlelit-scroll', label: 'Candlelit Parchment', timeOfDay: 'Evening' },
  { id: 'olive-grove', label: 'Quiet Olive Grove', timeOfDay: 'Dusk' },
  { id: 'desert-stars', label: 'Wilderness Under Stars', timeOfDay: 'Midnight' },
  { id: 'courtyard-rain', label: 'Courtyard After Rain', timeOfDay: 'Morning' }
];

interface VerseStudyPopupProps {
  open: boolean;
  onClose: () => void;
  initialTab: PopupTab;
  bookId: number;
  bookName: string;
  chapter: number;
  verse: number;
  totalVerses: number;
  primaryText: string;
  englishText: string;
  secondaryText: string | null;
  language: AppLanguage;
  readerFont: string;
  highlightColor?: HighlightColor;
  isBookmarked: boolean;
  study?: VerseStudyResult;
  studyLoading: boolean;
  studyError?: string;
  summaries: NoteRecord[];
  presets: GalleryPreset[];
  onPrevVerse: () => void;
  onNextVerse: () => void;
  onApplyHighlight: (color: HighlightColor) => void;
  onClearHighlight: () => void;
  onBookmark: () => void;
  onWriteSummary: () => void;
  onCopyVerse: () => void;
  onSaveWord: (word: VerseWordBreakdown) => void;
  onOpenNotes: () => void;
  onJumpToVerse: (bookId: number, chapter: number, verse: number) => void;
  onOpenInGallery: (item: GalleryItem) => void;
  notify: (msg: string, tone?: 'default' | 'error') => void;
}

export function VerseStudyPopup({
  open,
  onClose,
  initialTab,
  bookId,
  bookName,
  chapter,
  verse,
  totalVerses,
  primaryText,
  englishText,
  secondaryText,
  language,
  readerFont,
  highlightColor,
  isBookmarked,
  study,
  studyLoading,
  studyError,
  summaries,
  presets,
  onPrevVerse,
  onNextVerse,
  onApplyHighlight,
  onClearHighlight,
  onBookmark,
  onWriteSummary,
  onCopyVerse,
  onSaveWord,
  onOpenNotes,
  onJumpToVerse,
  onOpenInGallery,
  notify
}: VerseStudyPopupProps) {
  const [activeTab, setActiveTab] = useState<PopupTab>(initialTab);
  const [hlRowOpen, setHlRowOpen] = useState(false);

  // Word drill-down state inside Meanings tab
  const [drilledWord, setDrilledWord] = useState<VerseWordBreakdown | null>(null);
  const [occItems, setOccItems] = useState<OccurrenceItem[]>([]);
  const [occCounts, setOccCounts] = useState<{ total: number; verses: number }>({ total: 0, verses: 0 });
  const [occLoading, setOccLoading] = useState(false);

  // Cross-references filter (NO cap on displayed items!)
  const [refFilter, setRefFilter] = useState('');

  // Inline Free FLUX image generator state
  const [presetId, setPresetId] = useState('golden-shore');
  const [moodPrompt, setMoodPrompt] = useState('');
  const [genBusy, setGenBusy] = useState(false);
  const [generatedItem, setGeneratedItem] = useState<GalleryItem | null>(null);

  const reference = `${bookName} ${chapter}:${verse}`;

  // Sync tab when popup opens or caller requests a specific tab
  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setHlRowOpen(false);
      setRefFilter('');
    }
  }, [open, initialTab]);

  // Reset per-verse transient panels when stepping prev/next verse
  useEffect(() => {
    setDrilledWord(null);
    setOccItems([]);
    setGeneratedItem(null);
    setRefFilter('');
  }, [bookId, chapter, verse]);

  // Keyboard shortcuts: Escape closes, Left/Right step verses when not focused on input
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const editing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (!editing && e.key === 'ArrowLeft' && verse > 1) {
        onPrevVerse();
      } else if (!editing && e.key === 'ArrowRight' && verse < totalVerses) {
        onNextVerse();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, onPrevVerse, onNextVerse, verse, totalVerses]);

  const openWordOccurrences = async (word: VerseWordBreakdown) => {
    setDrilledWord(word);
    setOccItems(word.sampleOccurrences || []);
    setOccCounts({ total: word.bibleMatchedOccurrences, verses: word.verseCount });
    setOccLoading(true);
    try {
      const testament = bookId <= 39 ? 'old' : 'new';
      const queryWord = word.matchType === 'defective-spelling' ? word.word : word.lemma || word.word;
      const res = await api.getWordOccurrences(queryWord, testament, language, 200);
      setOccItems(res.occurrences || []);
      setOccCounts({ total: res.totalCount, verses: res.verseCount });
    } catch {
      // Keep sampleOccurrences silently on transient network error
    } finally {
      setOccLoading(false);
    }
  };

  const handleGenerateImage = async () => {
    setGenBusy(true);
    try {
      const item = await api.visualizeVerse({
        bookId,
        chapter,
        verse,
        reference,
        verseText: primaryText,
        englishText,
        language,
        moodPrompt: moodPrompt.trim() || undefined,
        presetId,
        aspectRatio: '16:9'
      });
      setGeneratedItem(item);
      notify(
        item.engine === 'pollinations-flux'
          ? 'Generated with free FLUX cloud model'
          : 'Matched clean photo (FLUX busy — tap Regenerate)'
      );
    } catch (err: any) {
      notify(err.message || 'Could not generate verse image', 'error');
    } finally {
      setGenBusy(false);
    }
  };

  const allCrossRefs = study?.crossReferences || [];
  const filteredCrossRefs = useMemo(() => {
    const q = refFilter.trim().toLowerCase();
    if (!q) return allCrossRefs;
    return allCrossRefs.filter(
      cr =>
        cr.reference.toLowerCase().includes(q) ||
        cr.previewText.toLowerCase().includes(q) ||
        cr.englishText.toLowerCase().includes(q)
    );
  }, [allCrossRefs, refFilter]);

  const presetList = presets.length > 0 ? presets : FALLBACK_PRESETS;
  const wordCount = study?.words.length || 0;

  const tabs: Array<{ id: PopupTab; label: string; count?: number }> = [
    { id: 'meanings', label: 'Meanings', count: wordCount },
    { id: 'crossrefs', label: 'Cross-refs', count: allCrossRefs.length },
    { id: 'summaries', label: 'Summaries', count: summaries.length },
    { id: 'image', label: 'Image' }
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-ink/35 backdrop-blur-[3px] flex items-end sm:items-center justify-center sm:p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`Study ${reference}`}
            initial={{ opacity: 0, y: 28, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.985 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={e => e.stopPropagation()}
            className="w-full sm:max-w-2xl h-[88dvh] sm:h-[min(84dvh,720px)] rounded-t-3xl sm:rounded-3xl bg-pure shadow-book border border-rule/70 flex flex-col overflow-hidden"
          >
            {/* Popup Header: reference, prev/next verse, close */}
            <div className="shrink-0 px-5 sm:px-6 pt-4 pb-3 border-b border-rule/50 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-semibold tracking-wide text-accent uppercase truncate">
                    {reference}
                  </span>
                  {highlightColor && (
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: HIGHLIGHT_OPTIONS.find(h => h.id === highlightColor)?.dot }}
                      title={`Highlighted ${highlightColor}`}
                    />
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={onPrevVerse}
                    disabled={verse <= 1}
                    aria-label="Previous verse"
                    className="btn-press w-8 h-8 rounded-full bg-sheet text-ink flex items-center justify-center hover:bg-subtle disabled:opacity-35"
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <button
                    onClick={onNextVerse}
                    disabled={verse >= totalVerses}
                    aria-label="Next verse"
                    className="btn-press w-8 h-8 rounded-full bg-sheet text-ink flex items-center justify-center hover:bg-subtle disabled:opacity-35"
                  >
                    <ChevronRight size={15} />
                  </button>
                  <button
                    onClick={onClose}
                    aria-label="Close verse popup"
                    className="btn-press w-8 h-8 rounded-full bg-sheet text-muted flex items-center justify-center hover:text-ink hover:bg-subtle ml-1"
                  >
                    <X size={15} />
                  </button>
                </div>
              </div>

              {/* Verse Preview */}
              <div className="max-h-[104px] overflow-y-auto pr-1">
                <p
                  style={{
                    fontFamily: resolveCssFont(language === 'te' ? 'Noto Serif Telugu' : readerFont)
                  }}
                  className={`text-base sm:text-[17px] text-ink leading-relaxed ${
                    language === 'he' ? 'hebrew-text text-right' : language === 'el' ? 'greek-text' : ''
                  }`}
                >
                  {primaryText}
                </p>
                {secondaryText && (
                  <p className="mt-1 text-xs text-muted font-scripture leading-relaxed">
                    {secondaryText}
                  </p>
                )}
              </div>

              {/* Action Row */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={onWriteSummary}
                  className="btn-press h-8 px-3 rounded-full text-xs font-medium bg-sheet text-ink hover:bg-subtle inline-flex items-center gap-1.5"
                >
                  <FileText size={13} />
                  Summary
                </button>
                <button
                  onClick={() => setHlRowOpen(o => !o)}
                  className={`btn-press h-8 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5 ${
                    hlRowOpen ? 'bg-accent-soft text-accent' : 'bg-sheet text-ink hover:bg-subtle'
                  }`}
                >
                  <Highlighter size={13} />
                  Highlight
                </button>
                <button
                  onClick={onBookmark}
                  className={`btn-press h-8 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5 ${
                    isBookmarked ? 'bg-accent-soft text-accent' : 'bg-sheet text-ink hover:bg-subtle'
                  }`}
                >
                  <Bookmark size={13} fill={isBookmarked ? 'currentColor' : 'none'} />
                  {isBookmarked ? 'Saved' : 'Bookmark'}
                </button>
                <button
                  onClick={() => setActiveTab('image')}
                  className="btn-press h-8 px-3 rounded-full text-xs font-medium bg-primary text-primary-fg inline-flex items-center gap-1.5"
                >
                  <ImageIcon size={13} />
                  Turn into image
                </button>
                <button
                  onClick={onCopyVerse}
                  aria-label="Copy verse"
                  className="btn-press h-8 w-8 rounded-full bg-sheet text-muted hover:text-ink hover:bg-subtle inline-flex items-center justify-center"
                >
                  <Copy size={13} />
                </button>
              </div>

              {/* Expandable Highlight Swatches */}
              <AnimatePresence initial={false}>
                {hlRowOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.16 }}
                    className="overflow-hidden"
                  >
                    <div className="pt-1 flex items-center gap-2">
                      <span className="text-[11px] text-muted">Color:</span>
                      {HIGHLIGHT_OPTIONS.map(opt => (
                        <button
                          key={opt.id}
                          title={opt.label}
                          onClick={() => {
                            onApplyHighlight(opt.id);
                            setHlRowOpen(false);
                          }}
                          className={`btn-press w-6 h-6 rounded-full ${
                            highlightColor === opt.id ? 'ring-2 ring-offset-2 ring-ink/40' : ''
                          }`}
                          style={{ backgroundColor: opt.dot }}
                        />
                      ))}
                      {highlightColor && (
                        <button
                          onClick={() => {
                            onClearHighlight();
                            setHlRowOpen(false);
                          }}
                          className="text-[11px] text-muted hover:text-ink ml-1"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Smooth Sliding Segmented Tab Bar */}
              <div className="flex items-center gap-1 bg-sheet/80 p-1 rounded-full overflow-x-auto">
                {tabs.map(t => {
                  const selected = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => {
                        setActiveTab(t.id);
                        if (t.id !== 'meanings') setDrilledWord(null);
                      }}
                      className={`relative flex-1 min-w-[78px] h-8 px-3 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                        selected ? 'text-ink' : 'text-muted hover:text-ink'
                      }`}
                    >
                      {selected && (
                        <motion.span
                          layoutId="versePopupTab"
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                          className="absolute inset-0 rounded-full bg-pure shadow-soft"
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center justify-center gap-1">
                        <span>{t.label}</span>
                        {t.count !== undefined && (
                          <span className={`font-mono text-[10px] ${selected ? 'text-accent' : 'text-muted/75'}`}>
                            {t.count}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sliding Tab Body */}
            <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 py-4">
              <AnimatePresence mode="wait" initial={false}>
                {activeTab === 'meanings' && (
                  <motion.div
                    key={drilledWord ? `word-${drilledWord.word}` : 'meanings-list'}
                    initial={{ opacity: 0, x: drilledWord ? 18 : -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: drilledWord ? -12 : 12 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-4"
                  >
                    {drilledWord ? (
                      <>
                        <button
                          onClick={() => setDrilledWord(null)}
                          className="btn-press inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink"
                        >
                          <ArrowLeft size={13} />
                          Back to all words
                        </button>

                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p
                              className={
                                drilledWord.language === 'Hebrew'
                                  ? 'hebrew-text text-3xl text-ink'
                                  : 'greek-text text-3xl text-ink'
                              }
                            >
                              {drilledWord.word}
                            </p>
                            <p className="text-xs font-mono text-muted mt-1">
                              {drilledWord.strongsNumber || 'Lexicon'}
                              {drilledWord.transliteration ? ` · ${drilledWord.transliteration}` : ''}
                            </p>
                          </div>
                          <button
                            onClick={() => onSaveWord(drilledWord)}
                            className="btn-press h-8 px-3.5 rounded-full bg-primary text-primary-fg text-xs font-medium shrink-0"
                          >
                            Save word
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-sheet/60 rounded-2xl p-4">
                          {drilledWord.teluguMeaning && (
                            <div>
                              <span className="text-[11px] text-muted block">Telugu</span>
                              <span className="telugu-text text-base text-ink">{drilledWord.teluguMeaning}</span>
                            </div>
                          )}
                          {drilledWord.englishMeaning && (
                            <div>
                              <span className="text-[11px] text-muted block">Original meaning</span>
                              <span className="text-ink">{drilledWord.englishMeaning}</span>
                            </div>
                          )}
                          {drilledWord.hindiMeaning && (
                            <div>
                              <span className="text-[11px] text-muted block">Hindi</span>
                              <span className="text-ink">{drilledWord.hindiMeaning}</span>
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="rounded-xl bg-sheet/70 p-3">
                            <div className="font-mono text-lg font-medium text-accent">
                              {drilledWord.strongsTotalOccurrences || occCounts.total}
                            </div>
                            <div className="text-[11px] text-muted">Total occurrences</div>
                          </div>
                          <div className="rounded-xl bg-sheet/70 p-3">
                            <div className="font-mono text-lg font-medium text-pine">
                              {occCounts.verses || drilledWord.verseCount}
                            </div>
                            <div className="text-[11px] text-muted">Verses matched</div>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <p className="text-xs font-medium text-muted">
                            Occurrences across Scripture
                            {drilledWord.firstReference && (
                              <span className="font-normal"> · first in {drilledWord.firstReference}</span>
                            )}
                          </p>
                          {occLoading ? (
                            <div className="py-6 flex items-center gap-2 text-xs text-muted">
                              <Loader2 size={14} className="animate-spin" />
                              <span>Searching all 66 books…</span>
                            </div>
                          ) : occItems.length > 0 ? (
                            <div className="space-y-2">
                              {occItems.map(occ => (
                                <button
                                  key={occ.reference}
                                  onClick={() => onJumpToVerse(occ.bookId, occ.chapter, occ.verse)}
                                  className="w-full text-left p-3 rounded-xl bg-sheet/65 hover:bg-subtle/70 transition-colors"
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
                      </>
                    ) : (
                      <>
                        {studyLoading && !study && (
                          <div className="py-12 flex items-center justify-center gap-2 text-xs text-muted">
                            <Loader2 size={15} className="animate-spin" />
                            <span>Loading original {bookId <= 39 ? 'Hebrew' : 'Greek'} meanings…</span>
                          </div>
                        )}
                        {studyError && <p className="text-xs text-danger">{studyError}</p>}
                        {study && study.words.length > 0 && (
                          <>
                            <p className="text-[11px] font-medium text-muted">
                              {study.originalLanguage} word-by-word →{' '}
                              {LANGUAGE_OPTIONS.find(l => l.code === language)?.label}
                              {bookId > 39 && !study.originalText && ' (key Greek lexicon matches)'}
                              {' · Tap any word for all occurrences'}
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {study.words.map((w, idx) => (
                                <button
                                  key={`${w.word}-${idx}`}
                                  onClick={() => openWordOccurrences(w)}
                                  className="btn-press text-left p-3 rounded-2xl bg-sheet/70 hover:bg-subtle/80 transition-colors"
                                >
                                  <div className="flex items-baseline justify-between gap-2">
                                    <span
                                      className={
                                        w.language === 'Hebrew'
                                          ? 'hebrew-text text-xl text-ink'
                                          : 'greek-text text-xl text-ink'
                                      }
                                    >
                                      {w.word}
                                    </span>
                                    <span className="font-mono text-[10px] text-accent shrink-0">
                                      {w.strongsTotalOccurrences || w.bibleMatchedOccurrences || 0}×
                                    </span>
                                  </div>
                                  <p className="text-xs font-medium text-ink mt-1">
                                    {w.selectedMeaning || w.englishMeaning || '—'}
                                  </p>
                                  <p className="text-[11px] text-muted mt-0.5 truncate">
                                    {[w.strongsNumber, w.transliteration, language !== 'en' ? w.englishMeaning : '']
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </p>
                                </button>
                              ))}
                            </div>
                          </>
                        )}
                        {study && study.words.length === 0 && !studyLoading && (
                          <p className="text-xs text-muted py-8 text-center">
                            No original-language lexicon matches indexed for this verse.
                          </p>
                        )}
                      </>
                    )}
                  </motion.div>
                )}

                {activeTab === 'crossrefs' && (
                  <motion.div
                    key="crossrefs-tab"
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -16 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-medium text-muted">
                        All Treasury of Scripture Knowledge references ({allCrossRefs.length})
                      </p>
                      {allCrossRefs.length > 8 && (
                        <div className="relative">
                          <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
                          <input
                            type="text"
                            value={refFilter}
                            onChange={e => setRefFilter(e.target.value)}
                            placeholder="Filter references…"
                            className="h-8 pl-7 pr-3 rounded-full bg-sheet text-xs text-ink placeholder:text-muted w-44 focus:outline-none focus:ring-1 focus:ring-accent/40"
                          />
                        </div>
                      )}
                    </div>

                    {studyLoading && !study ? (
                      <div className="py-12 flex items-center justify-center gap-2 text-xs text-muted">
                        <Loader2 size={15} className="animate-spin" />
                        <span>Loading all cross-references…</span>
                      </div>
                    ) : filteredCrossRefs.length > 0 ? (
                      <div className="space-y-2">
                        {filteredCrossRefs.map((cr, idx) => (
                          <button
                            key={`${cr.reference}-${idx}`}
                            onClick={() => onJumpToVerse(cr.bookId, cr.chapter, cr.verse)}
                            className="w-full text-left p-3.5 rounded-2xl bg-sheet/65 hover:bg-subtle/75 transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-pine">{cr.reference}</span>
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-mono text-muted">
                                {cr.votes > 0 && <span>{cr.votes} votes</span>}
                                <ArrowUpRight size={12} className="text-pine" />
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-ink/85 leading-relaxed font-scripture">
                              {cr.previewText || cr.englishText}
                            </p>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-muted py-10 text-center">
                        {refFilter ? 'No cross-references match your filter.' : 'No cross-references recorded for this verse.'}
                      </p>
                    )}
                  </motion.div>
                )}

                {activeTab === 'summaries' && (
                  <motion.div
                    key="summaries-tab"
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -16 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-muted">
                        Saved notes & summaries ({summaries.length})
                      </p>
                      <button
                        onClick={onWriteSummary}
                        className="btn-press h-8 px-3.5 rounded-full bg-primary text-primary-fg text-xs font-medium"
                      >
                        Write summary
                      </button>
                    </div>

                    {summaries.length > 0 ? (
                      <div className="space-y-2.5">
                        {summaries.map(sum => (
                          <div key={sum.id} className="rounded-2xl bg-companion p-4 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-[10px] font-semibold uppercase tracking-wide text-pine">
                                  {sum.kind} · {sum.reference}
                                </p>
                                <h4 className="font-scripture text-base font-medium text-ink">
                                  {sum.title}
                                </h4>
                              </div>
                              <button
                                onClick={onOpenNotes}
                                className="text-[11px] font-medium text-accent hover:underline shrink-0"
                              >
                                Open in Notes
                              </button>
                            </div>
                            {sum.content && (
                              <p className="text-sm text-ink/85 leading-relaxed whitespace-pre-line">
                                {sum.content}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-12 text-center space-y-3">
                        <p className="text-sm text-muted">
                          No summaries attached to {reference} yet.
                        </p>
                        <button
                          onClick={onWriteSummary}
                          className="btn-press h-9 px-4 rounded-full bg-primary text-primary-fg text-xs font-medium"
                        >
                          Write your first summary
                        </button>
                      </div>
                    )}
                  </motion.div>
                )}

                {activeTab === 'image' && (
                  <motion.div
                    key="image-tab"
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -16 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-4"
                  >
                    <div>
                      <p className="text-xs font-medium text-ink">
                        Verse-to-Imagination (Free FLUX Cloud)
                      </p>
                      <p className="text-[11px] text-muted mt-0.5">
                        Generates a text-free photorealistic scene inspired by {reference} using Pollinations FLUX (free, no key).
                      </p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {presetList.map(p => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setPresetId(p.id)}
                          className={`btn-press text-left px-3 py-2 rounded-xl text-xs transition-colors ${
                            presetId === p.id
                              ? 'bg-primary text-primary-fg'
                              : 'bg-sheet text-ink hover:bg-subtle'
                          }`}
                        >
                          <div className="font-medium leading-tight">{p.label}</div>
                          <div
                            className={`text-[10px] mt-0.5 ${
                              presetId === p.id ? 'text-primary-fg/75' : 'text-muted'
                            }`}
                          >
                            {p.timeOfDay}
                          </div>
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={moodPrompt}
                        onChange={e => setMoodPrompt(e.target.value)}
                        placeholder="Optional imagination detail (wooden boat, rain, mist…)"
                        className="flex-1 h-10 px-4 rounded-full bg-sheet text-xs text-ink placeholder:text-muted focus:outline-none focus:ring-1 focus:ring-accent/40"
                      />
                      <button
                        onClick={handleGenerateImage}
                        disabled={genBusy}
                        className="btn-press h-10 px-5 rounded-full bg-primary text-primary-fg text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-65 shrink-0"
                      >
                        {genBusy ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />}
                        {genBusy ? 'Generating…' : generatedItem ? 'Regenerate' : 'Generate image'}
                      </button>
                    </div>

                    {genBusy && !generatedItem && (
                      <div className="aspect-[16/9] rounded-2xl bg-sheet flex flex-col items-center justify-center gap-2 text-xs text-muted">
                        <Loader2 size={20} className="animate-spin text-accent" />
                        <span>Rendering photorealistic scene with FLUX… (~5–10s)</span>
                      </div>
                    )}

                    {generatedItem && (
                      <div className="space-y-3">
                        <div className="relative overflow-hidden rounded-2xl bg-sheet">
                          <img
                            src={mediaUrl(generatedItem.imageUrl)}
                            alt={`Imagination artwork for ${reference}`}
                            className="w-full aspect-[16/9] object-cover"
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-muted">
                            {generatedItem.engine === 'pollinations-flux'
                              ? 'Generated live · Pollinations FLUX (Free)'
                              : 'Fallback matched photograph (FLUX was busy)'}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={handleGenerateImage}
                              disabled={genBusy}
                              className="btn-press h-8 px-3 rounded-full bg-sheet text-xs font-medium text-ink inline-flex items-center gap-1 hover:bg-subtle"
                            >
                              <RefreshCw size={12} className={genBusy ? 'animate-spin' : ''} />
                              New variation
                            </button>
                            <button
                              onClick={() => {
                                onClose();
                                onOpenInGallery(generatedItem);
                              }}
                              className="btn-press h-8 px-4 rounded-full bg-accent text-white text-xs font-medium inline-flex items-center gap-1.5"
                            >
                              <ImageIcon size={12} />
                              Edit & Share
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
