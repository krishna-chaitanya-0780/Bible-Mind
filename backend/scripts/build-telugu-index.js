/**
 * Build Telugu Transliteration Database
 * Reads all 66 Telugu Bible books and generates Roman transliterations for every unique word.
 */
const fs = require('fs');
const path = require('path');

const TELUGU_DIR = path.join(__dirname, '../data/telugu');

// Telugu consonants -> Roman transliteration
const CONSONANTS = {
  '\u0C15': 'k', '\u0C16': 'kh', '\u0C17': 'g', '\u0C18': 'gh', '\u0C19': 'ng',
  '\u0C1A': 'ch', '\u0C1B': 'chh', '\u0C1C': 'j', '\u0C1D': 'jh', '\u0C1E': 'ny',
  '\u0C1F': 'T', '\u0C20': 'Th', '\u0C21': 'D', '\u0C22': 'Dh', '\u0C23': 'N',
  '\u0C24': 'th', '\u0C25': 'thh', '\u0C26': 'd', '\u0C27': 'dh', '\u0C28': 'n',
  '\u0C2A': 'p', '\u0C2B': 'ph', '\u0C2C': 'b', '\u0C2D': 'bh', '\u0C2E': 'm',
  '\u0C2F': 'y', '\u0C30': 'r', '\u0C31': 'rr', '\u0C32': 'l', '\u0C33': 'L',
  '\u0C35': 'v', '\u0C36': 'sh', '\u0C37': 'Sh', '\u0C38': 's', '\u0C39': 'h',
};

// Telugu vowels (standalone) -> Roman
const VOWELS = {
  '\u0C05': 'a', '\u0C06': 'aa', '\u0C07': 'i', '\u0C08': 'ee', '\u0C09': 'u',
  '\u0C0A': 'oo', '\u0C0B': 'ru', '\u0C0E': 'e', '\u0C0F': 'ae', '\u0C10': 'ai',
  '\u0C12': 'o', '\u0C13': 'o', '\u0C14': 'au',
};

// Telugu vowel signs (matras) -> Roman (replace inherent 'a')
const MATRAS = {
  '\u0C3E': 'aa', '\u0C3F': 'i', '\u0C40': 'ee', '\u0C41': 'u', '\u0C42': 'oo',
  '\u0C43': 'ru', '\u0C46': 'e', '\u0C47': 'ae', '\u0C48': 'ai',
  '\u0C4A': 'o', '\u0C4B': 'o', '\u0C4C': 'au',
};

const VIRAMA = '\u0C4D'; // Halant
const ANUSVARA = '\u0C02'; // m-sound
const VISARGA = '\u0C03'; // h-sound

function transliterate(teluguWord) {
  let result = '';
  const chars = [...teluguWord]; // Handle surrogate pairs properly

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const next = chars[i + 1];

    if (CONSONANTS[ch]) {
      if (next === VIRAMA) {
        // Consonant + virama = consonant without inherent 'a'
        result += CONSONANTS[ch];
        i++; // skip virama
      } else if (next && MATRAS[next]) {
        // Consonant + matra
        result += CONSONANTS[ch] + MATRAS[next];
        i++; // skip matra
      } else {
        // Consonant with inherent 'a'
        result += CONSONANTS[ch] + 'a';
      }
    } else if (VOWELS[ch]) {
      result += VOWELS[ch];
    } else if (ch === ANUSVARA) {
      result += 'm';
    } else if (ch === VISARGA) {
      result += 'h';
    } else if (MATRAS[ch]) {
      // Standalone matra (shouldn't happen but just in case)
      result += MATRAS[ch];
    } else if (ch === VIRAMA) {
      // Standalone virama - skip
    } else if (/[a-zA-Z0-9]/.test(ch)) {
      result += ch.toLowerCase();
    }
    // Skip other characters (punctuation, etc.)
  }

  return result.toLowerCase();
}

