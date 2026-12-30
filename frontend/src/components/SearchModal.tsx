import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Search, ArrowRight, Loader2 } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../contexts/AppContext';

interface SearchResultItem {
  bookId: number;
  chapter: number;
  verse: number;
  reference: string;
  text: string;
  subText?: string;
}

export function SearchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { language, globalSearchQuery, setGlobalSearchQuery, jumpToVerse } = useApp();
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const q = globalSearchQuery.trim();
    if (q.length < 2) {
      setResults([]);
      setSearched(false);
      setError(null);
      return;
    }

    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      setSearched(true);
      try {
        if (language === 'te' || /[\u0C00-\u0C7F]/.test(q)) {
          const [teRes, enRes] = await Promise.all([
            api.searchTelugu(q, 30).catch(() => []),
            /[\u0C00-\u0C7F]/.test(q) ? Promise.resolve([]) : api.searchEnglish(q, 20).catch(() => [])
          ]);
          const merged: SearchResultItem[] = [
            ...teRes.map(r => ({
              bookId: r.bookId,
              chapter: r.chapter,
              verse: r.verse,
              reference: r.reference,
              text: r.teluguText,
              subText: r.teluguName
            })),
            ...enRes.map(r => ({
              bookId: r.bookId,
              chapter: r.chapter,
              verse: r.verse,
              reference: r.reference,
              text: r.kjvText || r.webText
            }))
          ];
          setResults(merged.slice(0, 40));
        } else {
          const enRes = await api.searchEnglish(q, 40);
          setResults(
            enRes.map(r => ({
              bookId: r.bookId,
              chapter: r.chapter,
              verse: r.verse,
              reference: r.reference,
              text: r.kjvText || r.webText
            }))
          );
        }
      } catch (err: any) {
        setError(err.message || 'Search failed.');
      } finally {
        setLoading(false);
      }
    }, 260);

    return () => window.clearTimeout(timer);
  }, [open, globalSearchQuery, language]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-ink/25 backdrop-blur-[2px] flex items-start justify-center pt-[8vh] px-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.985 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={e => e.stopPropagation()}
            className="w-full max-w-2xl bg-pure border border-rule rounded-2xl shadow-book overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 h-14 border-b border-rule">
              <Search size={18} className="text-muted shrink-0" />
              <input
                autoFocus
                type="text"
                value={globalSearchQuery}
                onChange={e => setGlobalSearchQuery(e.target.value)}
                placeholder={language === 'te' ? 'Search English or Telugu (e.g. devudu, love, ప్రేమ)…' : 'Search verses or words (e.g. shepherd, light, peace)…'}
                className="flex-1 bg-transparent text-[15px] text-ink placeholder:text-muted focus:outline-none"
              />
              <button
                onClick={onClose}
                aria-label="Close search"
                className="btn-press w-9 h-9 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-subtle"
              >
                <X size={18} />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-3">
              {loading && (
                <div className="py-12 flex items-center justify-center gap-2 text-sm text-muted">
                  <Loader2 size={16} className="animate-spin" />
                  <span>Searching scripture…</span>
                </div>
              )}

              {!loading && error && (
                <p className="py-8 text-center text-sm text-danger">{error}</p>
              )}

              {!loading && !error && !searched && (
                <div className="py-8 px-4 text-center">
                  <p className="text-sm text-muted">Type at least 2 letters to search all 66 books.</p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    {(language === 'te' ? ['devudu', 'prema', 'shaanthi', 'light'] : ['beginning', 'shepherd', 'peace', 'love']).map(term => (
                      <button
                        key={term}
                        onClick={() => setGlobalSearchQuery(term)}
                        className="btn-press px-3.5 py-1.5 rounded-full bg-subtle text-xs font-medium text-ink hover:bg-rule"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!loading && !error && searched && results.length === 0 && (
                <p className="py-10 text-center text-sm text-muted">No matching verses found.</p>
              )}

              {!loading && !error && results.length > 0 && (
                <div className="divide-y divide-rule/70">
                  {results.map(item => (
                    <button
                      key={`${item.bookId}-${item.chapter}-${item.verse}-${item.text.slice(0, 10)}`}
                      onClick={() => {
                        jumpToVerse(item.bookId, item.chapter, item.verse);
                        onClose();
                      }}
                      className="w-full text-left px-3 py-3 rounded-xl hover:bg-sheet transition-colors group flex items-start justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-accent mb-1">{item.reference}</p>
                        <p className="text-sm text-ink leading-relaxed font-scripture line-clamp-2">{item.text}</p>
                      </div>
                      <ArrowRight size={15} className="shrink-0 mt-1 text-muted opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
