export interface ProofreadChange {
  from: string;
  to: string;
  reason: string;
}

export interface ProofreadResult {
  original: string;
  corrected: string;
  changes: ProofreadChange[];
  engine: 'local-rules';
}

const ENGLISH_TYPOS: Array<[RegExp, string, string]> = [
  [/\bteh\b/gi, 'the', 'Common typo'],
  [/\badn\b/gi, 'and', 'Common typo'],
  [/\bwiht\b/gi, 'with', 'Common typo'],
  [/\brecieve\b/gi, 'receive', 'Spelling fix (i before e except after c)'],
  [/\bbeleive\b/gi, 'believe', 'Spelling fix'],
  [/\bthier\b/gi, 'their', 'Spelling fix'],
  [/\bseperate\b/gi, 'separate', 'Spelling fix'],
  [/\boccurence\b/gi, 'occurrence', 'Spelling fix'],
  [/\boccurences\b/gi, 'occurrences', 'Spelling fix'],
  [/\brefrence\b/gi, 'reference', 'Spelling fix'],
  [/\brefernce\b/gi, 'reference', 'Spelling fix'],
  [/\bscipture\b/gi, 'scripture', 'Spelling fix'],
  [/\bbecuse\b/gi, 'because', 'Spelling fix'],
  [/\bbecuase\b/gi, 'because', 'Spelling fix'],
  [/\bsumary\b/gi, 'summary', 'Spelling fix'],
  [/\bsuammry\b/gi, 'summary', 'Spelling fix'],
  [/\bpreachng\b/gi, 'preaching', 'Spelling fix'],
  [/\bmessge\b/gi, 'message', 'Spelling fix'],
  [/\bmessgae\b/gi, 'message', 'Spelling fix'],
  [/\bforgivness\b/gi, 'forgiveness', 'Spelling fix'],
  [/\bgracefull\b/gi, 'graceful', 'Spelling fix'],
  [/\bdefinately\b/gi, 'definitely', 'Spelling fix'],
  [/\buntill\b/gi, 'until', 'Spelling fix'],
  [/\bwich\b/gi, 'which', 'Spelling fix'],
  [/\bbible\b/g, 'Bible', 'Proper noun capitalization'],
  [/\bgod\b/g, 'God', 'Capitalized reverence'],
  [/\bjesus\b/g, 'Jesus', 'Proper noun capitalization'],
  [/\bchrist\b/g, 'Christ', 'Proper noun capitalization'],
  [/\bholy spirit\b/gi, 'Holy Spirit', 'Proper noun capitalization'],
  [/\bgenesis\b/g, 'Genesis', 'Bible book name capitalization'],
  [/\bpsalm\b/g, 'Psalm', 'Bible book name capitalization'],
  [/\bpsalms\b/g, 'Psalms', 'Bible book name capitalization'],
  [/\bmatthew\b/g, 'Matthew', 'Bible book name capitalization'],
  [/\bjohn\b/g, 'John', 'Bible book name capitalization'],
  [/\bromans\b/g, 'Romans', 'Bible book name capitalization'],
  [/\brevelation\b/g, 'Revelation', 'Bible book name capitalization'],
  [/\bi\b/g, 'I', 'Capitalized pronoun']
];

const TELUGU_FIXES: Array<[RegExp, string, string]> = [
  [/దేవూడు/g, 'దేవుడు', 'Telugu spelling fix'],
  [/దేవుఢు/g, 'దేవుడు', 'Telugu spelling fix'],
  [/యేసూక్రీస్తు/g, 'యేసుక్రీస్తు', 'Telugu spelling fix'],
  [/బైబిలూ/g, 'బైబిలు', 'Telugu spelling fix'],
  [/సమాదనం/g, 'సమాధానం', 'Telugu spelling fix'],
  [/విశ్వాషం/g, 'విశ్వాసం', 'Telugu spelling fix'],
  [/విశ్వాసము/g, 'విశ్వాసము', 'Standard Telugu spelling'],
  [/ప్రర్ధన/g, 'ప్రార్థన', 'Telugu spelling fix'],
  [/ప్రాధన/g, 'ప్రార్థన', 'Telugu spelling fix'],
  [/క్షమాపన/g, 'క్షమాపణ', 'Telugu retroflex ణ fix'],
  [/వాఖ్యం/g, 'వాక్యం', 'Telugu spelling fix'],
  [/ఆరాధణ/g, 'ఆరాధన', 'Telugu spelling fix'],
  [/సృష్టింఛెను/g, 'సృజించెను', 'Telugu spelling fix'],
  [/ఆధియందు/g, 'ఆదియందు', 'Telugu spelling fix'],
  [/([ఀ-౿])\u0C4D{2,}/g, '$1్', 'Removed duplicate halant'],
  [/([\u0C3E-\u0C4C])\1+/g, '$1', 'Removed duplicate Telugu vowel sign']
];

function matchCase(source: string, replacement: string): string {
  if (/^[A-Z]/.test(source) && /^[a-z]/.test(replacement)) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

export function proofreadText(input: string): ProofreadResult {
  const original = String(input || '');
  let corrected = original;
  const changes: ProofreadChange[] = [];

  const recordChange = (from: string, to: string, reason: string) => {
    if (from === to) return;
    if (changes.length < 30 && !changes.some(c => c.from === from && c.to === to)) {
      changes.push({ from, to, reason });
    }
  };

  // 1. Remove invisible junk characters & normalize spaces
  const stripped = corrected.replace(/[\u200B\uFEFF\u00A0]/g, ' ');
  if (stripped !== corrected) {
    recordChange('hidden spacing', 'clean space', 'Removed invisible spacing characters');
    corrected = stripped;
  }

  // 2. Apply Telugu orthography fixes
  for (const [re, to, reason] of TELUGU_FIXES) {
    corrected = corrected.replace(re, (...args) => {
      const m = String(args[0]);
      const next = typeof to === 'string' && to.includes('$1') ? m.replace(re, to) : to;
      if (m !== next) recordChange(m, next, reason);
      return next;
    });
  }

  // 3. Apply English spelling & Scripture capitalization fixes
  for (const [re, to, reason] of ENGLISH_TYPOS) {
    corrected = corrected.replace(re, m => {
      const next = reason.includes('capitalization') || reason.includes('Capitalized') ? to : matchCase(m, to);
      if (m !== next) recordChange(m, next, reason);
      return next;
    });
  }

  // 4. Clean multiple spaces and spacing before/after punctuation
  const beforePunct = corrected;
  corrected = corrected
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([,.;:!?])([^\s\d"'”’)\]])/g, '$1 $2')
    .replace(/^[ \t]+|[ \t]+$/gm, '')
    .trim();
  if (beforePunct.trim() !== corrected && !changes.some(c => c.reason.includes('Spacing'))) {
    recordChange('extra spaces / punctuation', 'tidy spacing', 'Spacing & punctuation cleanup');
  }

  // 5. Capitalize sentence openings for Latin lines
  corrected = corrected.replace(/(^|[.!?]\s+|\n)([a-z])/g, (_full, prefix: string, ch: string) => {
    const up = ch.toUpperCase();
    recordChange(`${prefix}${ch}`, `${prefix}${up}`, 'Sentence capitalization');
    return `${prefix}${up}`;
  });

  return {
    original,
    corrected,
    changes,
    engine: 'local-rules'
  };
}
