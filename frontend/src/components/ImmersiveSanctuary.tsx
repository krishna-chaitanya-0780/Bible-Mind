import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    ChevronLeft, ChevronRight, ChevronDown, X, Settings, Sparkles, 
    Calendar, Volume2, VolumeX, Search, Trash2, 
    Save, AlertCircle, Loader2, ExternalLink, Book
} from 'lucide-react';
import { bibleAPI, BibleVerse, CrossReference } from '../api/bibleApi';
import { useSettings } from '../contexts/SettingsContext';
import { useBible } from '../contexts/BibleContext';
import { useWordDictionary, WordMeaning } from '../hooks/useWordDictionary';
import KidsStoriesView from './KidsStoriesView';

// Soundscape audio clips (royalty-free chill ambient loops)
const AMBIENT_SOUNDS = [
    { id: 'chimes', name: '🎐 Celestial Chimes', url: 'https://assets.mixkit.co/active_storage/sfx/2568/2568-84.wav' },
    { id: 'rain', name: '🌧️ Gentle Rain', url: 'https://assets.mixkit.co/active_storage/sfx/2448/2448-84.wav' },
    { id: 'wind', name: '🍃 Forest Breeze', url: 'https://assets.mixkit.co/active_storage/sfx/1188/1188-84.wav' }
];

interface BiblicalItem {
    name: string;
    hebrew?: string;
    greek?: string;
    meaning: string;
    telugu: string;
    origin: string;
    strongsRef: string;
    references: string[];
    category: string;
}

interface localNote {
    id: string;
    text: string;
    verseRef?: string;
    createdAt: string;
}

