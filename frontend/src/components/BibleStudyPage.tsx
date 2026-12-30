import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Sparkles, Send, Loader2, BookOpen } from 'lucide-react';
import { API_BASE_URL } from '../api/bibleApi';

interface BibleStudyPageProps {
    onBack: () => void;
}

export default function BibleStudyPage({ onBack }: BibleStudyPageProps) {
    const [topic, setTopic] = useState('');
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const handleGenerateStudy = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!topic.trim()) return;

        setLoading(true);
        setError(null);
        setResult(null);

        try {
            const userStr = localStorage.getItem('bible-mind-user');
            let userName = '';
            if (userStr) {
                try {
                    const user = JSON.parse(userStr);
                    userName = user.name;
                } catch (e) {
                    // Ignore parse error
                }
            }

            const response = await fetch(`${API_BASE_URL}/ai-study`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    topic: topic.trim(),
                    userName: userName || 'Friend'
                }),
            });

            if (!response.ok) {
                throw new Error('Failed to generate study. Please try again.');
            }

            const data = await response.json();
            if (data.success && (data.study || data.data)) {
                setResult(data.study || data.data);
            } else {
                throw new Error(data.error || 'Failed to generate study.');
            }
        } catch (err: any) {
            console.error('Study error:', err);
            setError(err.message || 'An error occurred while generating the study.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="min-h-screen pt-24 px-4 md:px-8 pb-32"
        >
            <div className="max-w-4xl mx-auto">
                {/* Header */}
                <button
                    onClick={onBack}
                    className="flex items-center gap-2 text-gold-400 hover:text-gold-300 transition-colors mb-8"
                >
                    <ArrowLeft className="w-5 h-5" />
                    <span className="text-sm uppercase tracking-widest font-medium">Back</span>
                </button>

                <div className="mb-12">
                    <div className="flex items-center gap-3 mb-4">
                        <Sparkles className="w-8 h-8 text-gold-400" />
                        <h1 className="text-4xl md:text-5xl font-serif text-white">
                            AI Bible Study
                        </h1>
                    </div>
                    <p className="text-slate-400 text-lg max-w-2xl">
                        Enter any topic to generate a comprehensive, personalized Bible study in Telugu.
                    </p>
                </div>

                {/* Input Form */}
                <form onSubmit={handleGenerateStudy} className="relative mb-12 group">
                    <input
                        type="text"
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        placeholder="E.g. ప్రేమ, విశ్వాసం, క్షమాపణ..."
                        disabled={loading}
                        className="w-full bg-white/5 border border-white/10 rounded-2xl py-5 pl-6 pr-16 text-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-gold-500/50 focus:bg-white/10 transition-all disabled:opacity-50"
                    />
                    <button
                        type="submit"
                        disabled={!topic.trim() || loading}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-3 bg-gold-500/10 hover:bg-gold-500/20 text-gold-400 rounded-xl transition-colors disabled:opacity-50 disabled:hover:bg-gold-500/10"
                    >
                        {loading ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                            <Send className="w-5 h-5" />
                        )}
                    </button>
                </form>

                {/* Error State */}
                <AnimatePresence>
                    {error && (
                        <motion.div
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 mb-8"
                        >
                            {error}
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Loading State */}
                <AnimatePresence>
                    {loading && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="flex flex-col items-center justify-center py-20 text-slate-400 space-y-4"
                        >
                            <Loader2 className="w-8 h-8 animate-spin text-gold-400" />
                            <p className="animate-pulse">Generating your personalized study...</p>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Result */}
                <AnimatePresence>
                    {result && !loading && (
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="bg-[#111111] border border-white/5 rounded-3xl p-6 md:p-10 shadow-2xl relative overflow-hidden"
                        >
                            {/* Decorative background elements */}
                            <div className="absolute top-0 right-0 w-64 h-64 bg-gold-500/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
                            
                            <div className="flex items-start gap-4 relative z-10">
                                <div className="mt-1 flex-shrink-0 w-10 h-10 rounded-full bg-gold-500/10 flex items-center justify-center border border-gold-500/20">
                                    <BookOpen className="w-5 h-5 text-gold-400" />
                                </div>
                                <div className="prose prose-invert prose-gold max-w-none w-full">
                                    {/* Format the result properly */}
                                    {result.split('\n').map((paragraph, idx) => {
                                        if (!paragraph.trim()) return <br key={idx} />;
                                        
                                        // Format headers
                                        if (paragraph.startsWith('### ')) {
                                            return <h3 key={idx} className="text-xl font-serif text-gold-300 mt-6 mb-3">{paragraph.replace('### ', '')}</h3>;
                                        }
                                        
                                        // Format blockquotes
                                        if (paragraph.startsWith('> ')) {
                                            return (
                                                <blockquote key={idx} className="border-l-4 border-gold-500/30 pl-4 py-1 my-4 text-slate-300 italic bg-white/5 rounded-r-lg">
                                                    {paragraph.replace('> ', '')}
                                                </blockquote>
                                            );
                                        }

                                        // Format bold text
                                        let formattedText = paragraph;
                                        const boldRegex = /\*\*(.*?)\*\*/g;
                                        if (boldRegex.test(formattedText)) {
                                            const parts = formattedText.split(boldRegex);
                                            return (
                                                <p key={idx} className="text-slate-300 leading-relaxed mb-4">
                                                    {parts.map((part, i) => 
                                                        i % 2 === 1 ? <strong key={i} className="text-white font-medium">{part}</strong> : part
                                                    )}
                                                </p>
                                            );
                                        }

                                        return <p key={idx} className="text-slate-300 leading-relaxed mb-4">{paragraph}</p>;
                                    })}
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </motion.div>
    );
}
