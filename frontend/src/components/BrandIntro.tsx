import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { playIntroSfx } from '../lib/audioEffects';

export function BrandIntro({ onComplete }: { onComplete: () => void }) {
  useEffect(() => {
    playIntroSfx();
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const delay = prefersReduced ? 120 : 1750;
    const t = window.setTimeout(onComplete, delay);
    return () => window.clearTimeout(t);
  }, [onComplete]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.015 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-[100] bg-paper flex flex-col items-center justify-center pointer-events-none select-none"
      aria-hidden="true"
    >
      {/* Subtle architectural hairline arcs (inspired by editorial reference #7) */}
      <motion.svg
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 0.35, scale: 1 }}
        transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
        width="460"
        height="460"
        viewBox="0 0 460 460"
        className="absolute text-rule"
        fill="none"
      >
        <circle cx="230" cy="230" r="190" stroke="currentColor" strokeWidth="0.7" />
        <circle cx="230" cy="230" r="138" stroke="currentColor" strokeWidth="0.7" strokeDasharray="3 6" />
      </motion.svg>

      {/* Single-stroke ink-drawn open Bible + cross spine */}
      <div className="relative flex flex-col items-center gap-6">
        <svg
          width="88"
          height="68"
          viewBox="0 0 88 68"
          fill="none"
          className="text-ink"
        >
          {/* Left open leaf */}
          <motion.path
            d="M44 54 C32 46, 18 46, 8 50 L8 15 C18 11, 32 12, 44 21"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0.2 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
          />
          {/* Right open leaf */}
          <motion.path
            d="M44 54 C56 46, 70 46, 80 50 L80 15 C70 11, 56 12, 44 21"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0.2 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.72, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          />
          {/* Center spine line rising */}
          <motion.path
            d="M44 56 L44 6"
            stroke="var(--color-accent)"
            strokeWidth="1.8"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.52, delay: 0.34, ease: [0.22, 1, 0.36, 1] }}
          />
          {/* Subtle cross bar */}
          <motion.path
            d="M36 12 L52 12"
            stroke="var(--color-accent)"
            strokeWidth="1.8"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.36, delay: 0.56, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="text-center"
        >
          <p className="font-display text-3xl sm:text-4xl tracking-[-0.025em] text-ink leading-none">
            Bible <span className="italic font-normal text-muted">Mind</span>
          </p>
        </motion.div>
      </div>
    </motion.div>
  );
}
