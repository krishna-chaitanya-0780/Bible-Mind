/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['selector', '[data-theme="dark"]'],
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: 'rgb(var(--rgb-paper) / <alpha-value>)',
        rail: 'rgb(var(--rgb-rail) / <alpha-value>)',
        sheet: 'rgb(var(--rgb-sheet) / <alpha-value>)',
        pure: 'rgb(var(--rgb-pure) / <alpha-value>)',
        subtle: 'rgb(var(--rgb-subtle) / <alpha-value>)',
        companion: 'rgb(var(--rgb-companion) / <alpha-value>)',
        rule: 'rgb(var(--rgb-rule) / <alpha-value>)',
        ink: 'rgb(var(--rgb-ink) / <alpha-value>)',
        muted: 'rgb(var(--rgb-muted) / <alpha-value>)',
        primary: 'rgb(var(--rgb-primary) / <alpha-value>)',
        'primary-fg': 'rgb(var(--rgb-primary-fg) / <alpha-value>)',
        accent: 'rgb(var(--rgb-accent) / <alpha-value>)',
        'accent-soft': 'var(--color-accent-soft)',
        pine: 'rgb(var(--rgb-pine) / <alpha-value>)',
        'pine-soft': 'var(--color-pine-soft)',
        danger: 'rgb(var(--rgb-danger) / <alpha-value>)'
      },
      fontFamily: {
        sans: ['"Instrument Sans"', '"Noto Sans Telugu"', 'system-ui', 'sans-serif'],
        scripture: ['"Newsreader"', '"Noto Serif Telugu"', 'Georgia', 'serif'],
        literata: ['"Literata"', '"Noto Serif Telugu"', 'Georgia', 'serif'],
        display: ['"Newsreader"', '"Noto Serif Telugu"', 'Georgia', 'serif'],
        telugu: ['"Noto Serif Telugu"', '"Noto Sans Telugu"', 'serif'],
        hebrew: ['"Frank Ruhl Libre"', '"Times New Roman"', 'serif'],
        greek: ['"EB Garamond"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace']
      },
      boxShadow: {
        soft: 'var(--shadow-soft)',
        book: 'var(--shadow-book)'
      }
    }
  },
  plugins: []
};
