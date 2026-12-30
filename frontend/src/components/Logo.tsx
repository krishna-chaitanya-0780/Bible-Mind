import { motion } from 'framer-motion';

interface LogoProps {
    className?: string;
    size?: 'sm' | 'md' | 'lg' | 'xl';
    showText?: boolean;
}

export default function Logo({ className = '', size = 'md', showText = true }: LogoProps) {
    const sizes = {
        sm: { icon: 20, text: 'text-sm' },
        md: { icon: 28, text: 'text-xl' },
        lg: { icon: 40, text: 'text-3xl' },
        xl: { icon: 56, text: 'text-5xl' }
    };

    const { icon: iconSize, text: textSize } = sizes[size];

    return (
        <div className={`flex items-center gap-3 ${className}`}>
            <div className="relative flex items-center justify-center">
                <svg
                    width={iconSize}
                    height={iconSize}
                    viewBox="0 0 100 100"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className="relative z-10"
                >
                    {/* Minimal Geometric Book / Mind Symbol */}
                    <motion.path
                        d="M20 70 L50 85 L80 70 L80 25 L50 40 L20 25 Z"
                        stroke="#F3F4F6"
                        strokeWidth="4"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        initial={{ pathLength: 0, opacity: 0 }}
                        animate={{ pathLength: 1, opacity: 1 }}
                        transition={{ duration: 1.5, ease: "easeInOut" }}
                    />
                    <motion.path
                        d="M50 85 L50 40"
                        stroke="#FCD34D"
                        strokeWidth="4"
                        strokeLinecap="round"
                        initial={{ pathLength: 0, opacity: 0 }}
                        animate={{ pathLength: 1, opacity: 1 }}
                        transition={{ duration: 1, delay: 0.5, ease: "easeInOut" }}
                    />
                    <motion.circle
                        cx="50"
                        cy="20"
                        r="4"
                        fill="#FCD34D"
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ delay: 1.2, type: 'spring', stiffness: 200 }}
                    />
                </svg>
            </div>

            {showText && (
                <div className="flex flex-col">
                    <motion.h1
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.5, duration: 0.8 }}
                        className={`font-sans font-medium tracking-widest text-crema-50 ${textSize}`}
                    >
                        BIBLE MIND
                    </motion.h1>
                </div>
            )}
        </div>
    );
}
