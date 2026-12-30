export interface FontChoice {
  id: string;
  label: string;
  cssFamily: string;
  canvasFamily: string;
  note: string;
}

export const EDITOR_FONTS: FontChoice[] = [
  {
    id: 'Newsreader',
    label: 'Newsreader',
    cssFamily: '"Newsreader", "Noto Serif Telugu", Georgia, serif',
    canvasFamily: 'Newsreader, "Noto Serif Telugu", Georgia, serif',
    note: 'Calm heirloom Bible serif'
  },
  {
    id: 'Literata',
    label: 'Literata',
    cssFamily: '"Literata", "Noto Serif Telugu", Georgia, serif',
    canvasFamily: 'Literata, "Noto Serif Telugu", Georgia, serif',
    note: 'Crisp long-form reading'
  },
  {
    id: 'Noto Serif Telugu',
    label: 'Noto Serif Telugu',
    cssFamily: '"Noto Serif Telugu", "Newsreader", serif',
    canvasFamily: '"Noto Serif Telugu", Newsreader, serif',
    note: 'Best for Telugu scripture'
  },
  {
    id: 'Cormorant Garamond',
    label: 'Cormorant Garamond',
    cssFamily: '"Cormorant Garamond", "Noto Serif Telugu", Georgia, serif',
    canvasFamily: '"Cormorant Garamond", "Noto Serif Telugu", Georgia, serif',
    note: 'Classic poetic elegance'
  },
  {
    id: 'Playfair Display',
    label: 'Playfair Display',
    cssFamily: '"Playfair Display", "Noto Serif Telugu", Georgia, serif',
    canvasFamily: '"Playfair Display", "Noto Serif Telugu", Georgia, serif',
    note: 'Bold editorial headlines'
  },
  {
    id: 'Caveat',
    label: 'Caveat',
    cssFamily: '"Caveat", "Noto Sans Telugu", cursive',
    canvasFamily: 'Caveat, "Noto Sans Telugu", cursive',
    note: 'Handwritten journal note'
  },
  {
    id: 'Instrument Sans',
    label: 'Instrument Sans',
    cssFamily: '"Instrument Sans", "Noto Sans Telugu", system-ui, sans-serif',
    canvasFamily: '"Instrument Sans", "Noto Sans Telugu", sans-serif',
    note: 'Clean modern sans'
  },
  {
    id: 'JetBrains Mono',
    label: 'JetBrains Mono',
    cssFamily: '"JetBrains Mono", ui-monospace, monospace',
    canvasFamily: '"JetBrains Mono", monospace',
    note: 'Scholarly study metadata'
  }
];

export function resolveCssFont(id?: string): string {
  const found = EDITOR_FONTS.find(f => f.id === id);
  return found?.cssFamily || EDITOR_FONTS[0].cssFamily;
}

export function resolveCanvasFont(id?: string): string {
  const found = EDITOR_FONTS.find(f => f.id === id);
  return found?.canvasFamily || EDITOR_FONTS[0].canvasFamily;
}

export type AppLanguage = 'te' | 'en' | 'hi' | 'he' | 'el';

export const LANGUAGE_OPTIONS: Array<{ code: AppLanguage; label: string; nativeLabel: string }> = [
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు' },
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'he', label: 'Hebrew', nativeLabel: 'עברית' },
  { code: 'el', label: 'Greek', nativeLabel: 'Ελληνικά' }
];