export default function ImmersiveSanctuary() {
    const {
        currentBook: selectedBook,
        currentChapter: selectedChapter,
        books,
        setBook: setSelectedBook,
        setChapter: setSelectedChapter
    } = useBible();

    const { fontSize, fontFamily, setIsSettingsOpen } = useSettings();
    const { lookupWord } = useWordDictionary();

    // State Variables
    const [verses, setVerses] = useState<BibleVerse[]>([]);
    const [teluguVerses, setTeluguVerses] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    
    // Panels & Sidebar toggles
    const [leftPanelOpen, setLeftPanelOpen] = useState(true);
    const [rightPanelOpen, setRightPanelOpen] = useState(true);
    const [activeLeftTab, setActiveLeftTab] = useState<'notes' | 'library'>('notes');
    const [activeRightTab, setActiveRightTab] = useState<'study' | 'word'>('study');
    
    // Mobile Navigation (when screen is small)
    const [mobileTab, setMobileTab] = useState<'reader' | 'study' | 'library' | 'notes'>('reader');

    // Immersive Bible Reader view options
    const [selectedVersion, setSelectedVersion] = useState<'english' | 'telugu' | 'parallel' | 'hebrew'>('telugu');
    const [showBookSelector, setShowBookSelector] = useState(false);
    const [showChapterSelector, setShowChapterSelector] = useState(false);
    const [testamentFilter, setTestamentFilter] = useState<'old' | 'new'>('old');

    // Inline Word & Cross-reference Selection
    const [selectedVerseForRefs, setSelectedVerseForRefs] = useState<BibleVerse | null>(null);
    const [crossRefs, setCrossRefs] = useState<Array<CrossReference & { text?: string }>>([]);
    const [loadingCrossRefs, setLoadingCrossRefs] = useState(false);
    
    const [selectedWord, setSelectedWord] = useState<WordMeaning | null>(null);
    // Inline Word state

    // Search
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<BibleVerse[]>([]);
    const [teluguSearchResults, setTeluguSearchResults] = useState<any[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [showSearchResults, setShowSearchResults] = useState(false);

    // Soundscape
    const [playingSound, setPlayingSound] = useState<string | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    // Daily Verse
    const [dailyVerse, setDailyVerse] = useState<{ text: string; ref: string } | null>(null);

    // Keepsake Notes
    const [notes, setNotes] = useState<localNote[]>([]);
    const [newNoteText, setNewNoteText] = useState('');
    const [savingNote, setSavingNote] = useState(false);

    // Divine Library Lists
    const [libraryTab, setLibraryTab] = useState<'names' | 'places' | 'kidsstories'>('names');
    const [libraryNames, setLibraryNames] = useState<BiblicalItem[]>([]);
    const [libraryPlaces, setLibraryPlaces] = useState<BiblicalItem[]>([]);
    const [loadingLib, setLoadingLib] = useState(false);
    const [selectedLibItem, setSelectedLibItem] = useState<BiblicalItem | null>(null);

    // AI Study
    const [aiTopic, setAiTopic] = useState('');
    const [aiLoading, setAiLoading] = useState(false);
    const [aiResult, setAiResult] = useState<string | null>(null);
    const [aiError, setAiError] = useState<string | null>(null);

    // Load initial context, daily verse, keepsakes & reference libraries
    useEffect(() => {
        // Load Daily Verse
        fetch(`${bibleAPI.baseUrl}/daily-verse`)
            .then(res => res.json())
            .then(data => {
                if (data.success && data.data) {
                    setDailyVerse(data.data.verse);
                }
            })
            .catch(() => {
                setDailyVerse({
                    text: "Be still, and know that I am God.",
                    ref: "Psalm 46:10"
                });
            });

        // Load keepsake notes
        const savedNotes = localStorage.getItem('bible-mind-keepsake-notes');
        if (savedNotes) {
            setNotes(JSON.parse(savedNotes));
        } else {
            setNotes([
                {
                    id: 'welcome',
                    text: "Welcome to your Ethereal Sanctuary. Save your highlights, revelations, and lessons right here.",
                    createdAt: new Date().toLocaleDateString(),
                    verseRef: "Introduction"
                }
            ]);
        }

        // Load Divine Library
        setLoadingLib(true);
        Promise.all([
            fetch('/data/biblical_names.json').then(r => r.ok ? r.json() : []),
            fetch('/data/biblical_places.json').then(r => r.ok ? r.json() : [])
        ])
        .then(([names, places]) => {
            setLibraryNames(names);
            setLibraryPlaces(places);
        })
        .catch(err => console.error("Failed to load Divine Library:", err))
        .finally(() => setLoadingLib(false));
    }, []);

    // Load verses when book/chapter changes
    useEffect(() => {
        if (selectedBook && selectedChapter) {
            setLoading(true);
            setSelectedVerseForRefs(null);

            // Load English/Original Verses
            bibleAPI.getChapter(selectedBook.bookId, selectedChapter)
                .then(data => {
                    if (data && 'verses' in data) {
                        setVerses((data as any).verses);
                    } else if (Array.isArray(data)) {
                        setVerses(data);
                    }
                })
                .catch(err => console.error('Failed to load verses:', err))
                .finally(() => setLoading(false));

            // Load Telugu Verses
            bibleAPI.getTeluguChapter(selectedBook.bookId, selectedChapter)
                .then(data => {
                    if (data && data.verses) setTeluguVerses(data.verses);
                })
                .catch(err => console.error('Failed to load Telugu verses:', err));
        }
    }, [selectedBook, selectedChapter]);

    // Handle Search - Now supports Telugu transliteration
    const handleSearch = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!searchQuery.trim()) return;

        setIsSearching(true);
        setShowSearchResults(true);
        try {
            const [englishResults, teluguResults] = await Promise.all([
                bibleAPI.searchVerses(searchQuery),
                bibleAPI.searchTeluguVerses(searchQuery)
            ]);
            setSearchResults(englishResults || []);
            setTeluguSearchResults(teluguResults || []);
        } catch (error) {
            console.error("Search failed", error);
        } finally {
            setIsSearching(false);
        }
    };

    // Load cross references when selected
    useEffect(() => {
        const loadCrossReferences = async () => {
            if (!selectedVerseForRefs) return;

            setLoadingCrossRefs(true);
            setCrossRefs([]);
            try {
                const resp = await bibleAPI.getCrossReferences(
                    selectedVerseForRefs.bookId,
                    selectedVerseForRefs.chapter,
                    selectedVerseForRefs.verse,
                    100
                );

                const refs = resp.crossReferences || [];
                const refsWithText = await Promise.all(refs.map(async (r) => {
                    try {
                        if (selectedVersion === 'telugu' || selectedVersion === 'parallel') {
                            const tv = await bibleAPI.getTeluguVerse(r.bookId, r.chapter, r.verse);
                            return { ...r, text: tv.teluguText };
                        }
                        const v = await bibleAPI.getVerse(r.bookId, r.chapter, r.verse);
                        return { ...r, text: v.kjvText || v.webText };
                    } catch {
                        return { ...r };
                    }
                }));

                setCrossRefs(refsWithText);
            } catch (e) {
                console.error('Failed to load cross references:', e);
            } finally {
                setLoadingCrossRefs(false);
            }
        };

        loadCrossReferences();
    }, [selectedVerseForRefs, selectedVersion]);

    // Format primary verses
    const getTeluguText = (verseNum: number) => {
        const tVerse = teluguVerses.find(v => v.verse === verseNum);
        return tVerse ? tVerse.teluguText : 'Telugu loading...';
    };

    const getPrimaryText = (verse: BibleVerse) => {
        switch (selectedVersion) {
            case 'english': return verse.kjvText || verse.webText;
            case 'telugu': return getTeluguText(verse.verse);
            case 'hebrew': return verse.bookId <= 39 ? verse.hebrewText : verse.greekText;
            default: return getTeluguText(verse.verse);
        }
    };

    // Words lookup click
    const handleWordClick = useCallback((word: string, event: React.MouseEvent) => {
        event.stopPropagation();
        const meaning = lookupWord(word);
        
        if (meaning) {
            setSelectedWord(meaning);
            setActiveRightTab('word');
            setRightPanelOpen(true);
            setMobileTab('study'); // Switch mobile tab
        } else {
            // Fallback word meaning if not found offline
            setSelectedWord({
                strongsNumber: selectedBook && selectedBook.bookId <= 39 ? 'H0000' : 'G0000',
                originalWord: word,
                englishMeaning: 'Detailed translation lookup offline.',
                teluguWord: 'అర్థం శోధన',
                teluguMeaning: 'ఈ పదం కోసం తెలుగు నిఘంటువు శోధన అందుబాటులో లేదు.',
                language: selectedBook && selectedBook.bookId <= 39 ? 'Hebrew' : 'Greek',
                testament: selectedBook && selectedBook.bookId <= 39 ? 'Old Testament' : 'New Testament'
            });
            setActiveRightTab('word');
            setRightPanelOpen(true);
            setMobileTab('study');
        }
    }, [lookupWord, selectedBook]);

    // Keepsake Notes Actions
    const addNote = () => {
        if (!newNoteText.trim()) return;
        setSavingNote(true);

        const newNote: localNote = {
            id: Date.now().toString(),
            text: newNoteText,
            createdAt: new Date().toLocaleDateString(),
            verseRef: selectedBook ? `${selectedBook.bookName} ${selectedChapter}` : 'Sanctuary reflection'
        };

        const updated = [newNote, ...notes];
        setNotes(updated);
        localStorage.setItem('bible-mind-keepsake-notes', JSON.stringify(updated));
        setNewNoteText('');
        setSavingNote(false);
    };

    const deleteNote = (id: string) => {
        const updated = notes.filter(n => n.id !== id);
        setNotes(updated);
        localStorage.setItem('bible-mind-keepsake-notes', JSON.stringify(updated));
    };

    // AI Study Call
    const generateAiStudy = async (topicStr: string) => {
        if (!topicStr.trim()) return;
        setAiLoading(true);
        setAiError(null);
        setAiResult(null);

        try {
            const res = await fetch(`${bibleAPI.baseUrl}/ai-study`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    topic: topicStr.trim(),
                    userName: localStorage.getItem('bible-mind-user') ? JSON.parse(localStorage.getItem('bible-mind-user') || '{}').name : 'Seeker'
                })
            });

            if (!res.ok) {
                throw new Error("Could not connect to generative assistant.");
            }

            const data = await res.json();
            if (data.success && (data.study || data.data)) {
                setAiResult(data.study || data.data);
            } else {
                throw new Error(data.error || "Failed to generate Bible Study.");
            }
        } catch (err: any) {
            setAiError(err.message || "An unexpected error occurred.");
        } finally {
            setAiLoading(false);
        }
    };

    // Soundscape controller
    const handleToggleSound = (soundId: string) => {
        if (playingSound === soundId) {
            if (audioRef.current) {
                audioRef.current.pause();
            }
            setPlayingSound(null);
        } else {
            if (audioRef.current) {
                audioRef.current.pause();
            }
            const sound = AMBIENT_SOUNDS.find(s => s.id === soundId);
            if (sound) {
                const audio = new Audio(sound.url);
                audio.loop = true;
                audio.play().catch(e => console.log("Audio play blocked:", e));
                audioRef.current = audio;
                setPlayingSound(soundId);
            }
        }
    };

    // Cleanup sound on unmount
    useEffect(() => {
        return () => {
            if (audioRef.current) {
                audioRef.current.pause();
            }
        };
    }, []);

    // Get color for Divine Library entries
    const getCategoryColor = (cat: string) => {
        const c: Record<string, string> = {
            'Patriarch': 'bg-amber-500/20 text-amber-300 border-amber-500/30',
            'Matriarch': 'bg-rose-500/20 text-rose-300 border-rose-500/30',
            'Prophet': 'bg-purple-500/20 text-purple-300 border-purple-500/30',
            'Apostle': 'bg-blue-500/20 text-blue-300 border-blue-500/30',
            'King': 'bg-gold-500/20 text-gold-300 border-gold-500/30',
            'Messiah': 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
            'Holy City': 'bg-gold-500/20 text-gold-300 border-gold-500/30',
            'Region': 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
            'Mountain': 'bg-amber-500/20 text-amber-300 border-amber-500/30',
            'River': 'bg-blue-500/20 text-blue-300 border-blue-500/30',
            'City': 'bg-purple-500/20 text-purple-300 border-purple-500/30',
            'Nation': 'bg-orange-500/20 text-orange-300 border-orange-500/30',
        };
        return c[cat] || 'bg-slate-500/20 text-slate-300 border-slate-500/30';
    };

    const getFontSizeClass = () => {
        switch (fontSize) {
            case 'small': return 'text-base';
            case 'large': return 'text-2xl';
            case 'extra-large': return 'text-3xl';
            default: return 'text-xl';
        }
    };

    const navigateToVerseRef = (refStr: string) => {
        // e.g. "Genesis 1:1"
        const match = refStr.match(/^([\w\s]+)\s+(\d+):(\d+)$/);
        if (match) {
            const [, bookName, chapter] = match;
            const book = books.find(b => b.bookName.toLowerCase() === bookName.toLowerCase() || b.shortName.toLowerCase() === bookName.toLowerCase());
            if (book) {
                setSelectedBook(book);
                setSelectedChapter(parseInt(chapter));
                setMobileTab('reader'); // Make sure reader is active
            }
        }
    };

    return (
        <div className={`w-full max-w-[1600px] mx-auto px-1 md:px-4 py-4 min-h-[85vh] flex flex-col font-${fontFamily} text-crema-50 selection:bg-gold-500/30`}>
            
            {/* Topserene Bar: Controls for Serenity & Atmospheric Soundscapes */}
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-3xl bg-[#09090b]/40 backdrop-blur-xl border border-white/5 shadow-lg mb-6 relative overflow-hidden">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gold-500/10 border border-gold-500/20 flex items-center justify-center">
                        <Sparkles className="w-5 h-5 text-gold-400 animate-pulse" />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold font-main text-gold-200">Ethereal Sanctuary</h2>
                        <p className="text-xs text-slate-400 tracking-wide">A unified space of quiet contemplation</p>
                    </div>
                </div>

                {/* Atmosphere Sounds */}
                <div className="flex items-center gap-2 overflow-x-auto py-1">
                    <span className="text-xs text-slate-500 hidden sm:inline mr-2">Atmosphere:</span>
                    {AMBIENT_SOUNDS.map(sound => {
                        const isPlay = playingSound === sound.id;
                        return (
                            <button
                                key={sound.id}
                                onClick={() => handleToggleSound(sound.id)}
                                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all flex items-center gap-1.5 ${
                                    isPlay 
                                    ? 'bg-gold-500/20 text-gold-300 border-gold-500/40 animate-pulse' 
                                    : 'bg-white/5 text-slate-400 border-white/5 hover:bg-white/10'
                                }`}
                            >
                                {isPlay ? <Volume2 size={12} className="animate-bounce" /> : <VolumeX size={12} />}
                                {sound.name}
                            </button>
                        );
                    })}
                </div>

                {/* Theme & Search */}
                <div className="flex items-center gap-2">
                    <button 
                        onClick={() => setIsSettingsOpen(true)}
                        className="p-2 bg-white/5 hover:bg-white/10 rounded-xl border border-white/5 text-slate-400 transition-colors"
                        title="Appearance Settings"
                    >
                        <Settings className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {/* Desktop Unified Grid (3 columns) / Mobile view toggled by bottom tab buttons */}
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                
                {/* 1. Left Sidebar: CONTEMPLATION & REFERENCE LEDGER */}
                <AnimatePresence mode="wait">
                    {leftPanelOpen && (
                        <motion.div 
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            className="lg:col-span-3 flex flex-col gap-6 hidden lg:flex"
                        >
                            {/* Floating Daily Verse Card */}
                            {dailyVerse && (
                                <div className="p-5 rounded-3xl bg-[#09090b]/50 backdrop-blur-xl border border-gold-500/20 shadow-xl relative group overflow-hidden">
                                    <div className="absolute top-0 right-0 w-24 h-24 bg-gold-500/5 rounded-full blur-2xl pointer-events-none" />
                                    <div className="flex items-center gap-2 mb-3">
                                        <Calendar className="w-4 h-4 text-gold-400" />
                                        <span className="text-[11px] uppercase tracking-widest text-gold-300 font-bold">Daily Revelation</span>
                                    </div>
                                    <p className="text-sm text-crema-200 italic font-serif leading-relaxed mb-3">
                                        "{dailyVerse.text}"
                                    </p>
                                    <button 
                                        onClick={() => navigateToVerseRef(dailyVerse.ref)}
                                        className="text-xs text-gold-400 font-bold hover:underline text-left block"
                                    >
                                        — {dailyVerse.ref}
                                    </button>
                                </div>
                            )}

                            {/* Sidebar Tab Options */}
                            <div className="flex-1 flex flex-col rounded-3xl bg-[#09090b]/50 backdrop-blur-xl border border-white/5 overflow-hidden">
                                <div className="p-3 border-b border-white/5 bg-white/5 flex gap-2">
                                    <button
                                        onClick={() => setActiveLeftTab('notes')}
                                        className={`flex-1 py-2 rounded-xl text-xs font-semibold tracking-wide transition-all ${
                                            activeLeftTab === 'notes' 
                                            ? 'bg-gold-500/20 text-gold-300 border border-gold-500/30' 
                                            : 'text-slate-400 hover:text-white'
                                        }`}
                                    >
                                        📝 Keepsakes
                                    </button>
                                    <button
                                        onClick={() => setActiveLeftTab('library')}
                                        className={`flex-1 py-2 rounded-xl text-xs font-semibold tracking-wide transition-all ${
                                            activeLeftTab === 'library' 
                                            ? 'bg-gold-500/20 text-gold-300 border border-gold-500/30' 
                                            : 'text-slate-400 hover:text-white'
                                        }`}
                                    >
                                        🏛️ Reference Library
                                    </button>
                                </div>

                                <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
                                    {/* Tabs content: Keepsakes */}
                                    {activeLeftTab === 'notes' && (
                                        <div className="space-y-4">
                                            <div className="space-y-2">
                                                <span className="text-xs text-slate-500 uppercase tracking-widest block font-medium">Add Quick Reflection</span>
                                                <div className="relative">
                                                    <textarea
                                                        value={newNoteText}
                                                        onChange={(e) => setNewNoteText(e.target.value)}
                                                        placeholder="Capture your spiritual lessons here..."
                                                        className="w-full min-h-[90px] p-3 rounded-xl bg-white/5 border border-white/10 text-sm focus:outline-none focus:border-gold-500/50 resize-none font-serif text-crema-200"
                                                    />
                                                    <button 
                                                        onClick={addNote}
                                                        disabled={savingNote || !newNoteText.trim()}
                                                        className="absolute bottom-3 right-3 p-2 rounded-lg bg-gold-500/20 hover:bg-gold-500 text-gold-400 hover:text-black transition-all disabled:opacity-30 disabled:hover:bg-gold-500/20"
                                                    >
                                                        {savingNote ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="space-y-3 pt-2">
                                                <span className="text-xs text-slate-500 uppercase tracking-widest block font-medium">Kept Notes ({notes.length})</span>
                                                {notes.map(note => (
                                                    <div key={note.id} className="p-4 rounded-2xl bg-white/5 border border-white/5 hover:border-gold-500/20 transition-all flex flex-col justify-between group">
                                                        {note.verseRef && (
                                                            <div className="text-[10px] text-gold-400 font-mono tracking-wider mb-2">{note.verseRef}</div>
                                                        )}
                                                        <p className="text-sm text-crema-100 font-serif leading-relaxed mb-4 whitespace-pre-line">
                                                            {note.text}
                                                        </p>
                                                        <div className="flex items-center justify-between opacity-30 group-hover:opacity-100 transition-opacity">
                                                            <span className="text-[9px] font-mono">{note.createdAt}</span>
                                                            <button 
                                                                onClick={() => deleteNote(note.id)}
                                                                className="text-red-400 hover:text-red-300 p-1 hover:bg-red-500/10 rounded"
                                                            >
                                                                <Trash2 size={12} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Tabs content: Reference Library (Names, Places, Kids Stories) */}
                                    {activeLeftTab === 'library' && (
                                        <div className="space-y-4">
                                            <div className="grid grid-cols-3 gap-1 p-1 bg-white/5 rounded-xl text-center">
                                                {(['names', 'places', 'kidsstories'] as const).map(tab => (
                                                    <button
                                                        key={tab}
                                                        onClick={() => { setLibraryTab(tab); setSelectedLibItem(null); }}
                                                        className={`py-1.5 rounded-lg text-[10px] font-semibold uppercase tracking-wider transition-all ${
                                                            libraryTab === tab 
                                                            ? 'bg-gold-500/20 text-gold-300' 
                                                            : 'text-slate-500 hover:text-slate-300'
                                                        }`}
                                                    >
                                                        {tab === 'kidsstories' ? 'Stories' : tab}
                                                    </button>
                                                ))}
                                            </div>

                                            {loadingLib ? (
                                                <div className="flex justify-center py-10"><Loader2 className="animate-spin text-gold-500" /></div>
                                            ) : libraryTab === 'kidsstories' ? (
                                                <div className="space-y-2">
                                                    <KidsStoriesView />
                                                </div>
                                            ) : (
                                                <div className="space-y-2">
                                                    {selectedLibItem ? (
                                                        <div className="p-4 rounded-2xl bg-white/5 border border-gold-500/20 animate-fade-in">
                                                            <button 
                                                                onClick={() => setSelectedLibItem(null)}
                                                                className="text-xs text-gold-400 font-medium mb-3 hover:underline flex items-center gap-1"
                                                            >
                                                                ← Back to list
                                                            </button>
                                                            <div className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] border mb-2 font-semibold ${getCategoryColor(selectedLibItem.category)}`}>
                                                                {selectedLibItem.category}
                                                            </div>
                                                            <h4 className="text-xl font-bold text-white mb-1">{selectedLibItem.name}</h4>
                                                            {selectedLibItem.hebrew && <p className="text-2xl text-amber-300 font-serif text-right" dir="rtl">{selectedLibItem.hebrew}</p>}
                                                            {selectedLibItem.greek && <p className="text-lg text-blue-300 font-serif">{selectedLibItem.greek}</p>}
                                                            
                                                            <div className="space-y-3 mt-4 text-sm border-t border-white/5 pt-3">
                                                                <div>
                                                                    <span className="text-[10px] uppercase text-slate-500 tracking-wider font-bold block mb-1">Telugu Meaning</span>
                                                                    <p className="text-emerald-300 font-telugu">{selectedLibItem.telugu}</p>
                                                                </div>
                                                                <div>
                                                                    <span className="text-[10px] uppercase text-slate-500 tracking-wider font-bold block mb-1">English Meaning</span>
                                                                    <p className="text-crema-200">{selectedLibItem.meaning}</p>
                                                                </div>
                                                                <div>
                                                                    <span className="text-[10px] uppercase text-slate-500 tracking-wider font-bold block mb-1">Bible Reference</span>
                                                                    <div className="flex flex-wrap gap-1.5 mt-1">
                                                                        {selectedLibItem.references.map(ref => (
                                                                            <button 
                                                                                key={ref}
                                                                                onClick={() => navigateToVerseRef(ref)}
                                                                                className="px-2 py-1 bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 border border-blue-500/20 hover:border-blue-500/40 rounded-lg text-xs flex items-center gap-1 font-mono transition-colors"
                                                                            >
                                                                                {ref} <ExternalLink size={10} />
                                                                            </button>
                                                                        ))}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <div className="space-y-1">
                                                            {(libraryTab === 'names' ? libraryNames : libraryPlaces).map(item => (
                                                                <button
                                                                    key={item.name}
                                                                    onClick={() => setSelectedLibItem(item)}
                                                                    className="w-full text-left p-3 rounded-xl bg-white/5 hover:bg-white/10 transition-colors border border-transparent hover:border-gold-500/10 flex items-center justify-between"
                                                                >
                                                                    <div>
                                                                        <span className="text-sm font-bold text-white block">{item.name}</span>
                                                                        <span className="text-xs text-slate-400 line-clamp-1">{item.meaning}</span>
                                                                    </div>
                                                                    <span className="text-xs text-gold-500">View</span>
                                                                </button>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* 2. Middle Panel: IMMERSIVE PARALLEL SCRIPTURE READER */}
                <div className={`col-span-1 lg:col-span-12 ${
                    leftPanelOpen && rightPanelOpen ? 'lg:col-span-6' : 
                    leftPanelOpen || rightPanelOpen ? 'lg:col-span-9' : 'lg:col-span-12'
                } flex flex-col gap-4 rounded-3xl bg-[#09090b]/35 backdrop-blur-xl border border-white/5 overflow-hidden shadow-2xl p-2 md:p-6 transition-all`}>
                    
                    {/* Compact Reader Toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/5 relative z-30">
                        <div className="flex flex-wrap items-center gap-1 sm:gap-2">
                            {/* Collapse Panels Toggle buttons (Desktop) */}
                            <button
                                onClick={() => setLeftPanelOpen(!leftPanelOpen)}
                                className="hidden lg:inline-block px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-xl text-xs text-slate-400 hover:text-white border border-white/5 transition-all"
                            >
                                {leftPanelOpen ? '⬅ Collapse Left' : '➡ Expand Left'}
                            </button>
                            
                            {/* Book selector */}
                            <button
                                onClick={() => setShowBookSelector(true)}
                                className="flex items-center gap-1.5 px-3 py-2 bg-white/5 hover:bg-white/10 rounded-xl text-crema-100 text-sm font-semibold border border-white/5 transition-all"
                            >
                                <span>📖 {selectedBook?.bookName || 'Book'}</span>
                                <ChevronDown size={12} className="opacity-50" />
                            </button>

                            {/* Chapter Selector */}
                            <button
                                onClick={() => setShowChapterSelector(true)}
                                className="flex items-center gap-1.5 px-3 py-2 bg-white/5 hover:bg-white/10 rounded-xl text-crema-100 text-sm font-semibold border border-white/5 transition-all"
                            >
                                <span>Chapter {selectedChapter}</span>
                                <ChevronDown size={12} className="opacity-50" />
                            </button>
                        </div>

                        {/* Immersive Comparison select tab */}
                        <div className="flex items-center gap-2 bg-white/5 p-1 rounded-xl border border-white/5">
                            {(['telugu', 'english', 'parallel', 'hebrew'] as const).map(version => (
                                <button
                                    key={version}
                                    onClick={() => setSelectedVersion(version)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                                        selectedVersion === version 
                                        ? 'bg-gold-500/20 text-gold-300' 
                                        : 'text-slate-500 hover:text-slate-300'
                                    }`}
                                >
                                    {version === 'parallel' ? 'Parallel' : version.toUpperCase()}
                                </button>
                            ))}
                        </div>

                        {/* Collapsing Right Panel button */}
                        <button
                            onClick={() => setRightPanelOpen(!rightPanelOpen)}
                            className="hidden lg:inline-block px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-xl text-xs text-slate-400 hover:text-white border border-white/5 transition-all"
                        >
                            {rightPanelOpen ? 'Expand Center ➡' : '⬅ Expand Right'}
                        </button>
                    </div>

                    {/* Quick navigation arrows */}
                    <div className="flex justify-between items-center py-2 bg-white/5 rounded-2xl px-4 mt-2">
                        <button 
                            onClick={() => {
                                if (selectedChapter > 1) {
                                    setSelectedChapter(selectedChapter - 1);
                                } else {
                                    const index = books.findIndex(b => b.bookId === selectedBook?.bookId);
                                    if (index > 0) {
                                        setSelectedBook(books[index - 1]);
                                        setSelectedChapter(books[index - 1].chapterCount);
                                    }
                                }
                            }}
                            className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-all font-semibold"
                        >
                            <ChevronLeft size={16} /> Prev Chapter
                        </button>

                        <span className="text-xs uppercase tracking-widest text-gold-400 font-bold font-main">
                            {selectedBook?.bookName} {selectedChapter}
                        </span>

                        <button 
                            onClick={() => {
                                if (selectedBook && selectedChapter < selectedBook.chapterCount) {
                                    setSelectedChapter(selectedChapter + 1);
                                } else {
                                    const index = books.findIndex(b => b.bookId === selectedBook?.bookId);
                                    if (index < books.length - 1) {
                                        setSelectedBook(books[index + 1]);
                                        setSelectedChapter(1);
                                    }
                                }
                            }}
                            className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-all font-semibold"
                        >
                            Next Chapter <ChevronRight size={16} />
                        </button>
                    </div>

                    {/* Inline Search Panel */}
                    <div className="mt-4">
                        <form onSubmit={handleSearch} className="relative max-w-xl mx-auto group">
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search scripture keywords or transliterated Telugu (e.g. devudu, yesu, prema)..."
                                className="w-full bg-white/5 border border-white/10 rounded-2xl py-3.5 pl-5 pr-12 text-sm text-crema-50 placeholder:text-slate-600 focus:outline-none focus:border-gold-500/50 transition-all font-sans"
                            />
                            <button type="submit" className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 group-hover:text-gold-500 transition-colors">
                                <Search size={18} />
                            </button>
                        </form>
                    </div>

                    {/* Active Chapter Reading Pane */}
                    <div className="flex-1 overflow-y-auto py-6 px-2 custom-scrollbar min-h-[50vh] max-h-[70vh]">
                        {loading ? (
                            <div className="flex flex-col items-center justify-center py-20 gap-3">
                                <Loader2 className="w-10 h-10 animate-spin text-gold-500" />
                                <span className="text-sm text-slate-500 animate-pulse">Gathering original sacred text...</span>
                            </div>
                        ) : verses.length === 0 ? (
                            <div className="text-center py-20 text-slate-500 italic">No verses found. Check connection or reload.</div>
                        ) : (
                            <div className="space-y-6">
                                {verses.map(verse => {
                                    const hasRefs = selectedVerseForRefs?.id === verse.id;
                                    return (
                                        <div 
                                            key={verse.id}
                                            className="group relative p-3 rounded-2xl border border-transparent hover:bg-white/5 hover:border-white/5 transition-all"
                                        >
                                            {/* Verse Number & Parallel Column Split */}
                                            <div className="flex gap-4 items-start">
                                                <div className="text-xs font-mono text-gold-400/50 font-bold select-none pt-2 w-8 text-right shrink-0">
                                                    {verse.verse}
                                                </div>

                                                <div className="flex-1">
                                                    {/* Parallel multi-lingual column split */}
                                                    {selectedVersion === 'parallel' ? (
                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                            <div className="p-3 bg-emerald-500/5 border border-emerald-500/10 rounded-xl">
                                                                <span className="text-[9px] uppercase tracking-widest text-emerald-400 font-bold block mb-1">🇮🇳 Telugu Translation</span>
                                                                <p className={`${getFontSizeClass()} text-emerald-100 font-serif leading-relaxed font-telugu`}>
                                                                    {getTeluguText(verse.verse)}
                                                                </p>
                                                            </div>
                                                            <div className="p-3 bg-white/5 border border-white/5 rounded-xl">
                                                                <span className="text-[9px] uppercase tracking-widest text-gold-400 font-bold block mb-1">🇺🇸 English Translation</span>
                                                                <p className={`${getFontSizeClass()} text-crema-200 font-serif leading-relaxed`}>
                                                                    {verse.kjvText || verse.webText}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    ) : selectedVersion === 'hebrew' && (verse.hebrewText || verse.greekText) ? (
                                                        // Clickable original language word breakdown
                                                        <div 
                                                            className={`${getFontSizeClass()} text-crema-200 leading-relaxed font-serif flex flex-wrap gap-1.5`}
                                                            dir={verse.bookId <= 39 ? 'rtl' : 'ltr'}
                                                        >
                                                            {(verse.bookId <= 39 ? verse.hebrewText : verse.greekText).split(/\s+/).map((word, idx) => (
                                                                <span
                                                                    key={idx}
                                                                    onClick={(e) => handleWordClick(word, e)}
                                                                    className="px-1 rounded border border-transparent hover:bg-gold-500/20 hover:border-gold-500/40 hover:text-gold-300 cursor-pointer select-none transition-all"
                                                                    title="Lookup original word"
                                                                >
                                                                    {word}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        // Default single translation display
                                                        <p className={`${getFontSizeClass()} text-crema-100 font-serif leading-relaxed`}>
                                                            {getPrimaryText(verse)}
                                                        </p>
                                                    )}

                                                    {/* Expansion cross references block */}
                                                    <AnimatePresence>
                                                        {hasRefs && (
                                                            <motion.div
                                                                initial={{ opacity: 0, height: 0 }}
                                                                animate={{ opacity: 1, height: 'auto' }}
                                                                exit={{ opacity: 0, height: 0 }}
                                                                className="mt-4 p-4 rounded-2xl bg-[#09090b]/80 border border-white/10 overflow-hidden text-left"
                                                            >
                                                                <div className="flex items-center justify-between pb-3 border-b border-white/5 mb-3">
                                                                    <span className="text-xs uppercase tracking-widest text-gold-400 font-bold flex items-center gap-1.5">
                                                                        <Book size={12} /> Cross References ({crossRefs.length})
                                                                    </span>
                                                                    <button
                                                                        onClick={() => setSelectedVerseForRefs(null)}
                                                                        className="text-xs text-slate-500 hover:text-slate-300 font-medium"
                                                                    >
                                                                        Close refs
                                                                    </button>
                                                                </div>

                                                                {loadingCrossRefs ? (
                                                                    <div className="flex justify-center py-6"><Loader2 className="animate-spin text-gold-400" size={20} /></div>
                                                                ) : crossRefs.length > 0 ? (
                                                                    <div className="grid grid-cols-1 gap-2.5 max-h-56 overflow-y-auto pr-1">
                                                                        {crossRefs.map(r => (
                                                                            <button
                                                                                key={`${r.bookId}-${r.chapter}-${r.verse}`}
                                                                                onClick={() => {
                                                                                    const book = books.find(b => b.bookId === r.bookId);
                                                                                    if (book) {
                                                                                        setSelectedBook(book);
                                                                                        setSelectedChapter(r.chapter);
                                                                                    }
                                                                                    setSelectedVerseForRefs(null);
                                                                                }}
                                                                                className="w-full text-left p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 hover:border-gold-500/20 transition-all flex flex-col gap-1.5"
                                                                            >
                                                                                <span className="text-xs font-bold text-gold-300 font-mono flex items-center gap-1">{r.reference}</span>
                                                                                <p className="text-xs text-slate-400 leading-relaxed font-serif">{r.text || 'Scripture text loading...'}</p>
                                                                            </button>
                                                                        ))}
                                                                    </div>
                                                                ) : (
                                                                    <span className="text-xs text-slate-500 italic py-2 block">No cross references found for this verse.</span>
                                                                )}
                                                            </motion.div>
                                                        )}
                                                    </AnimatePresence>

                                                    {/* Control highlight bar under every verse */}
                                                    <div className="flex items-center gap-4 mt-2.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                                        <button 
                                                            onClick={() => setSelectedVerseForRefs(hasRefs ? null : verse)}
                                                            className="text-[10px] uppercase tracking-widest text-slate-500 hover:text-gold-400 transition-colors font-bold"
                                                        >
                                                            {hasRefs ? 'Hide Cross Refs' : '🔗 Cross References'}
                                                        </button>
                                                        <span className="w-1 h-1 rounded-full bg-white/15"></span>
                                                        <button 
                                                            onClick={() => {
                                                                setSelectedWord({
                                                                    strongsNumber: verse.bookId <= 39 ? 'H0430' : 'G0025',
                                                                    originalWord: verse.bookId <= 39 ? 'אֱלוֹהִים' : 'ἀγαπάω',
                                                                    englishMeaning: verse.bookId <= 39 ? 'gods, god, angels' : 'to love, value',
                                                                    teluguWord: verse.bookId <= 39 ? 'దేవుడు' : 'ప్రేమించు',
                                                                    teluguMeaning: verse.bookId <= 39 ? 'దేవుడు' : 'దేవుని ప్రేమ / ప్రేమించుట',
                                                                    language: verse.bookId <= 39 ? 'Hebrew' : 'Greek',
                                                                    testament: verse.bookId <= 39 ? 'Old Testament' : 'New Testament'
                                                                });
                                                                setActiveRightTab('word');
                                                                setRightPanelOpen(true);
                                                                setMobileTab('study');
                                                            }}
                                                            className="text-[10px] uppercase tracking-widest text-slate-500 hover:text-emerald-400 transition-colors font-bold"
                                                        >
                                                            🔎 Lexicon breakdown
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* 3. Right Sidebar: STUDY SANCTUM & AI INTERACTIVE COMPANION */}
                <AnimatePresence mode="wait">
                    {rightPanelOpen && (
                        <motion.div
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 20 }}
                            className="lg:col-span-3 flex flex-col rounded-3xl bg-[#09090b]/50 backdrop-blur-xl border border-white/5 overflow-hidden hidden lg:flex"
                        >
                            <div className="p-3 border-b border-white/5 bg-white/5 flex gap-2">
                                <button
                                    onClick={() => setActiveRightTab('study')}
                                    className={`flex-1 py-2 rounded-xl text-xs font-semibold tracking-wide transition-all ${
                                        activeRightTab === 'study' 
                                        ? 'bg-gold-500/20 text-gold-300 border border-gold-500/30' 
                                        : 'text-slate-400 hover:text-white'
                                    }`}
                                >
                                    🤖 AI Sanctum Study
                                </button>
                                <button
                                    onClick={() => setActiveRightTab('word')}
                                    className={`flex-1 py-2 rounded-xl text-xs font-semibold tracking-wide transition-all ${
                                        activeRightTab === 'word' 
                                        ? 'bg-gold-500/20 text-gold-300 border border-gold-500/30' 
                                        : 'text-slate-400 hover:text-white'
                                    }`}
                                >
                                    📖 Word Dictionary
                                </button>
                            </div>

                            <div className="flex-1 overflow-y-auto p-5 custom-scrollbar">
                                {/* AI Study Tab */}
                                {activeRightTab === 'study' && (
                                    <div className="space-y-5">
                                        <div className="flex items-center gap-2 mb-2">
                                            <Sparkles className="w-5 h-5 text-gold-400" />
                                            <span className="text-sm font-bold text-white">Ask AI Study Assistant</span>
                                        </div>
                                        <p className="text-xs text-slate-400 leading-relaxed">
                                            Enter any scripture topic (e.g. విశ్వాసం, ప్రేమ, క్షమాపణ) to generate deep spiritual commentary.
                                        </p>

                                        <form 
                                            onSubmit={(e) => { e.preventDefault(); generateAiStudy(aiTopic); }}
                                            className="space-y-3"
                                        >
                                            <input
                                                type="text"
                                                value={aiTopic}
                                                onChange={(e) => setAiTopic(e.target.value)}
                                                placeholder="E.g., ప్రేమ, విశ్వాసం, క్షమించు..."
                                                className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm focus:outline-none focus:border-gold-500/50"
                                            />
                                            <button
                                                type="submit"
                                                disabled={aiLoading || !aiTopic.trim()}
                                                className="w-full py-3 rounded-xl bg-gold-500 text-black font-bold text-xs uppercase tracking-wider hover:bg-gold-400 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                                            >
                                                {aiLoading ? <Loader2 className="animate-spin" size={14} /> : <Sparkles size={14} />}
                                                {aiLoading ? 'Generative Study...' : 'Compile Study'}
                                            </button>
                                        </form>

                                        <div className="pt-2">
                                            {aiError && (
                                                <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs flex gap-2">
                                                    <AlertCircle size={14} className="shrink-0 mt-0.5" />
                                                    <span>{aiError}</span>
                                                </div>
                                            )}

                                            {aiLoading && (
                                                <div className="flex flex-col items-center justify-center py-10 gap-2">
                                                    <Loader2 className="animate-spin text-gold-400" size={24} />
                                                    <span className="text-xs text-slate-400 animate-pulse">Assembling study in Telugu...</span>
                                                </div>
                                            )}

                                            {aiResult && !aiLoading && (
                                                <div className="p-4 rounded-2xl bg-[#0a0a0c]/60 border border-white/5 shadow-inner">
                                                    <h4 className="text-sm font-bold text-gold-300 uppercase tracking-wider mb-3">Reflections on {aiTopic}</h4>
                                                    <div className="prose prose-invert max-w-none text-xs space-y-4">
                                                        {aiResult.split('\n').map((paragraph, idx) => {
                                                            if (!paragraph.trim()) return <br key={idx} />;
                                                            
                                                            if (paragraph.startsWith('### ')) {
                                                                return <h5 key={idx} className="text-sm font-bold text-gold-200 mt-4 mb-2">{paragraph.replace('### ', '')}</h5>;
                                                            }
                                                            if (paragraph.startsWith('> ')) {
                                                                return (
                                                                    <blockquote key={idx} className="border-l-2 border-gold-500/30 pl-3 py-1 text-slate-400 italic bg-white/5 rounded-r">
                                                                        {paragraph.replace('> ', '')}
                                                                    </blockquote>
                                                                );
                                                            }

                                                            let formattedText = paragraph;
                                                            const boldRegex = /\*\*(.*?)\*\*/g;
                                                            if (boldRegex.test(formattedText)) {
                                                                const parts = formattedText.split(boldRegex);
                                                                return (
                                                                    <p key={idx} className="text-slate-300 leading-relaxed">
                                                                        {parts.map((part, i) => 
                                                                            i % 2 === 1 ? <strong key={i} className="text-white font-semibold">{part}</strong> : part
                                                                        )}
                                                                    </p>
                                                                );
                                                            }
                                                            return <p key={idx} className="text-slate-300 leading-relaxed">{paragraph}</p>;
                                                        })}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* Word Dictionary Tab */}
                                {activeRightTab === 'word' && (
                                    <div className="space-y-4">
                                        <div className="flex items-center gap-2 mb-2">
                                            <Book className="w-5 h-5 text-gold-400" />
                                            <span className="text-sm font-bold text-white">Original Word Meanings</span>
                                        </div>

                                        {selectedWord ? (
                                            <div className="space-y-4 animate-fade-in">
                                                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-center relative overflow-hidden">
                                                    <span className="text-[9px] uppercase tracking-widest text-slate-500 font-bold block mb-1">Original Text</span>
                                                    <h4 className="text-4xl text-gold-200 font-serif" dir="rtl">{selectedWord.originalWord}</h4>
                                                    <div className="flex items-center justify-between text-[10px] text-slate-500 mt-4 border-t border-white/5 pt-2 font-mono">
                                                        <span>{selectedWord.strongsNumber}</span>
                                                        <span>{selectedWord.language} • {selectedWord.testament}</span>
                                                    </div>
                                                </div>

                                                {(selectedWord.teluguWord || selectedWord.teluguMeaning) && (
                                                    <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
                                                        <span className="text-[9px] uppercase tracking-widest text-emerald-400 font-bold block mb-1">తెలుగు నిఘంటువు (Telugu meaning)</span>
                                                        <h5 className="text-lg text-emerald-100 font-bold mb-1">{selectedWord.teluguWord}</h5>
                                                        <p className="text-sm text-emerald-200/90 leading-relaxed font-telugu">{selectedWord.teluguMeaning}</p>
                                                    </div>
                                                )}

                                                <div className="p-4 rounded-2xl bg-white/5 border border-white/5">
                                                    <span className="text-[9px] uppercase tracking-widest text-gold-400 font-bold block mb-1">English Definition</span>
                                                    <p className="text-sm text-crema-200 leading-relaxed">{selectedWord.englishMeaning}</p>
                                                </div>

                                                <button
                                                    onClick={() => setSelectedWord(null)}
                                                    className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 text-xs font-semibold uppercase tracking-wider transition-colors border border-white/5"
                                                >
                                                    Clear Word Selection
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="text-center py-20 text-slate-600 italic text-sm">
                                                Click GREEK/HEBREW words in the reader to view original Strong's meanings, definitions and pronunciations instantly!
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* 4. RESPONSIVE COMPACT TABS IN MOBILE ("small also") */}
            <div className="lg:hidden flex flex-col gap-4 mt-4">
                {/* Mobile selector tab panel */}
                <div className="flex gap-1 p-1 bg-[#09090b]/80 border border-white/5 rounded-2xl">
                    {([
                        { id: 'reader', label: '📖 Reader' },
                        { id: 'study', label: '🤖 AI' },
                        { id: 'library', label: '🏛️ Reference' },
                        { id: 'notes', label: '📝 Keepsake' }
                    ] as const).map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setMobileTab(tab.id)}
                            className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all ${
                                mobileTab === tab.id 
                                ? 'bg-gold-500/20 text-gold-300' 
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Mobile workspace area */}
                <div className="p-4 rounded-3xl bg-[#09090b]/50 border border-white/5 min-h-[50vh]">
                    {mobileTab === 'study' && (
                        <div className="space-y-4">
                            <div className="flex gap-2 p-1 bg-white/5 rounded-xl text-center mb-2">
                                <button
                                    onClick={() => setActiveRightTab('study')}
                                    className={`flex-1 py-2 rounded-lg text-xs font-bold ${activeRightTab === 'study' ? 'bg-gold-500/20 text-gold-300' : 'text-slate-500'}`}
                                >
                                    AI Assist
                                </button>
                                <button
                                    onClick={() => setActiveRightTab('word')}
                                    className={`flex-1 py-2 rounded-lg text-xs font-bold ${activeRightTab === 'word' ? 'bg-gold-500/20 text-gold-300' : 'text-slate-500'}`}
                                >
                                    Word Meaning
                                </button>
                            </div>
                            
                            {activeRightTab === 'study' ? (
                                <div className="space-y-4">
                                    <h4 className="text-sm font-bold text-gold-400">Generate Telugu Bible Study</h4>
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            value={aiTopic}
                                            onChange={(e) => setAiTopic(e.target.value)}
                                            placeholder="E.g., విశ్వాసం..."
                                            className="flex-1 bg-white/5 border border-white/10 rounded-xl p-3 text-sm"
                                        />
                                        <button 
                                            onClick={() => generateAiStudy(aiTopic)}
                                            className="p-3 bg-gold-500 text-black rounded-xl"
                                        >
                                            Compile
                                        </button>
                                    </div>
                                    {aiLoading ? (
                                        <div className="text-center py-6 text-xs text-slate-500">Preparing study...</div>
                                    ) : aiResult ? (
                                        <div className="p-4 bg-[#050505] border border-white/5 rounded-2xl max-h-80 overflow-y-auto text-xs prose prose-invert leading-relaxed space-y-3 font-serif">
                                            {aiResult.split('\n').map((p, i) => <p key={i}>{p}</p>)}
                                        </div>
                                    ) : null}
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {selectedWord ? (
                                        <div className="space-y-3">
                                            <div className="text-center p-3 bg-white/5 rounded-xl">
                                                <h4 className="text-3xl text-gold-200 font-serif">{selectedWord.originalWord}</h4>
                                                <span className="text-[10px] text-slate-500">{selectedWord.strongsNumber}</span>
                                            </div>
                                            {selectedWord.teluguWord && (
                                                <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                                                    <span className="text-[9px] uppercase text-emerald-400 block mb-1">Telugu</span>
                                                    <p className="font-bold">{selectedWord.teluguWord}</p>
                                                    <p className="text-xs text-emerald-200">{selectedWord.teluguMeaning}</p>
                                                </div>
                                            )}
                                            <div className="p-3 bg-white/5 rounded-xl text-xs">
                                                <span className="text-[9px] text-slate-500 uppercase block mb-1">English</span>
                                                <p className="text-crema-200">{selectedWord.englishMeaning}</p>
                                            </div>
                                        </div>
                                    ) : (
                                        <span className="text-xs text-slate-500 italic block text-center py-10">Click original words in reader to lookup meanings.</span>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {mobileTab === 'library' && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-3 gap-1 p-1 bg-white/5 rounded-xl text-center">
                                {(['names', 'places', 'kidsstories'] as const).map(tab => (
                                    <button
                                        key={tab}
                                        onClick={() => { setLibraryTab(tab); setSelectedLibItem(null); }}
                                        className={`py-1.5 rounded-lg text-[10px] font-semibold transition-all ${
                                            libraryTab === tab ? 'bg-gold-500/20 text-gold-300' : 'text-slate-500'
                                        }`}
                                    >
                                        {tab === 'kidsstories' ? 'Stories' : tab}
                                    </button>
                                ))}
                            </div>
                            
                            {libraryTab === 'kidsstories' ? (
                                <KidsStoriesView />
                            ) : selectedLibItem ? (
                                <div className="p-4 bg-[#050505] rounded-2xl border border-white/5">
                                    <button onClick={() => setSelectedLibItem(null)} className="text-xs text-gold-400 mb-2">← Back</button>
                                    <h4 className="text-lg font-bold text-white">{selectedLibItem.name}</h4>
                                    <p className="text-sm text-emerald-300 mt-2 font-telugu">{selectedLibItem.telugu}</p>
                                    <p className="text-xs text-crema-200 mt-1">{selectedLibItem.meaning}</p>
                                </div>
                            ) : (
                                <div className="space-y-1 max-h-80 overflow-y-auto">
                                    {(libraryTab === 'names' ? libraryNames : libraryPlaces).map(item => (
                                        <button
                                            key={item.name}
                                            onClick={() => setSelectedLibItem(item)}
                                            className="w-full text-left p-3 rounded-xl bg-white/5 hover:bg-white/10 text-xs flex justify-between"
                                        >
                                            <span>{item.name}</span>
                                            <span className="text-gold-500">View</span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {mobileTab === 'notes' && (
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <span className="text-xs text-slate-500 uppercase tracking-widest block font-medium">Add Quick Reflection</span>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        value={newNoteText}
                                        onChange={(e) => setNewNoteText(e.target.value)}
                                        placeholder="Reflection text..."
                                        className="flex-1 bg-white/5 border border-white/10 rounded-xl p-3 text-sm text-crema-200"
                                    />
                                    <button onClick={addNote} className="px-4 py-2 bg-gold-400 text-black rounded-xl">Save</button>
                                </div>
                            </div>
                            
                            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                                {notes.map(note => (
                                    <div key={note.id} className="p-3 bg-white/5 border border-white/5 rounded-xl text-xs flex justify-between items-start">
                                        <div>
                                            <span className="text-[9px] text-gold-400 font-mono block mb-1">{note.verseRef}</span>
                                            <p className="text-crema-100 font-serif leading-relaxed">{note.text}</p>
                                        </div>
                                        <button onClick={() => deleteNote(note.id)} className="text-red-400 p-1 hover:bg-red-500/10 rounded">
                                            <Trash2 size={12} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {mobileTab === 'reader' && (
                        <div className="text-xs text-slate-400 italic text-center py-6">
                            📖 Tap '📖 Reader' to browse scriptures. Sidebars are fully active above in the main column.
                        </div>
                    )}
                </div>
            </div>

            {/* 5. SEARCH OVERLAY RESULT PANEL */}
            <AnimatePresence>
                {showSearchResults && (
                    <>
                        <motion.div 
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            className="fixed inset-0 bg-black/80 backdrop-blur-md z-[200]"
                            onClick={() => setShowSearchResults(false)}
                        />
                        <motion.div 
                            initial={{ opacity: 0, y: 30, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 30, scale: 0.95 }}
                            className="fixed inset-x-2 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-[650px] top-12 bottom-12 bg-[#09090b] rounded-3xl border border-gold-500/20 shadow-2xl z-[201] flex flex-col overflow-hidden"
                        >
                            <div className="p-5 border-b border-white/10 flex justify-between items-center bg-[#050505]">
                                <h3 className="text-lg font-bold text-gold-200">Sacred Search: "{searchQuery}"</h3>
                                <button onClick={() => setShowSearchResults(false)} className="p-2 hover:bg-white/10 rounded-full">
                                    <X size={18} className="text-slate-400 hover:text-white" />
                                </button>
                            </div>

                            <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
                                {isSearching ? (
                                    <div className="flex flex-col items-center py-20 gap-3">
                                        <Loader2 className="animate-spin text-gold-500" size={32} />
                                        <span className="text-sm text-slate-400 animate-pulse">Searching the scriptures...</span>
                                    </div>
                                ) : (searchResults.length > 0 || teluguSearchResults.length > 0) ? (
                                    <div className="space-y-6">
                                        {/* Telugu results */}
                                        {teluguSearchResults.length > 0 && (
                                            <div className="space-y-3">
                                                <span className="text-xs uppercase tracking-widest text-emerald-400 font-bold block mb-2">🇮🇳 Telugu Script Matches ({teluguSearchResults.length})</span>
                                                {teluguSearchResults.map((res, i) => (
                                                    <div 
                                                        key={`tel-${i}`}
                                                        onClick={() => {
                                                            const book = books.find(b => b.bookId === res.bookId);
                                                            if (book) {
                                                                setSelectedBook(book);
                                                                setSelectedChapter(res.chapter);
                                                                setSelectedVersion('telugu');
                                                                setShowSearchResults(false);
                                                            }
                                                        }}
                                                        className="p-4 rounded-2xl bg-emerald-500/5 hover:bg-emerald-500/10 border border-emerald-500/20 hover:border-gold-500/30 transition-all cursor-pointer"
                                                    >
                                                        <div className="text-xs text-emerald-400 font-bold mb-2 flex items-center justify-between">
                                                            <span>{res.englishName} {res.chapter}:{res.verse} • {res.teluguName}</span>
                                                            {res.matchedWord && <span className="px-2 py-0.5 rounded bg-emerald-500/20 font-mono text-[9px]">matched: {res.matchedWord}</span>}
                                                        </div>
                                                        <p className="text-sm text-crema-200 font-serif leading-relaxed font-telugu">{res.teluguText}</p>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {/* English results */}
                                        {searchResults.length > 0 && (
                                            <div className="space-y-3">
                                                <span className="text-xs uppercase tracking-widest text-gold-400 font-bold block mb-2">🇺🇸 English Matches ({searchResults.length})</span>
                                                {searchResults.map((res, i) => (
                                                    <div 
                                                        key={`eng-${i}`}
                                                        onClick={() => {
                                                            const book = books.find(b => b.bookId === res.bookId);
                                                            if (book) {
                                                                setSelectedBook(book);
                                                                setSelectedChapter(res.chapter);
                                                                setSelectedVersion('english');
                                                                setShowSearchResults(false);
                                                            }
                                                        }}
                                                        className="p-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/5 hover:border-gold-500/30 transition-all cursor-pointer"
                                                    >
                                                        <div className="text-xs text-gold-400 font-bold mb-2">{res.bookName} {res.chapter}:{res.verse}</div>
                                                        <p className="text-sm text-crema-200 font-serif leading-relaxed">{res.kjvText || res.webText}</p>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="text-center py-20 text-slate-500 italic">
                                        No matching scriptures found.
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>

            {/* 6. BOOK SELECTOR SHEET */}
            <AnimatePresence>
                {showBookSelector && (
                    <>
                        <motion.div 
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            className="fixed inset-0 bg-black/85 backdrop-blur-md z-[200]"
                            onClick={() => setShowBookSelector(false)}
                        />
                        <motion.div 
                            initial={{ opacity: 0, y: 40, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 40, scale: 0.95 }}
                            className="fixed inset-x-2 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-[600px] top-12 bottom-12 bg-[#09090b] rounded-3xl border border-gold-500/20 shadow-2xl z-[201] flex flex-col overflow-hidden"
                        >
                            <div className="p-5 border-b border-white/10 flex justify-between items-center bg-[#050505]">
                                <h3 className="text-lg font-bold text-gold-200">Select Sacred Book</h3>
                                <button onClick={() => setShowBookSelector(false)} className="p-2 hover:bg-white/10 rounded-full">
                                    <X size={18} className="text-slate-400" />
                                </button>
                            </div>

                            <div className="p-4 flex gap-2 bg-white/5 border-b border-white/5">
                                <button 
                                    onClick={() => setTestamentFilter('old')}
                                    className={`flex-1 py-3 rounded-2xl font-bold transition-all text-xs tracking-wider uppercase ${
                                        testamentFilter === 'old' 
                                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50 shadow-inner' 
                                        : 'bg-white/5 text-slate-400 hover:bg-white/10'
                                    }`}
                                >
                                    📜 Old Testament
                                </button>
                                <button 
                                    onClick={() => setTestamentFilter('new')}
                                    className={`flex-1 py-3 rounded-2xl font-bold transition-all text-xs tracking-wider uppercase ${
                                        testamentFilter === 'new' 
                                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50 shadow-inner' 
                                        : 'bg-white/5 text-slate-400 hover:bg-white/10'
                                    }`}
                                >
                                    ✝️ New Testament
                                </button>
                            </div>

                            <div className="flex-1 overflow-y-auto p-5 custom-scrollbar">
                                <div className="grid grid-cols-3 md:grid-cols-4 gap-2">
                                    {books
                                        .filter(book => testamentFilter === 'old' ? book.bookId <= 39 : book.bookId >= 40)
                                        .map(book => (
                                            <button
                                                key={book.bookId}
                                                onClick={() => {
                                                    setSelectedBook(book);
                                                    setShowBookSelector(false);
                                                    setShowChapterSelector(true);
                                                }}
                                                className={`px-3 py-3 rounded-xl text-left text-xs font-semibold tracking-wide transition-all border ${
                                                    selectedBook?.bookId === book.bookId 
                                                    ? 'bg-gold-500/25 text-gold-300 border-gold-500/60' 
                                                    : 'bg-white/5 hover:bg-white/10 text-slate-300 border-transparent'
                                                }`}
                                            >
                                                {book.shortName}
                                            </button>
                                        ))}
                                </div>
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>

            {/* 7. CHAPTER SELECTOR SHEET */}
            <AnimatePresence>
                {showChapterSelector && selectedBook && (
                    <>
                        <motion.div 
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            className="fixed inset-0 bg-black/85 backdrop-blur-md z-[200]"
                            onClick={() => setShowChapterSelector(false)}
                        />
                        <motion.div 
                            initial={{ opacity: 0, y: 40, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 40, scale: 0.95 }}
                            className="fixed inset-x-4 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-[450px] top-1/4 max-h-[60vh] bg-[#09090b] rounded-3xl border border-gold-500/20 shadow-2xl z-[201] flex flex-col overflow-hidden"
                        >
                            <div className="p-5 border-b border-white/10 flex justify-between items-center bg-[#050505]">
                                <h3 className="text-lg font-bold text-gold-200">Select Chapter ({selectedBook.bookName})</h3>
                                <button onClick={() => setShowChapterSelector(false)} className="p-2 hover:bg-white/10 rounded-full">
                                    <X size={18} className="text-slate-400" />
                                </button>
                            </div>

                            <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
                                <div className="grid grid-cols-5 md:grid-cols-6 gap-2">
                                    {Array.from({ length: selectedBook.chapterCount }, (_, idx) => idx + 1).map(chapter => (
                                        <button
                                            key={chapter}
                                            onClick={() => {
                                                setSelectedChapter(chapter);
                                                setShowChapterSelector(false);
                                            }}
                                            className={`p-3 rounded-xl text-center text-xs font-bold transition-all border ${
                                                selectedChapter === chapter 
                                                ? 'bg-gold-500/25 text-gold-300 border-gold-500/60' 
                                                : 'bg-white/5 hover:bg-white/10 text-slate-300 border-transparent'
                                            }`}
                                        >
                                            {chapter}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </div>
    );
}
