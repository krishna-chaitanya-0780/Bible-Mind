import { motion } from 'framer-motion';
import { BookOpen, Search } from 'lucide-react';

interface HeroProps {
  onStart: () => void;
  onSearch: () => void;
  onStudy: () => void;
}

export default function Hero({ onStart, onSearch }: HeroProps) {
  return (
    <div className="min-h-screen bg-transparent flex flex-col items-center justify-center text-white font-sans overflow-hidden">
      
      {/* Abstract Minimal Accent */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-lg h-[400px] bg-gold-500/5 blur-[120px] rounded-full pointer-events-none" />

      {/* Main Content */}
      <main className="relative z-10 w-full max-w-4xl mx-auto flex flex-col items-center text-center px-6 mt-[-10vh]">
        
        {/* Subtle Welcome Badge */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: "easeOut" }}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/5 border border-white/10 mb-10"
        >
          <span className="text-[10px] font-semibold tracking-[0.2em] text-slate-400 uppercase">
            Bible Mind
          </span>
        </motion.div>

        {/* Hero Typography */}
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.2, ease: "easeOut" }}
          className="text-5xl md:text-7xl lg:text-8xl font-serif font-medium text-crema-50 tracking-tight leading-[1.1] mb-8"
        >
          Divine <br className="md:hidden" /> Intelligence
        </motion.h1>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 0.6 }}
          className="text-lg md:text-xl text-slate-400 max-w-xl mx-auto font-light leading-relaxed mb-16"
        >
          A pure, perfect, and minimalist way to read and study the Word. No distractions.
        </motion.p>

        {/* Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.8, ease: "easeOut" }}
          className="flex flex-col sm:flex-row items-center gap-6"
        >
          <button 
            onClick={onStart}
            className="group relative flex items-center gap-3 px-8 py-4 bg-crema-50 text-black rounded-full font-medium text-sm hover:bg-white transition-all overflow-hidden"
          >
            <span className="relative z-10 uppercase tracking-widest text-[11px]">Read Bible</span>
            <BookOpen className="w-4 h-4 relative z-10" strokeWidth={1.5} />
            <div className="absolute inset-0 bg-white scale-x-0 origin-left group-hover:scale-x-100 transition-transform duration-500 ease-out" />
          </button>

          <button 
            onClick={onSearch}
            className="group flex items-center gap-3 px-8 py-4 bg-transparent text-slate-300 border border-white/10 rounded-full font-medium text-sm hover:border-white/30 hover:text-white transition-all"
          >
            <span className="uppercase tracking-widest text-[11px]">Search</span>
            <Search className="w-4 h-4 group-hover:text-gold-400 transition-colors" strokeWidth={1.5} />
          </button>
        </motion.div>

      </main>

    </div>
  );
}