// Generate alternate spellings for common variations
function generateVariants(roman) {
  const variants = new Set([roman]);

  // Common alternate spellings
  const replacements = [
    ['th', 't'], ['dh', 'd'], ['sh', 's'], ['bh', 'b'], ['ph', 'p'],
    ['kh', 'k'], ['gh', 'g'], ['jh', 'j'], ['chh', 'ch'],
    ['aa', 'a'], ['ee', 'i'], ['oo', 'u'], ['ae', 'e'],
    ['Th', 'th'], ['Dh', 'dh'], ['Sh', 'sh'],
    ['T', 't'], ['D', 'd'], ['N', 'n'], ['L', 'l'],
  ];

  for (const [from, to] of replacements) {
    if (roman.includes(from)) {
      variants.add(roman.replace(new RegExp(from, 'g'), to));
    }
  }

  return [...variants].map(v => v.toLowerCase());
}

function main() {
  console.log('📖 Building Telugu Transliteration Database...\n');

  const bookFiles = fs.readdirSync(TELUGU_DIR).filter(f => f.endsWith('.json'));
  console.log(`Found ${bookFiles.length} Telugu book files`);

  const wordSet = new Map(); // teluguWord -> count

  let totalVerses = 0;
  for (const file of bookFiles) {
    const filePath = path.join(TELUGU_DIR, file);
    const book = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    
    for (const chapter of book.chapters) {
      for (const verse of chapter.verses) {
        totalVerses++;
        // Split on whitespace and punctuation
        const words = verse.text
          .replace(/[.,!?;:"""''(){}[\]\/\\–—\-\d]/g, ' ')
          .split(/\s+/)
          .filter(w => w.length >= 2);

        for (const word of words) {
          wordSet.set(word, (wordSet.get(word) || 0) + 1);
        }
      }
    }
  }

  console.log(`Processed ${totalVerses} verses`);
  console.log(`Found ${wordSet.size} unique Telugu words\n`);

  // Generate transliterations
  const romanToTelugu = {}; // roman -> [telugu words]
  let processed = 0;
  let failed = 0;

  for (const [teluguWord, count] of wordSet) {
    const roman = transliterate(teluguWord);
    if (!roman || roman.length < 2) {
      failed++;
      continue;
    }

    const variants = generateVariants(roman);
    
    for (const variant of variants) {
      if (!romanToTelugu[variant]) {
        romanToTelugu[variant] = [];
      }
      if (!romanToTelugu[variant].includes(teluguWord)) {
        romanToTelugu[variant].push(teluguWord);
      }
    }
    processed++;
  }

  // Sort Telugu words by frequency for each roman key
  for (const key of Object.keys(romanToTelugu)) {
    romanToTelugu[key].sort((a, b) => (wordSet.get(b) || 0) - (wordSet.get(a) || 0));
  }

  const output = {
    meta: {
      totalTeluguWords: wordSet.size,
      totalRomanKeys: Object.keys(romanToTelugu).length,
      totalVerses,
      generatedAt: new Date().toISOString(),
      description: 'Roman transliteration -> Telugu word mapping for Bible search'
    },
    words: romanToTelugu
  };

  const outPath = path.join(__dirname, '../data/telugu_transliteration_db.json');
  fs.writeFileSync(outPath, JSON.stringify(output, null, 2), 'utf-8');

  console.log(`✅ Generated transliteration database:`);
  console.log(`   - ${processed} Telugu words processed (${failed} skipped)`);
  console.log(`   - ${Object.keys(romanToTelugu).length} Roman transliteration keys`);
  console.log(`   - Saved to: ${outPath}`);
  console.log(`   - File size: ${(fs.statSync(outPath).size / 1024 / 1024).toFixed(2)} MB`);

  // Sample output
  console.log('\n📝 Sample entries:');
  const samples = ['devudu', 'devuni', 'yesu', 'prema', 'prabhuvu', 'devuDu', 'bhoomiyaakaasamulanu'];
  for (const s of samples) {
    const match = romanToTelugu[s] || romanToTelugu[s.toLowerCase()];
    if (match) {
      console.log(`   ${s} → ${match.slice(0, 3).join(', ')}`);
    }
  }
}

main();
