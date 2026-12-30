import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X, Loader2, Book, Globe } from 'lucide-react';
import { bibleAPI } from '../api/bibleApi';

interface SearchResult {
    book: string;
    chapter: number;
    verse: number;
    englishText: string;
    teluguText?: string;
    hebrewText?: string;
    greekText?: string;
}

interface WordSearchProps {
    onVerseClick?: (book: string, chapter: number, verse: number) => void;
    isOpen: boolean;
    onClose: () => void;
    onOpen: () => void;
    onAdvancedSearch?: () => void;
}

const WordSearch: React.FC<WordSearchProps> = ({ onVerseClick, isOpen, onClose, onOpen, onAdvancedSearch }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [results, setResults] = useState<SearchResult[]>([]);
    const [loading, setLoading] = useState(false);
    const [searched, setSearched] = useState(false);

    const handleSearch = useCallback(async () => {
        if (!searchQuery.trim()) return;

        setLoading(true);
        setSearched(true);

        try {
            // Search both English and Telugu in parallel. `0` = no cap, return everything.
            const [englishVerses, teluguResults] = await Promise.all([
                bibleAPI.searchVerses(searchQuery, 0),
                bibleAPI.searchTeluguVerses(searchQuery, 1000) // Supports Roman transliteration
            ]);

            // Convert English API response to SearchResult format
            const englishResults: SearchResult[] = englishVerses.map(verse => ({
                book: verse.bookName,
                chapter: verse.chapter,
                verse: verse.verse,
                englishText: verse.kjvText || verse.webText,
                teluguText: undefined,
                hebrewText: verse.hebrewText || undefined,
                greekText: verse.greekText || undefined
            }));

            // Convert Telugu results (from Roman transliteration search)
            const teluguOnlyResults: SearchResult[] = teluguResults.map(result => ({
                book: result.englishName,
                chapter: result.chapter,
                verse: result.verse,
                englishText: '', // Will be fetched or shown empty
                teluguText: result.teluguText,
                hebrewText: undefined,
                greekText: undefined
            }));

            // Combine results, avoiding duplicates (prioritize results with Telugu text)
            const seenKeys = new Set<string>();
            const combinedResults: SearchResult[] = [];

            // Add Telugu results first (they have Telugu text)
            for (const result of teluguOnlyResults) {
                const key = `${result.book}-${result.chapter}-${result.verse}`;
                if (!seenKeys.has(key)) {
                    seenKeys.add(key);
                    combinedResults.push(result);
                }
            }

            // Add English results that weren't in Telugu results
            for (const result of englishResults) {
                const key = `${result.book}-${result.chapter}-${result.verse}`;
                if (!seenKeys.has(key)) {
                    seenKeys.add(key);
                    combinedResults.push(result);
                }
            }

            setResults(combinedResults);
        } catch (error) {
            console.error('Search failed:', error);
            setResults([]);
        } finally {
            setLoading(false);
        }
    }, [searchQuery]);

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            handleSearch();
        }
    };

    const highlightWord = (text: string, query: string) => {
        if (!query.trim()) return text;
        const regex = new RegExp(`(${query})`, 'gi');
        const parts = text.split(regex);
        return parts.map((part, i) =>
            regex.test(part) ? <mark key={i} className="bg-gold-500/30 text-gold-200 px-0.5 rounded">{part}</mark> : part
        );
    };

    return (
        <>
            {/* Search Button */}
            <button
                onClick={onOpen}
                className="fixed top-6 right-20 z-50 p-3 rounded-full bg-[#0a0a0a]/80 border border-gold-500/20 text-gold-400 hover:bg-gold-500/10 transition-colors backdrop-blur-md"
                title="Search Bible"
            >
                <Search size={20} />
            </button>

            {/* Search Modal */}
            <AnimatePresence>
                {isOpen && (
                    <>
                        {/* Backdrop */}
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={onClose}
                            className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm"
                        />

                        {/* Modal */}
                        <motion.div
                            initial={{ opacity: 0, y: -50, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -50, scale: 0.95 }}
                            className="fixed top-20 left-1/2 -translate-x-1/2 z-[70] w-full max-w-2xl mx-4"
                        >
                            <div className="bg-[#0a0a0a] border border-gold-500/20 rounded-2xl overflow-hidden shadow-2xl">
                                {/* Search Header */}
                                <div className="p-4 border-b border-gold-500/10">
                                    <div className="flex items-center gap-3">
                                        <Search size={20} className="text-gold-400" />
                                        <input
                                            type="text"
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            onKeyPress={handleKeyPress}
                                            placeholder="Search any word in the Bible..."
                                            className="flex-1 bg-transparent border-none outline-none text-lg text-crema-100 placeholder:text-slate-500"
                                            autoFocus
                                        />
                                        <button
                                            onClick={handleSearch}
                                            disabled={loading}
                                            className="px-4 py-2 bg-gold-500/20 text-gold-400 rounded-lg hover:bg-gold-500/30 transition-colors disabled:opacity-50"
                                        >
                                            {loading ? <Loader2 size={18} className="animate-spin" /> : 'Search'}
                                        </button>
                                        <button
                                            onClick={onClose}
                                            className="p-2 text-slate-400 hover:text-white transition-colors"
                                        >
                                            <X size={20} />
                                        </button>
                                    </div>
                                    <p className="text-xs text-slate-500 mt-2 flex items-center gap-2 justify-between">
                                        <span className="flex items-center gap-2">
                                            <Globe size={12} />
                                            Searches in English, Telugu, Hebrew, and Greek
                                        </span>
                                        <button
                                            onClick={onAdvancedSearch}
                                            className="text-gold-400 hover:text-white transition-colors underline decoration-gold-500/30 hover:decoration-gold-500"
                                        >
                                            Advanced Search
                                        </button>
                                    </p>
                                </div>

                                {/* Results */}
                                <div className="max-h-[60vh] overflow-y-auto">
                                    {loading ? (
                                        <div className="flex items-center justify-center py-12">
                                            <Loader2 size={32} className="text-gold-400 animate-spin" />
                                        </div>
                                    ) : results.length > 0 ? (
                                        <div className="divide-y divide-white/5">
                                            {/* Results count header */}
                                            <div className="p-4 bg-slate-800/50 border-b border-white/10 sticky top-0 z-10">
                                                <p className="text-sm text-gold-400">
                                                    Found <span className="font-semibold">{results.length.toLocaleString()}</span> verses matching "{searchQuery}"
                                                </p>
                                            </div>
                                            <ResultsList
                                                results={results}
                                                searchQuery={searchQuery}
                                                onPick={(result) => {
                                                    onVerseClick?.(result.book, result.chapter, result.verse);
                                                    onClose();
                                                }}
                                                highlight={highlightWord}
                                            />
                                        </div>
                                    ) : searched ? (
                                        <div className="py-12 text-center text-slate-400">
                                            <p>No results found for "{searchQuery}"</p>
                                            <p className="text-sm mt-2">Try different keywords</p>
                                        </div>
                                    ) : (
                                        <div className="py-12 text-center text-slate-500">
                                            <Search size={32} className="mx-auto mb-3 opacity-50" />
                                            <p>Enter a word to search the Bible</p>
                                            <p className="text-sm mt-2">Results will show in all languages</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </>
    );
};

export default WordSearch;

// Paginated results renderer. Starts at 40 and grows 40 at a time (button or scroll).
// Prevents DOM explosion on huge result sets while still "showing all".
interface ResultsListProps {
    results: SearchResult[];
    searchQuery: string;
    onPick: (r: SearchResult) => void;
    highlight: (text: string, q: string) => React.ReactNode;
}

const PAGE_SIZE = 40;

const ResultsList: React.FC<ResultsListProps> = ({ results, searchQuery, onPick, highlight }) => {
    const [visible, setVisible] = React.useState(PAGE_SIZE);
    const sentinelRef = React.useRef<HTMLDivElement | null>(null);

    // Reset visible window when the underlying results change (new search)
    React.useEffect(() => {
        setVisible(PAGE_SIZE);
    }, [results]);

    // Auto-load more when the sentinel scrolls into view
    React.useEffect(() => {
        const el = sentinelRef.current;
        if (!el) return;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) {
                    setVisible((v) => Math.min(v + PAGE_SIZE, results.length));
                }
            },
            { root: null, rootMargin: '200px' }
        );
        observer.observe(el);
        return () => observer.disconnect();
    }, [results.length]);

    const slice = results.slice(0, visible);
    const remaining = results.length - visible;

    return (
        <>
            {slice.map((result, i) => (
                <div
                    key={`${result.book}-${result.chapter}-${result.verse}-${i}`}
                    onClick={() => onPick(result)}
                    className="p-4 hover:bg-white/5 cursor-pointer transition-colors"
                >
                    <div className="flex items-center gap-2 mb-2">
                        <Book size={14} className="text-gold-500" />
                        <span className="text-gold-400 font-medium">
                            {result.book} {result.chapter}:{result.verse}
                        </span>
                    </div>

                    {result.englishText && (
                        <p className="text-crema-100 text-sm mb-2">
                            🇺🇸 {highlight(result.englishText, searchQuery)}
                        </p>
                    )}

                    {result.teluguText && (
                        <p className="text-slate-300 text-sm mb-2">
                            🇮🇳 {result.teluguText}
                        </p>
                    )}

                    {result.greekText && (
                        <p className="text-slate-400 text-sm italic">
                            🇬🇷 {result.greekText}
                        </p>
                    )}

                    {result.hebrewText && (
                        <p className="text-slate-400 text-sm text-right font-hebrew" dir="rtl">
                            🇮🇱 {result.hebrewText}
                        </p>
                    )}
                </div>
            ))}

            {remaining > 0 && (
                <div ref={sentinelRef} className="p-4 text-center border-t border-white/5">
                    <button
                        onClick={() => setVisible((v) => Math.min(v + PAGE_SIZE, results.length))}
                        className="px-4 py-2 text-sm text-gold-400 hover:text-gold-300 hover:bg-gold-500/10 rounded-lg transition-colors"
                    >
                        Load {Math.min(PAGE_SIZE, remaining)} more ({remaining.toLocaleString()} remaining)
                    </button>
                </div>
            )}
        </>
    );
};
