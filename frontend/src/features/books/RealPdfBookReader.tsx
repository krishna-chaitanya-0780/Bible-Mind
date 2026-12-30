import { useEffect, useRef, useState, useCallback } from 'react';
import { PageFlip } from 'page-flip';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Moon,
  Sun,
  Download,
  Contrast,
  AlertCircle
} from 'lucide-react';
import { mediaUrl } from '../../lib/api';
import { playPageTurnSfx } from '../../lib/audioEffects';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ActivePdfBook {
  id: string;
  title: string;
  author: string;
  year?: string;
  pdfUrl: string; // either backend `/api/library/pdf/<id>` or local `blob:` URL
  coverImage?: string;
  sourceUrl?: string;
  sizeBytes?: number;
}

export function RealPdfBookReader({
  book,
  isDark,
  isMobile,
  onToggleTheme,
  onClose
}: {
  book: ActivePdfBook;
  isDark: boolean;
  isMobile: boolean;
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const flipRef = useRef<PageFlip | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const pageCanvasesRef = useRef<Map<number, HTMLCanvasElement>>(new Map());
  const renderedSetRef = useRef<Set<number>>(new Set());
  const renderingSetRef = useRef<Set<number>>(new Set());
  const destroyedRef = useRef(false);

  const [numPages, setNumPages] = useState(0);
  const [pageAspect, setPageAspect] = useState(0.66); // width / height
  const [currentPage, setCurrentPage] = useState(1); // 1-indexed
  const [loadPct, setLoadPct] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [jumpVal, setJumpVal] = useState('');
  const [nightInvert, setNightInvert] = useState(isDark);
  const [mobileChrome, setMobileChrome] = useState(true);

  useEffect(() => {
    setNightInvert(isDark);
  }, [isDark]);

  // Render a single real PDF page onto its mounted slot canvas
  const renderPdfPage = useCallback(async (pageNum: number) => {
    const pdf = pdfDocRef.current;
    const canvas = pageCanvasesRef.current.get(pageNum);
    if (!pdf || !canvas || pageNum < 1 || pageNum > pdf.numPages) return;
    if (renderedSetRef.current.has(pageNum) || renderingSetRef.current.has(pageNum)) return;

    renderingSetRef.current.add(pageNum);
    try {
      const page = await pdf.getPage(pageNum);
      if (destroyedRef.current) return;

      // Render crisp readable resolution without exhausting mobile RAM
      const targetWidth = isMobile ? Math.min(window.innerWidth * 1.8, 920) : 780;
      const baseVp = page.getViewport({ scale: 1 });
      const scale = targetWidth / Math.max(baseVp.width, 1);
      const viewport = page.getViewport({ scale });

      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport }).promise;
      if (!destroyedRef.current) {
        renderedSetRef.current.add(pageNum);
      }
    } catch {
      // Transient cancellation when rapidly flipping
    } finally {
      renderingSetRef.current.delete(pageNum);
    }
  }, [isMobile]);

  // Pre-render visible spread + immediate neighbors, release distant canvases
  const hydrateWindow = useCallback(
    (centerPage1: number, total: number) => {
      const min = Math.max(1, centerPage1 - 3);
      const max = Math.min(total, centerPage1 + 4);
      for (let p = min; p <= max; p++) {
        void renderPdfPage(p);
      }
      // Keep memory feather-light on 500-page vintage books
      for (const p of Array.from(renderedSetRef.current)) {
        if (Math.abs(p - centerPage1) > 16) {
          const c = pageCanvasesRef.current.get(p);
          if (c) {
            c.width = 1;
            c.height = 1;
          }
          renderedSetRef.current.delete(p);
        }
      }
    },
    [renderPdfPage]
  );

  // Load real PDF using HTTP 206 byte-range streaming (fast even for 50 MB books!)
  useEffect(() => {
    destroyedRef.current = false;
    setStatus('loading');
    setErrorMsg('');
    setNumPages(0);
    setLoadPct(0);
    renderedSetRef.current.clear();
    renderingSetRef.current.clear();
    pageCanvasesRef.current.clear();

    const isBlob = book.pdfUrl.startsWith('blob:');
    const fullUrl = isBlob ? book.pdfUrl : mediaUrl(book.pdfUrl);
    const loadingTask = isBlob
      ? pdfjsLib.getDocument({ url: fullUrl })
      : pdfjsLib.getDocument({
          url: fullUrl,
          rangeChunkSize: 65536,
          disableAutoFetch: true,
          disableStream: true
        });

    loadingTask.onProgress = ({ loaded, total }: { loaded: number; total?: number }) => {
      if (total && total > 0) {
        setLoadPct(Math.min(100, Math.round((loaded / total) * 100)));
      }
    };

    let cancelled = false;
    loadingTask.promise
      .then(async pdf => {
        if (cancelled || destroyedRef.current) {
          return;
        }
        pdfDocRef.current = pdf;

        // Inspect page 2 (or page 1) for authentic book aspect ratio
        const sample = await pdf.getPage(Math.min(2, pdf.numPages));
        const vp = sample.getViewport({ scale: 1 });
        const ratio = vp.width / Math.max(vp.height, 1);
        setPageAspect(Math.min(Math.max(ratio, 0.56), 0.85));

        let saved = 1;
        try {
          const raw = localStorage.getItem(`bm_pdf_page_${book.id}`);
          const n = raw ? parseInt(raw, 10) : 1;
          if (!Number.isNaN(n) && n >= 1 && n <= pdf.numPages) saved = n;
        } catch {}

        setCurrentPage(saved);
        setNumPages(pdf.numPages);
        setStatus('ready');
      })
      .catch(err => {
        if (destroyedRef.current) return;
        const msg = String(err?.message || '');
        if (/worker was destroyed|transport destroyed|cancelled|aborted/i.test(msg)) return;
        setErrorMsg(msg || 'Could not open this PDF edition.');
        setStatus('error');
      });

    return () => {
      cancelled = true;
      destroyedRef.current = true;
      try {
        flipRef.current?.destroy();
        flipRef.current = null;
      } catch {}
      try {
        loadingTask.destroy();
      } catch {}
      // Let pdf.js clean up its own doc safely via loadingTask.destroy()
      pdfDocRef.current = null;
    };
  }, [book.id, book.pdfUrl]);

  // Mount realistic curved-paper StPageFlip engine once PDF page count is known
  useEffect(() => {
    if (status !== 'ready' || numPages <= 0 || !hostRef.current) return;

    // Reset canvas caches whenever StPageFlip recreates DOM nodes (e.g. mobile/desktop resize)
    renderedSetRef.current.clear();
    renderingSetRef.current.clear();
    pageCanvasesRef.current.clear();

    const host = hostRef.current;
    host.innerHTML = '';

    const pageNodes: HTMLElement[] = [];
    for (let i = 1; i <= numPages; i++) {
      const pageEl = document.createElement('div');
      pageEl.className = 'st-pdf-page';
      // Realistic hardcover density on front/back cover
      if (i === 1 || i === numPages) {
        pageEl.dataset.density = 'hard';
      }
      pageEl.style.backgroundColor = '#FAF8F3';
      pageEl.style.overflow = 'hidden';

      const inner = document.createElement('div');
      inner.style.position = 'relative';
      inner.style.width = '100%';
      inner.style.height = '100%';
      inner.style.display = 'flex';
      inner.style.alignItems = 'center';
      inner.style.justifyContent = 'center';
      inner.style.backgroundColor = '#F7F4EE';

      // Subtle paper placeholder number visible for ~150ms while bytes stream in
      const ghost = document.createElement('span');
      ghost.textContent = `${i}`;
      ghost.style.position = 'absolute';
      ghost.style.fontFamily = '"Newsreader", Georgia, serif';
      ghost.style.fontSize = '13px';
      ghost.style.color = 'rgba(31, 35, 43, 0.35)';
      inner.appendChild(ghost);

      const canvas = document.createElement('canvas');
      canvas.style.position = 'relative';
      canvas.style.zIndex = '2';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.objectFit = 'contain';
      canvas.style.display = 'block';
      inner.appendChild(canvas);

      pageEl.appendChild(inner);
      pageNodes.push(pageEl);
      pageCanvasesRef.current.set(i, canvas);
    }

    // Calculate authentic book dimensions to fill viewport cleanly
    const availH = isMobile ? window.innerHeight - 12 : Math.min(window.innerHeight - 138, 660);
    const availW = isMobile ? window.innerWidth : Math.min(window.innerWidth - 150, 1080);

    const singleW = isMobile
      ? availW
      : Math.min(availW / 2, availH * pageAspect);
    const singleH = isMobile
      ? availH
      : Math.min(availH, singleW / pageAspect);

    const pageFlip = new PageFlip(host, {
      width: Math.max(240, Math.round(singleW)),
      height: Math.max(320, Math.round(singleH)),
      size: 'fixed',
      minWidth: 220,
      maxWidth: 640,
      minHeight: 300,
      maxHeight: 920,
      maxShadowOpacity: 0.48,
      drawShadow: true,
      showCover: true,
      mobileScrollSupport: false,
      usePortrait: isMobile,
      flippingTime: 680,
      showPageCorners: true,
      useMouseEvents: true,
      swipeDistance: 24,
      startPage: Math.max(0, currentPage - 1)
    });

    pageFlip.loadFromHTML(pageNodes);
    pageFlip.on('flip', (e: { data: number }) => {
      const p1 = Number(e.data) + 1;
      playPageTurnSfx();
      setCurrentPage(p1);
      try {
        localStorage.setItem(`bm_pdf_page_${book.id}`, String(p1));
      } catch {}
      hydrateWindow(p1, numPages);
    });

    flipRef.current = pageFlip;
    hydrateWindow(currentPage, numPages);
    const rafPaint = requestAnimationFrame(() => hydrateWindow(currentPage, numPages));

    return () => {
      cancelAnimationFrame(rafPaint);
      try {
        pageFlip.destroy();
      } catch {}
      flipRef.current = null;
    };
    // Re-init only when book/ready/viewport mode changes (not on every page flip!)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, numPages, isMobile, pageAspect, book.id]);

  // Keyboard arrow turning
  useEffect(() => {
    if (status !== 'ready') return;
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT') return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        flipRef.current?.flipNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        flipRef.current?.flipPrev();
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [status, onClose]);

  const jumpToPage = (target1: number) => {
    if (!flipRef.current || numPages <= 0) return;
    const clamped = Math.min(Math.max(target1, 1), numPages);
    flipRef.current.turnToPage(clamped - 1);
    setCurrentPage(clamped);
    hydrateWindow(clamped, numPages);
    try {
      localStorage.setItem(`bm_pdf_page_${book.id}`, String(clamped));
    } catch {}
  };

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = parseInt(jumpVal, 10);
    if (!Number.isNaN(n) && n >= 1 && n <= numPages) {
      jumpToPage(n);
      setJumpVal('');
    }
  };

  const dotCount = Math.min(Math.max(Math.ceil(numPages / 2), 1), 10);
  const activeDot =
    numPages <= 1 ? 0 : Math.round(((currentPage - 1) / (numPages - 1)) * (dotCount - 1));
  const downloadHref = book.pdfUrl.startsWith('blob:') ? book.pdfUrl : mediaUrl(book.pdfUrl);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col overflow-hidden select-none ${
        isMobile ? 'w-screen h-[100dvh] mobile-pure-page' : 'book-desk'
      }`}
    >
      {/* Top Bar (Auto-hideable on mobile for pure 100% calm reading) */}
      {(!isMobile || mobileChrome) && (
        <header
          className={`shrink-0 px-4 sm:px-8 flex items-center justify-between gap-3 z-30 ${
            isMobile
              ? 'fixed top-0 inset-x-0 h-14 bg-pure/88 backdrop-blur-md border-b border-rule/40'
              : 'h-14'
          }`}
        >
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onClose}
              className="btn-press h-9 px-3.5 rounded-full bg-pure/85 text-xs font-medium text-ink inline-flex items-center gap-1.5 shadow-soft"
            >
              <ArrowLeft size={14} /> {isMobile ? 'Back' : 'Library'}
            </button>
          </div>

          <p className="font-display italic text-sm sm:text-lg text-ink truncate text-center flex-1 px-2">
            {book.title}
          </p>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isMobile && numPages > 0 && (
              <form onSubmit={handleJumpSubmit} className="flex items-center gap-1 border-b border-ink/25 pb-0.5 mr-1">
                <input
                  type="number"
                  min={1}
                  max={numPages}
                  value={jumpVal}
                  onChange={e => setJumpVal(e.target.value)}
                  placeholder={`p.${currentPage}`}
                  aria-label="Jump to page"
                  className="w-14 bg-transparent text-xs text-ink placeholder:text-muted/80 focus:outline-none text-center"
                />
                <button type="submit" className="text-xs text-ink/75 hover:text-ink px-1">→</button>
              </form>
            )}
            <button
              onClick={() => setNightInvert(n => !n)}
              title={nightInvert ? 'Show original paper scan' : 'Soften paper for night reading'}
              aria-label="Toggle night paper filter"
              className={`btn-press w-9 h-9 rounded-full flex items-center justify-center shadow-soft ${
                nightInvert ? 'bg-primary text-primary-fg' : 'bg-pure/85 text-muted hover:text-ink'
              }`}
            >
              <Contrast size={14} />
            </button>
            <a
              href={downloadHref}
              download={`${book.id}.pdf`}
              title="Download real PDF"
              aria-label="Download PDF"
              className="btn-press w-9 h-9 rounded-full bg-pure/85 flex items-center justify-center text-muted hover:text-ink shadow-soft"
            >
              <Download size={14} />
            </a>
            <button
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="btn-press w-9 h-9 rounded-full bg-pure/85 flex items-center justify-center text-muted hover:text-ink shadow-soft"
            >
              {isDark ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          </div>
        </header>
      )}

      {/* Realistic Curved-Paper Book Stage */}
      <div
        className="flex-1 min-h-0 flex items-center justify-center relative px-2 sm:px-6"
        onClick={e => {
          if (!isMobile || status !== 'ready') return;
          const ratio = e.clientX / Math.max(window.innerWidth, 1);
          if (ratio > 0.25 && ratio < 0.75) {
            setMobileChrome(c => !c);
          }
        }}
      >
        {status === 'loading' && (
          <div className="flex flex-col items-center gap-3 text-center px-6">
            <Loader2 size={28} className="animate-spin text-accent" />
            <p className="font-display text-xl text-ink">Opening book…</p>
            {loadPct > 0 && <p className="text-xs text-muted tabular-nums">{loadPct}%</p>}
          </div>
        )}

        {status === 'error' && (
          <div className="max-w-sm rounded-3xl bg-pure shadow-book p-7 text-center space-y-3">
            <AlertCircle size={28} className="mx-auto text-danger" />
            <h3 className="font-display text-xl text-ink">Could not stream PDF</h3>
            <p className="text-xs text-muted leading-relaxed">{errorMsg}</p>
            <button
              onClick={onClose}
              className="btn-press h-10 px-5 rounded-full bg-primary text-primary-fg text-xs font-medium"
            >
              Back to library
            </button>
          </div>
        )}

        {!isMobile && status === 'ready' && (
          <button
            onClick={() => flipRef.current?.flipPrev()}
            disabled={currentPage <= 1}
            aria-label="Turn page back"
            className="btn-press mr-2 lg:mr-6 w-11 h-11 rounded-full flex items-center justify-center text-ink/75 hover:text-ink hover:bg-pure/70 disabled:opacity-20 shrink-0 z-20"
          >
            <ChevronLeft size={24} strokeWidth={1.5} />
          </button>
        )}

        {/* StPageFlip Mount Container */}
        <div
          className={`flex items-center justify-center ${
            status === 'ready' ? 'opacity-100' : 'opacity-0 pointer-events-none absolute'
          } transition-opacity duration-300`}
        >
          <div
            ref={hostRef}
            className={`st-book-shadow ${nightInvert ? 'pdf-night-paper' : ''}`}
          />
        </div>

        {!isMobile && status === 'ready' && (
          <button
            onClick={() => flipRef.current?.flipNext()}
            disabled={currentPage >= numPages}
            aria-label="Turn page forward"
            className="btn-press ml-2 lg:ml-6 w-11 h-11 rounded-full flex items-center justify-center text-ink/75 hover:text-ink hover:bg-pure/70 disabled:opacity-20 shrink-0 z-20"
          >
            <ChevronRight size={24} strokeWidth={1.5} />
          </button>
        )}
      </div>

      {/* Bottom Minimal Controls (Dots on Desktop, Scrubber on Mobile) */}
      {status === 'ready' && numPages > 0 && (!isMobile || mobileChrome) && (
        <footer
          className={`shrink-0 px-5 sm:px-10 flex items-center justify-between text-[11px] text-muted z-30 ${
            isMobile
              ? 'fixed bottom-0 inset-x-0 py-3 pb-[max(env(safe-area-inset-bottom),12px)] bg-pure/88 backdrop-blur-md border-t border-rule/40 flex-col gap-2'
              : 'h-14'
          }`}
        >
          {isMobile ? (
            <>
              <input
                type="range"
                min={1}
                max={numPages}
                value={currentPage}
                onChange={e => jumpToPage(Number(e.target.value))}
                aria-label="Page slider"
                className="w-full accent-[var(--color-accent)] h-1.5"
              />
              <div className="w-full flex items-center justify-between">
                <button
                  onClick={() => flipRef.current?.flipPrev()}
                  disabled={currentPage <= 1}
                  className="btn-press inline-flex items-center gap-1 text-ink font-medium disabled:opacity-30"
                >
                  <ChevronLeft size={14} /> Prev
                </button>
                <span className="tabular-nums">
                  Page <strong className="text-ink">{currentPage}</strong> / {numPages}
                </span>
                <button
                  onClick={() => flipRef.current?.flipNext()}
                  disabled={currentPage >= numPages}
                  className="btn-press inline-flex items-center gap-1 text-ink font-medium disabled:opacity-30"
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="hidden sm:flex items-center gap-2 min-w-[200px]">
                <span className="truncate uppercase tracking-[0.1em]">{book.author}</span>
              </div>

              <div className="flex items-center gap-2.5 mx-auto">
                {Array.from({ length: dotCount }, (_, i) => {
                  const target =
                    dotCount <= 1 ? 1 : Math.round((i / (dotCount - 1)) * (numPages - 1)) + 1;
                  const active = i === activeDot;
                  return (
                    <button
                      key={i}
                      onClick={() => jumpToPage(target)}
                      aria-label={`Go to page ${target}`}
                      className={`transition-all rounded-full ${
                        active
                          ? 'w-3.5 h-3.5 bg-primary'
                          : 'w-2.5 h-2.5 border border-ink/40 hover:border-ink bg-transparent'
                      }`}
                    />
                  );
                })}
              </div>

              <div className="min-w-[140px] text-right tabular-nums">
                Page <strong className="text-ink">{currentPage}</strong> / {numPages}
              </div>
            </>
          )}
        </footer>
      )}
    </div>
  );
}
