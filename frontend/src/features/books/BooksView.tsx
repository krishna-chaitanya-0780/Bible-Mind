import { useEffect, useState, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Loader2,
  BookOpen,
  Upload,
  Globe,
  ExternalLink,
  Bookmark,
  Moon,
  Sun,
  Download,
  Check,
  Trash2
} from 'lucide-react';
import {
  api,
  LibraryBookFull,
  mediaUrl,
  MissionaryBookLink,
  MissionaryProfile,
  OnlineBookResult
} from '../../lib/api';
import {
  formatBytes,
  getOfflineBookBlobUrl,
  listOfflineBooks,
  OfflineBookRecord,
  removeOfflineBook,
  saveBookOffline,
  triggerPdfDownload
} from '../../lib/offlineBooks';
import { useApp } from '../../contexts/AppContext';
import { playSaveSfx } from '../../lib/audioEffects';
import { ActivePdfBook, RealPdfBookReader } from './RealPdfBookReader';

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = () => setIsMobile(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return isMobile;
}

function CoverCardArt({
  title,
  year,
  coverImage,
  coverTone
}: {
  title: string;
  year?: string;
  coverImage?: string;
  coverTone: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(coverImage && !imgFailed);

  return (
    <div
      className="relative w-full h-full overflow-hidden rounded-r-xl rounded-l-[4px] flex flex-col justify-between text-white"
      style={{ backgroundColor: coverTone }}
    >
      {/* Hardcover spine edge matching Reference #3 */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-[10%] max-w-[16px] bg-[#161513]/85 z-20" />
      <div className="pointer-events-none absolute inset-y-0 left-[10%] w-px bg-white/15 z-20" />

      {showImage ? (
        <>
          <img
            src={mediaUrl(coverImage)}
            alt={title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent z-10" />
        </>
      ) : (
        <div className="relative z-10 flex flex-col justify-between h-full p-3.5 pl-5">
          <span className="text-[9px] uppercase tracking-[0.16em] text-white/75">
            {year || 'Book'}
          </span>
          <p className="font-display text-sm leading-snug line-clamp-3">{title}</p>
        </div>
      )}
    </div>
  );
}

/** Calm stylized world map pin with visible "SEE MORE" pill (Reference #6) */
function RegionMapSnippet({
  x,
  y,
  region,
  onSeeMore
}: {
  x: number;
  y: number;
  region: string;
  onSeeMore: () => void;
}) {
  return (
    <div className="relative h-24 sm:h-28 w-[200px] sm:w-[225px] shrink-0 rounded-xl overflow-hidden flex items-center justify-center bg-sheet/60">
      <svg
        viewBox="0 0 100 72"
        className="absolute inset-0 w-full h-full text-ink/10 fill-current"
        aria-hidden="true"
      >
        <path d="M8,18 C14,12 24,10 30,18 C28,28 22,34 25,44 C28,54 24,62 19,64 C16,56 15,44 12,35 C8,28 6,22 8,18 Z" />
        <path d="M40,14 C48,10 56,12 58,20 C54,28 62,36 58,52 C55,60 49,62 46,54 C44,44 40,34 40,22 Z" />
        <path d="M58,12 C72,8 88,12 94,24 C90,34 80,44 72,54 C68,52 64,40 60,30 Z" />
        <path d="M78,52 C85,50 92,54 90,62 C84,65 77,60 78,52 Z" />
      </svg>
      <div
        style={{
          left: `${Math.min(Math.max(x, 24), 76)}%`,
          top: `${Math.min(Math.max(y * 0.72, 24), 76)}%`
        }}
        className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1"
      >
        <button
          type="button"
          onClick={onSeeMore}
          className="btn-press px-2.5 py-1 rounded-full bg-primary text-primary-fg text-[9.5px] font-semibold tracking-wider uppercase shadow-soft whitespace-nowrap"
        >
          See more
        </button>
        <span className="w-2 h-2 rounded-full bg-accent ring-2 ring-pure" />
      </div>
      <span className="sr-only">{region}</span>
    </div>
  );
}

/** Compact clean fallback reader strictly for Brother Bakht Singh's copyrighted-book biography summary */
function BiographySummaryReader({
  book,
  onClose,
  theme,
  onToggleTheme
}: {
  book: LibraryBookFull;
  onClose: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}) {
  const [idx, setIdx] = useState(0);
  const page = book.pages[idx] || book.pages[0];

  return (
    <div className="fixed inset-0 z-50 book-desk flex flex-col">
      <header className="h-14 px-5 flex items-center justify-between">
        <button
          onClick={onClose}
          className="btn-press h-9 px-3.5 rounded-full bg-pure/90 text-xs font-medium text-ink inline-flex items-center gap-1.5 shadow-soft"
        >
          <ArrowLeft size={14} /> Authors
        </button>
        <p className="font-display italic text-base text-ink truncate px-2">{book.title}</p>
        <button
          onClick={onToggleTheme}
          aria-label="Toggle theme"
          className="btn-press w-9 h-9 rounded-full bg-pure/90 flex items-center justify-center text-ink shadow-soft"
        >
          {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
        </button>
      </header>
      <div className="flex-1 min-h-0 flex items-center justify-center px-4 pb-6">
        <div className="w-full max-w-2xl max-h-full overflow-y-auto rounded-2xl bg-pure shadow-book p-7 sm:p-10 space-y-4">
          <p className="text-[11px] uppercase tracking-[0.14em] text-accent">
            Chapter {idx + 1} / {book.pages.length} · Verified Biography
          </p>
          {page?.heading && <h2 className="font-display text-2xl sm:text-3xl text-ink">{page.heading}</h2>}
          <p className="font-scripture text-[16px] leading-[1.82] text-ink whitespace-pre-line">
            {page?.body}
          </p>
          {page?.teluguBody && (
            <p className="telugu-text text-[15.5px] leading-[1.9] text-muted pt-3 border-t border-rule/50 whitespace-pre-line">
              {page.teluguBody}
            </p>
          )}
          <div className="pt-4 flex items-center justify-between">
            <button
              onClick={() => setIdx(i => Math.max(0, i - 1))}
              disabled={idx === 0}
              className="btn-press h-9 px-4 rounded-full bg-sheet text-xs font-medium text-ink disabled:opacity-35 inline-flex items-center gap-1"
            >
              <ChevronLeft size={14} /> Previous
            </button>
            <button
              onClick={() => setIdx(i => Math.min(book.pages.length - 1, i + 1))}
              disabled={idx >= book.pages.length - 1}
              className="btn-press h-9 px-4 rounded-full bg-primary text-primary-fg text-xs font-medium disabled:opacity-35 inline-flex items-center gap-1"
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function BooksView() {
  const { notify, theme, toggleTheme } = useApp();
  const isMobile = useIsMobile();

  const [missionaries, setMissionaries] = useState<MissionaryProfile[]>([]);
  const [selectedMissionaryId, setSelectedMissionaryId] = useState<string>('hudson-taylor');
  const [portraitFailed, setPortraitFailed] = useState<Record<string, boolean>>({});
  const [bioExpanded, setBioExpanded] = useState(false);

  // Online public-domain PDF search (SearXNG + Archive.org)
  const [onlineQuery, setOnlineQuery] = useState('Hudson Taylor');
  const [onlineResults, setOnlineResults] = useState<OnlineBookResult[]>([]);
  const [onlineLoading, setOnlineLoading] = useState(false);
  const [loadingPdfId, setLoadingPdfId] = useState<string | null>(null);
  const [offlineBooks, setOfflineBooks] = useState<OfflineBookRecord[]>(() => listOfflineBooks());
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savePct, setSavePct] = useState<number>(0);

  // Active real PDF book in StPageFlip engine
  const [activePdf, setActivePdf] = useState<ActivePdfBook | null>(null);
  const [bioBook, setBioBook] = useState<LibraryBookFull | null>(null);
  const localBlobRef = useRef<string | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    api
      .getMissionaries()
      .then(list => {
        setMissionaries(list);
        if (list.length > 0 && !list.some(m => m.id === selectedMissionaryId)) {
          setSelectedMissionaryId(list[0].id);
        }
      })
      .catch(err => notify(err?.message || 'Could not load missionary profiles', 'error'));
  }, []);

  useEffect(() => {
    return () => {
      if (localBlobRef.current) {
        URL.revokeObjectURL(localBlobRef.current);
      }
    };
  }, []);

  const activeMissionary =
    missionaries.find(m => m.id === selectedMissionaryId) || missionaries[0] || null;

  const openRealArchivePdf = useCallback(
    async (identifier: string, fallbackTitle?: string, fallbackCover?: string) => {
      setLoadingPdfId(identifier);
      try {
        // Prefer offline cached copy for instant mobile opening without network
        const offlineBlob = await getOfflineBookBlobUrl(identifier);
        if (offlineBlob) {
          if (localBlobRef.current) URL.revokeObjectURL(localBlobRef.current);
          localBlobRef.current = offlineBlob;
          const meta = listOfflineBooks().find(b => b.identifier === identifier);
          setActivePdf({
            id: `pdf_${identifier}`,
            title: meta?.title || fallbackTitle || identifier,
            author: meta?.author || 'Offline Book',
            year: meta?.year,
            pdfUrl: offlineBlob,
            coverImage: meta?.coverImage || fallbackCover
          });
          return;
        }
        const info = await api.getArchivePdfInfo(identifier);
        setActivePdf({
          id: `pdf_${identifier}`,
          title: info.title || fallbackTitle || identifier,
          author: info.author,
          year: info.year,
          pdfUrl: info.pdfUrl,
          coverImage: info.coverImage || fallbackCover,
          sourceUrl: `https://archive.org/details/${encodeURIComponent(identifier)}`,
          sizeBytes: info.size
        });
      } catch (err: any) {
        notify(err?.message || 'PDF unavailable', 'error');
      } finally {
        setLoadingPdfId(null);
      }
    },
    [notify]
  );

  const handleSaveOffline = async (
    identifier: string,
    title: string,
    author: string,
    year?: string,
    coverImage?: string
  ) => {
    setSavingId(identifier);
    setSavePct(0);
    try {
      const pdfUrl = mediaUrl(`/api/library/pdf/${encodeURIComponent(identifier)}`);
      const saved = await saveBookOffline(
        { identifier, title, author, year, coverImage },
        pdfUrl,
        pct => setSavePct(pct)
      );
      setOfflineBooks(prev => [saved, ...prev.filter(b => b.identifier !== identifier)]);
      playSaveSfx();
      notify(`Saved offline (${formatBytes(saved.sizeBytes)})`);
    } catch (err: any) {
      notify(err?.message || 'Save failed', 'error');
    } finally {
      setSavingId(null);
      setSavePct(0);
    }
  };

  const handleRemoveOffline = async (identifier: string) => {
    await removeOfflineBook(identifier);
    setOfflineBooks(prev => prev.filter(b => b.identifier !== identifier));
  };

  const handleOpenMissionaryBook = async (b: MissionaryBookLink) => {
    if (b.archiveId) {
      await openRealArchivePdf(b.archiveId, b.title, b.coverImage);
    } else if (b.localBookId) {
      try {
        const full = await api.getLibraryBook(b.localBookId);
        setBioBook(full);
      } catch (err: any) {
        notify(err?.message || 'Could not open biography', 'error');
      }
    }
  };

  useEffect(() => {
    try {
      const pending = sessionStorage.getItem('bm_open_book_id');
      if (pending) {
        sessionStorage.removeItem('bm_open_book_id');
        if (pending === 'bakht-singh-india') {
          setSelectedMissionaryId('bakht-singh');
        }
      }
    } catch {}
  }, []);

  const handleLocalPdfUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (localBlobRef.current) {
      URL.revokeObjectURL(localBlobRef.current);
    }
    const blobUrl = URL.createObjectURL(file);
    localBlobRef.current = blobUrl;
    setActivePdf({
      id: `local_${file.name}_${file.size}`,
      title: file.name.replace(/\.pdf$/i, ''),
      author: 'Uploaded PDF Book',
      pdfUrl: blobUrl
    });
    if (pdfInputRef.current) pdfInputRef.current.value = '';
  };

  const searchOnlineLibrary = async (e?: React.FormEvent, overrideQ?: string) => {
    e?.preventDefault();
    const q = (overrideQ ?? onlineQuery).trim();
    if (!q) return;
    setOnlineQuery(q);
    setOnlineLoading(true);
    try {
      const list = await api.discoverOnlineBooks(q);
      setOnlineResults(list);
      if (list.length === 0) notify('No public-domain PDF books found for that query');
    } catch (err: any) {
      notify(err?.message || 'Online search unavailable', 'error');
    } finally {
      setOnlineLoading(false);
    }
  };

  // Real PDF book inside realistic curved-paper StPageFlip 3D reader!
  if (activePdf) {
    return (
      <RealPdfBookReader
        book={activePdf}
        isDark={theme === 'dark'}
        isMobile={isMobile}
        onToggleTheme={toggleTheme}
        onClose={() => setActivePdf(null)}
      />
    );
  }

  if (bioBook) {
    return (
      <BiographySummaryReader
        book={bioBook}
        theme={theme}
        onToggleTheme={toggleTheme}
        onClose={() => setBioBook(null)}
      />
    );
  }

  // =========================================================================
  // PURE AUTHOR BIOGRAPHY PROFILE (Reference #6) + REAL ONLINE PDF LIBRARY
  // =========================================================================
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 lg:px-10 py-6 sm:py-8 space-y-9">
      {/* World Missionary Selector Strip (Real Portraits + Names) */}
      {missionaries.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto hide-scrollbar pb-1">
          {missionaries.map(m => {
            const active = activeMissionary?.id === m.id;
            const failed = portraitFailed[m.id];
            return (
              <button
                key={m.id}
                onClick={() => {
                  setSelectedMissionaryId(m.id);
                  setBioExpanded(false);
                }}
                className={`btn-press shrink-0 h-10 pl-1.5 pr-3.5 rounded-full flex items-center gap-2 text-xs font-medium ${
                  active
                    ? 'bg-primary text-primary-fg shadow-soft'
                    : 'bg-pure text-muted hover:text-ink shadow-soft'
                }`}
              >
                <span className="w-7 h-7 rounded-full overflow-hidden bg-sheet flex items-center justify-center shrink-0">
                  {m.portraitUrl && !failed ? (
                    <img
                      src={m.portraitUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      onError={() => setPortraitFailed(prev => ({ ...prev, [m.id]: true }))}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <span className="text-[10px] font-semibold text-ink">{m.name.slice(0, 1)}</span>
                  )}
                </span>
                <span className="whitespace-nowrap">{m.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Editorial Author Biography Showcase (matches Mark Twain Reference #6) */}
      {activeMissionary && (
        <motion.section
          key={activeMissionary.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-[28px] bg-pure shadow-book overflow-hidden grid grid-cols-1 lg:grid-cols-[41%_59%]"
        >
          {/* Left Portrait + BORN / DIED */}
          <div className="flex flex-col justify-between">
            <div className="relative aspect-[4/4.35] lg:aspect-auto lg:flex-1 min-h-[340px] lg:min-h-[480px] overflow-hidden bg-sheet rounded-br-[48px] lg:rounded-br-[58px]">
              {activeMissionary.portraitUrl && !portraitFailed[activeMissionary.id] ? (
                <img
                  src={activeMissionary.portraitUrl}
                  alt={activeMissionary.name}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setPortraitFailed(prev => ({ ...prev, [activeMissionary.id]: true }))
                  }
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-[#2D3540] text-white/85 p-8 text-center">
                  <span className="font-display text-6xl">{activeMissionary.name.slice(0, 1)}</span>
                  <span className="mt-2 text-xs uppercase tracking-[0.2em]">{activeMissionary.region}</span>
                </div>
              )}
            </div>

            <div className="px-6 sm:px-8 py-6 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold tracking-[0.16em] uppercase text-muted/80">
                  Born
                </p>
                <p
                  className={`mt-1 font-display text-lg sm:text-[21px] leading-tight tracking-wide ${
                    theme === 'dark' ? 'text-[#8FB7D9]' : 'text-[#355A7D]'
                  }`}
                >
                  {activeMissionary.bornDate}
                </p>
                <p className="mt-1 text-[11px] text-muted truncate">{activeMissionary.bornPlace}</p>
              </div>
              <span className="h-px w-5 bg-ink/25 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[10px] font-semibold tracking-[0.16em] uppercase text-muted/80">
                  Died
                </p>
                <p
                  className={`mt-1 font-display text-lg sm:text-[21px] leading-tight tracking-wide ${
                    theme === 'dark' ? 'text-[#8FB7D9]' : 'text-[#355A7D]'
                  }`}
                >
                  {activeMissionary.diedDate}
                </p>
                <p className="mt-1 text-[11px] text-muted truncate">{activeMissionary.diedPlace}</p>
              </div>
            </div>
          </div>

          {/* Right Serif Name + Faith Description + Biography + Map Pin + Real PDF Books */}
          <div className="px-6 sm:px-10 lg:px-12 py-8 sm:py-10 flex flex-col justify-between gap-7">
            <div className="space-y-4">
              <div>
                <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-normal tracking-[-0.025em] leading-[1.04] text-ink">
                  {activeMissionary.name}
                </h1>
                <p className="mt-2 text-xs font-medium tracking-wide text-accent">
                  {activeMissionary.role} · {activeMissionary.region}
                </p>
              </div>

              <p className="text-sm sm:text-[15px] text-muted leading-[1.78] max-w-[60ch]">
                {activeMissionary.summary}
              </p>

              <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2 text-ink">
                    <Bookmark size={15} className="fill-ink" />
                    <h2 className="font-display text-xl">Biography</h2>
                  </div>
                  <p className={`text-xs sm:text-[13px] text-muted leading-relaxed ${bioExpanded ? '' : 'line-clamp-4'}`}>
                    {activeMissionary.biography}
                  </p>
                  {bioExpanded && (
                    <blockquote className="mt-2 pl-3 border-l-2 border-accent/60 italic text-xs sm:text-[13px] text-ink/90">
                      “{activeMissionary.keyQuote}”
                    </blockquote>
                  )}
                </div>

                <RegionMapSnippet
                  x={activeMissionary.mapCoords.x}
                  y={activeMissionary.mapCoords.y}
                  region={activeMissionary.region}
                  onSeeMore={() => setBioExpanded(b => !b)}
                />
              </div>
            </div>

            {/* Real PDF Books Row */}
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-2xl text-ink">Books</h2>
                {loadingPdfId && (
                  <span className="text-xs text-accent inline-flex items-center gap-1.5">
                    <Loader2 size={13} className="animate-spin" /> Opening…
                  </span>
                )}
              </div>

              <div className="flex gap-4 overflow-x-auto hide-scrollbar pb-2">
                {activeMissionary.books.map((bk, idx) => {
                  const busy = Boolean(bk.archiveId && loadingPdfId === bk.archiveId);
                  const isSaving = Boolean(bk.archiveId && savingId === bk.archiveId);
                  const isSaved = Boolean(bk.archiveId && offlineBooks.some(o => o.identifier === bk.archiveId));
                  return (
                    <div
                      key={`${bk.title}-${idx}`}
                      className="shrink-0 w-[142px] sm:w-[156px] flex flex-col"
                    >
                      <button
                        onClick={() => handleOpenMissionaryBook(bk)}
                        disabled={busy}
                        className="btn-press group relative w-full aspect-[2/3] shadow-book rounded-r-xl rounded-l-[4px] transition-transform duration-200 hover:-translate-y-1 disabled:opacity-60 text-left"
                      >
                        <CoverCardArt
                          title={bk.title}
                          year={bk.year}
                          coverImage={bk.coverImage}
                          coverTone={bk.coverTone}
                        />
                        {busy && (
                          <div className="absolute inset-0 bg-black/45 rounded-r-xl rounded-l-[4px] flex items-center justify-center z-30">
                            <Loader2 size={20} className="text-white animate-spin" />
                          </div>
                        )}
                      </button>
                      <p className="mt-2.5 text-xs font-medium text-ink leading-snug line-clamp-2">
                        {bk.title}
                      </p>
                      <p className="mt-0.5 text-[10.5px] text-muted truncate">{bk.year}</p>
                      {bk.archiveId && (
                        <div className="mt-2 flex items-center gap-1.5">
                          <button
                            onClick={() =>
                              isSaved
                                ? handleOpenMissionaryBook(bk)
                                : handleSaveOffline(
                                    bk.archiveId!,
                                    bk.title,
                                    activeMissionary.name,
                                    bk.year,
                                    bk.coverImage
                                  )
                            }
                            disabled={isSaving}
                            className={`btn-press flex-1 h-7 px-2 rounded-full text-[10.5px] font-medium inline-flex items-center justify-center gap-1 ${
                              isSaved
                                ? 'bg-pine-soft text-pine'
                                : 'bg-sheet text-ink hover:bg-subtle'
                            }`}
                          >
                            {isSaving ? (
                              <>
                                <Loader2 size={10} className="animate-spin" />
                                {savePct > 0 ? `${savePct}%` : 'Saving'}
                              </>
                            ) : isSaved ? (
                              <>
                                <Check size={10} /> Offline
                              </>
                            ) : (
                              <>
                                <Download size={10} /> Save
                              </>
                            )}
                          </button>
                          <button
                            onClick={() =>
                              triggerPdfDownload(
                                mediaUrl(`/api/library/pdf/${encodeURIComponent(bk.archiveId!)}`),
                                `${bk.title}.pdf`
                              )
                            }
                            aria-label="Download PDF file"
                            title="Download .pdf"
                            className="btn-press w-7 h-7 rounded-full bg-sheet text-muted hover:text-ink flex items-center justify-center shrink-0"
                          >
                            <ExternalLink size={11} />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </motion.section>
      )}

      {/* Downloaded Offline Books for Mobile & Desktop */}
      {offlineBooks.length > 0 && (
        <section className="rounded-3xl bg-pure shadow-soft p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl text-ink">Offline library</h2>
            <span className="text-xs text-muted">{offlineBooks.length} saved</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {offlineBooks.map(ob => (
              <div key={ob.identifier} className="rounded-2xl bg-sheet p-3.5 flex gap-3 items-center">
                <div className="w-12 h-16 shrink-0 rounded-r-md rounded-l-[2px] overflow-hidden shadow-soft">
                  <CoverCardArt title={ob.title} coverImage={ob.coverImage} coverTone="#34495E" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-ink truncate">{ob.title}</p>
                  <p className="text-[11px] text-muted truncate">
                    {ob.author} · {formatBytes(ob.sizeBytes)}
                  </p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <button
                      onClick={() => openRealArchivePdf(ob.identifier, ob.title, ob.coverImage)}
                      className="btn-press h-7 px-3 rounded-full bg-primary text-primary-fg text-[11px] font-medium"
                    >
                      Read
                    </button>
                    <button
                      onClick={() => handleRemoveOffline(ob.identifier)}
                      aria-label="Remove offline copy"
                      className="btn-press w-7 h-7 rounded-full bg-pure flex items-center justify-center text-muted hover:text-danger"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Online PDF Search & Local Upload */}
      <section className="rounded-3xl bg-pure shadow-soft p-6 sm:p-7 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Globe size={19} className="text-pine shrink-0" />
            <h2 className="font-display text-2xl text-ink">Online books</h2>
          </div>

          <div className="shrink-0">
            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleLocalPdfUpload}
              className="hidden"
            />
            <button
              onClick={() => pdfInputRef.current?.click()}
              className="btn-press h-9 px-4 rounded-full bg-sheet text-xs font-medium text-ink inline-flex items-center gap-1.5 hover:bg-subtle"
            >
              <Upload size={13} />
              Open .pdf
            </button>
          </div>
        </div>

        <form onSubmit={e => searchOnlineLibrary(e)} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={onlineQuery}
            onChange={e => setOnlineQuery(e.target.value)}
            placeholder="Search Hudson Taylor, David Livingstone, George Müller, Amy Carmichael…"
            className="flex-1 min-w-[200px] h-10 px-4 rounded-full bg-sheet text-sm text-ink placeholder:text-muted/80"
          />
          <button
            type="submit"
            disabled={onlineLoading}
            className="btn-press h-10 px-5 rounded-full bg-primary text-primary-fg text-xs font-medium inline-flex items-center gap-1.5"
          >
            {onlineLoading && <Loader2 size={13} className="animate-spin" />}
            Search online
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          {[
            'Hudson Taylor',
            'Adoniram Judson',
            'David Livingstone',
            'George Muller',
            'Pandita Ramabai',
            'Amy Carmichael',
            'Pilgrims Progress'
          ].map(chip => (
            <button
              key={chip}
              onClick={() => searchOnlineLibrary(undefined, chip)}
              className="btn-press h-7 px-3 rounded-full bg-sheet text-[11px] font-medium text-muted hover:text-ink"
            >
              {chip}
            </button>
          ))}
        </div>

        {onlineResults.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
            {onlineResults.map(item => (
              <div key={item.identifier} className="rounded-2xl bg-sheet p-4 flex gap-3.5">
                <div className="w-16 h-24 shrink-0 rounded-r-md rounded-l-[2px] shadow-soft overflow-hidden">
                  <CoverCardArt
                    title={item.title}
                    year={item.year}
                    coverImage={item.coverImage}
                    coverTone="#34495E"
                  />
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                  <div>
                    <p className="text-[10.5px] text-muted">
                      {item.year} {item.source === 'searxng' ? '· SearXNG' : ''}
                    </p>
                    <h3 className="font-scripture text-sm text-ink font-medium leading-snug mt-0.5 line-clamp-2">
                      {item.title}
                    </h3>
                    <p className="text-[11px] text-muted mt-0.5 line-clamp-1">{item.author}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => openRealArchivePdf(item.identifier, item.title, item.coverImage)}
                      disabled={loadingPdfId === item.identifier}
                      className="btn-press h-7 px-3 rounded-full bg-primary text-primary-fg text-[11px] font-medium inline-flex items-center gap-1"
                    >
                      {loadingPdfId === item.identifier ? (
                        <Loader2 size={11} className="animate-spin" />
                      ) : (
                        <BookOpen size={11} />
                      )}
                      Read PDF
                    </button>
                    <button
                      onClick={() =>
                        handleSaveOffline(
                          item.identifier,
                          item.title,
                          item.author,
                          item.year,
                          item.coverImage
                        )
                      }
                      disabled={savingId === item.identifier}
                      className="btn-press h-7 px-2.5 rounded-full bg-pure text-[11px] font-medium text-ink inline-flex items-center gap-1"
                    >
                      {savingId === item.identifier ? (
                        <Loader2 size={10} className="animate-spin" />
                      ) : offlineBooks.some(o => o.identifier === item.identifier) ? (
                        <Check size={10} className="text-pine" />
                      ) : (
                        <Download size={10} />
                      )}
                      {offlineBooks.some(o => o.identifier === item.identifier) ? 'Saved' : 'Save'}
                    </button>
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-press h-7 w-7 rounded-full bg-pure flex items-center justify-center text-muted hover:text-ink"
                      aria-label="Source link"
                    >
                      <ExternalLink size={11} />
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
