import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { SkipForward } from 'lucide-react';
import Logo from './Logo';

interface LogoIntroProps {
    onComplete: () => void;
}

const LogoIntro: React.FC<LogoIntroProps> = ({ onComplete }) => {
    const [isComplete, setIsComplete] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => {
            setIsComplete(true);
            setTimeout(onComplete, 800);
        }, 3500); // 3.5s total duration

        return () => clearTimeout(timer);
    }, [onComplete]);

    return (
        <div className="fixed inset-0 z-[100] bg-[#050505] text-white font-sans overflow-hidden">
            {/* Skip Button */}
            <button
                onClick={onComplete}
                className="fixed top-8 right-8 z-[60] flex items-center gap-2 text-[10px] uppercase tracking-widest text-slate-500 hover:text-white transition-colors"
            >
                Skip <SkipForward size={12} />
            </button>

            <AnimatePresence>
                {!isComplete && (
                    <motion.div
                        className="absolute inset-0 flex items-center justify-center"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0, scale: 1.05 }}
                        transition={{ duration: 0.8, ease: "easeInOut" }}
                    >
                        <motion.div 
                            initial={{ y: 20, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            transition={{ duration: 1, delay: 0.2, ease: "easeOut" }}
                            className="flex flex-col items-center gap-8"
                        >
                            {/* We use our new Logo component, but customized for intro */}
                            <Logo size="xl" showText={false} />
                            
                            <motion.div className="flex flex-col items-center">
                                <motion.h1
                                    className="text-4xl md:text-5xl font-sans font-medium tracking-[0.2em] text-crema-50"
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 1, delay: 1 }}
                                >
                                    BIBLE MIND
                                </motion.h1>
                                <motion.div
                                    className="h-[1px] bg-gold-500/30 mt-6"
                                    initial={{ width: 0 }}
                                    animate={{ width: "100px" }}
                                    transition={{ duration: 1, delay: 1.2 }}
                                />
                                <motion.p
                                    className="mt-4 text-[10px] uppercase tracking-[0.4em] text-gold-500/60"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    transition={{ duration: 1, delay: 1.5 }}
                                >
                                    Perfect Reading
                                </motion.p>
                            </motion.div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default LogoIntro;
