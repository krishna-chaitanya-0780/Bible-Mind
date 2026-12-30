import fs from 'fs';
import path from 'path';
import { dataStore } from './dataStore';
import { getTeluguVerseText } from './teluguStore';

export type SupportedLang = 'en' | 'te' | 'hi' | 'he' | 'el';

export interface LexiconRecord {
  strongsNumber: string;
  originalWord: string;
  language: 'H' | 'A' | 'G';
  englishMeaning: string;
  gloss: string;
  transliteration: string;
  teluguWord: string;
  teluguMeaning: string;
  hindiWord: string;
  hindiMeaning: string;
  partOfSpeech: string;
  occurrences: number;
  firstOccurrence: string;
  rootWord: string;
}

export interface OccurrenceItem {
  bookId: number;
  bookName: string;
  chapter: number;
  verse: number;
  reference: string;
  originalText: string;
  englishText: string;
  teluguText?: string;
}

export interface VerseWordBreakdown {
  word: string;
  strongsNumber: string;
  lemma: string;
  transliteration: string;
  englishMeaning: string;
  teluguWord: string;
  teluguMeaning: string;
  hindiMeaning: string;
  selectedMeaning: string;
  partOfSpeech: string;
  language: 'Hebrew' | 'Greek' | 'Aramaic';
  strongsTotalOccurrences: number;
  bibleMatchedOccurrences: number;
  verseCount: number;
  firstReference: string;
  matchType: 'exact' | 'prefix-stem' | 'defective-spelling' | 'unmatched';
  sampleOccurrences: OccurrenceItem[];
}

export interface CrossRefPreview {
  bookId: number;
  bookName: string;
  chapter: number;
  verse: number;
  reference: string;
  votes: number;
  previewText: string;
  englishText: string;
  teluguText?: string;
}

export interface VerseStudyResult {
  bookId: number;
  bookName: string;
  chapter: number;
  verse: number;
  reference: string;
  testament: 'old' | 'new';
  originalLanguage: 'Hebrew' | 'Greek';
  originalText: string;
  selectedLanguage: SupportedLang;
  words: VerseWordBreakdown[];
  crossReferences: CrossRefPreview[];
}

const HEBREW_PREFIXES_3 = ['ובה', 'וכה', 'ולה', 'ומה', 'ושה', 'שבה', 'שלה', 'כשה', 'מהא', 'והמ', 'והב'];
const HEBREW_PREFIXES_2 = ['וה', 'וב', 'וכ', 'ול', 'ומ', 'וש', 'בה', 'כה', 'לה', 'מה', 'שה', 'הב', 'המ', 'הכ', 'הל', 'הש'];
const HEBREW_PREFIXES_1 = ['ה', 'ו', 'ב', 'כ', 'ל', 'מ', 'ש'];

const OSIS_TO_BOOK_ID: Record<string, number> = {
  Gen: 1, Exod: 2, Lev: 3, Num: 4, Deut: 5,
  Josh: 6, Judg: 7, Ruth: 8, '1Sam': 9, '2Sam': 10,
  '1Kgs': 11, '2Kgs': 12, '1Chr': 13, '2Chr': 14, Ezra: 15,
  Neh: 16, Esth: 17, Job: 18, Ps: 19, Prov: 20,
  Eccl: 21, Song: 22, Isa: 23, Jer: 24, Lam: 25,
  Ezek: 26, Dan: 27, Hos: 28, Joel: 29, Amos: 30,
  Obad: 31, Jonah: 32, Mic: 33, Nah: 34, Hab: 35,
  Zeph: 36, Hag: 37, Zech: 38, Mal: 39,
  Matt: 40, Mark: 41, Luke: 42, John: 43, Acts: 44,
  Rom: 45, '1Cor': 46, '2Cor': 47, Gal: 48, Eph: 49,
  Phil: 50, Col: 51, '1Thess': 52, '2Thess': 53, '1Tim': 54,
  '2Tim': 55, Titus: 56, Phlm: 57, Heb: 58, Jas: 59,
  '1Pet': 60, '2Pet': 61, '1John': 62, '2John': 63, '3John': 64,
  Jude: 65, Rev: 66
};

const BOOK_ABBR_TO_FULL: Record<string, string> = {
  GEN: 'Genesis', EXO: 'Exodus', LEV: 'Leviticus', NUM: 'Numbers', DEU: 'Deuteronomy',
  JOS: 'Joshua', JDG: 'Judges', RUT: 'Ruth', '1SA': '1 Samuel', '2SA': '2 Samuel',
  '1KI': '1 Kings', '2KI': '2 Kings', '1CH': '1 Chronicles', '2CH': '2 Chronicles',
  EZR: 'Ezra', NEH: 'Nehemiah', EST: 'Esther', JOB: 'Job', PSA: 'Psalms',
  PRO: 'Proverbs', ECC: 'Ecclesiastes', SNG: 'Song of Solomon', ISA: 'Isaiah',
  JER: 'Jeremiah', LAM: 'Lamentations', EZK: 'Ezekiel', DAN: 'Daniel',
  HOS: 'Hosea', JOL: 'Joel', AMO: 'Amos', OBA: 'Obadiah', JON: 'Jonah',
  MIC: 'Micah', NAH: 'Nahum', HAB: 'Habakkuk', ZEP: 'Zephaniah',
  HAG: 'Haggai', ZEC: 'Zechariah', MAL: 'Malachi',
  MAT: 'Matthew', MRK: 'Mark', LUK: 'Luke', JHN: 'John', ACT: 'Acts',
  ROM: 'Romans', '1CO': '1 Corinthians', '2CO': '2 Corinthians', GAL: 'Galatians',
  EPH: 'Ephesians', PHP: 'Philippians', COL: 'Colossians', '1TH': '1 Thessalonians',
  '2TH': '2 Thessalonians', '1TI': '1 Timothy', '2TI': '2 Timothy', TIT: 'Titus',
  PHM: 'Philemon', HEB: 'Hebrews', JAS: 'James', '1PE': '1 Peter', '2PE': '2 Peter',
  '1JN': '1 John', '2JN': '2 John', '3JN': '3 John', JUD: 'Jude', REV: 'Revelation'
};

export function normalizeHebrewToken(input: string): string {
  return (input || '')
    .replace(/[\u0591-\u05C7]/g, '') // nikkud & cantillation + sof pasuq
    .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '') // bidi/BOM
    .replace(/[^\u05D0-\u05EA]/g, '') // keep pure Hebrew consonants
    .trim();
}

export function stripMatresLectionis(hebrew: string): string {
  // Collapse optional waw/yod vowel letters only for fallback matching (e.g. אלוהים -> אלהים)
  if (hebrew.length <= 3) return hebrew;
  const first = hebrew[0];
  const last = hebrew[hebrew.length - 1];
  const middle = hebrew.slice(1, -1).replace(/[וי]/g, '');
  return first + middle + last;
}

export function normalizeGreekToken(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ς/g, 'σ')
    .replace(/[^\u0370-\u03FF\u1F00-\u1FFF]/g, '')
    .replace(/[^\u03B1-\u03C9]/g, '')
    .trim();
}

function normalizeStrongs(raw: string): string {
  const trimmed = (raw || '').trim().toUpperCase();
  if (!trimmed) return '';
  const prefix = ['H', 'G', 'A'].includes(trimmed[0]) ? trimmed[0] : 'H';
  const digits = (['H', 'G', 'A'].includes(trimmed[0]) ? trimmed.slice(1) : trimmed).replace(/\D/g, '');
  if (!digits) return trimmed;
  if (prefix === 'G') return `G${parseInt(digits, 10)}`;
  return `${prefix}${digits.padStart(4, '0')}`;
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function extractTransliterationFromGloss(gloss: string): string {
  if (!gloss) return '';
  const firstLine = gloss.split('\n')[0].trim();
  const m = firstLine.match(/^([A-Za-z'’-]+(?:\s*\([^)]+\))?)/);
  if (!m) return '';
  return m[1].trim().slice(0, 48);
}

function cleanShortEnglishMeaning(raw: string): string {
  if (!raw) return '';
  const firstLine = raw.split('\n')[0].trim();
  // Remove leading Hebrew transliteration header like `bara' (baw-raw') v.`
  let cleaned = firstLine.replace(/^[A-Za-z'’-]+\s+\([^)]+\)\s*[a-z/.-]*\s*/i, '').trim();
  if (!cleaned) {
    const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
    cleaned = (lines[1] || lines[0] || '').replace(/^\d+\.\s*/, '');
  }
  cleaned = cleaned.replace(/\s*\(at large$/i, '').replace(/,\s*$/, '').trim();
  if (cleaned.length > 120) cleaned = `${cleaned.slice(0, 117)}…`;
  return cleaned;
}

function formatFirstReference(ref: string): string {
  if (!ref) return '';
  const m = ref.trim().match(/^([A-Z0-9]+)\s+(\d+:\d+)/i);
  if (!m) return ref.trim();
  const full = BOOK_ABBR_TO_FULL[m[1].toUpperCase()];
  return full ? `${full} ${m[2]}` : ref.trim();
}

function splitOriginalVerse(text: string, isOT: boolean): string[] {
  if (!text) return [];
  // Replace maqqef / dash separators with spaces so hyphenated Hebrew compounds split accurately
  const prepared = text
    .replace(/[\u05BE\u05C0\u05C3]/g, ' ')
    .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '');
  const parts = prepared.split(/\s+/).map(p => p.trim()).filter(Boolean);
  return parts.filter(p => (isOT ? normalizeHebrewToken(p).length >= 1 : normalizeGreekToken(p).length >= 1));
}

function pickBestEntry(entries: LexiconRecord[] | undefined): LexiconRecord | undefined {
  if (!entries || entries.length === 0) return undefined;
  return [...entries].sort((a, b) => {
    // Prefer Hebrew over Aramaic for OT lemmas when counts tie, and higher occurrence count
    const aHasMeaning = a.teluguMeaning ? 1 : 0;
    const bHasMeaning = b.teluguMeaning ? 1 : 0;
    if (bHasMeaning !== aHasMeaning) return bHasMeaning - aHasMeaning;
    if (a.language !== b.language) {
      if (a.language === 'H') return -1;
      if (b.language === 'H') return 1;
    }
    return (b.occurrences || 0) - (a.occurrences || 0);
  })[0];
}

class BibleStudyEngine {
  private lexiconByStrongs = new Map<string, LexiconRecord>();
  private hebrewExactIndex = new Map<string, LexiconRecord[]>();
  private hebrewDefectiveIndex = new Map<string, LexiconRecord[]>();
  private greekExactIndex = new Map<string, LexiconRecord[]>();
  private bibleHebrewOccurrences = new Map<string, { total: number; verseKeys: string[] }>();
  private bibleGreekOccurrences = new Map<string, { total: number; verseKeys: string[] }>();
  private tskIndex = new Map<string, Array<{ bookId: number; bookName: string; chapter: number; verse: number; votes: number }>>();
  private initialized = false;

  init(): void {
    if (this.initialized) return;
    const t0 = Date.now();
    this.loadLexicon();
    this.buildWholeBibleOccurrenceIndex();
    this.loadTSKCrossReferences();
    this.initialized = true;
    console.log(
      `📚 BibleStudyEngine ready in ${Date.now() - t0}ms ` +
        `(lexicon=${this.lexiconByStrongs.size}, heTokens=${this.bibleHebrewOccurrences.size}, grTokens=${this.bibleGreekOccurrences.size}, tsk=${this.tskIndex.size})`
    );
  }

  private addToMap<T>(map: Map<string, T[]>, key: string, item: T): void {
    if (!key) return;
    const arr = map.get(key);
    if (arr) {
      arr.push(item);
    } else {
      map.set(key, [item]);
    }
  }

  private loadLexicon(): void {
    // 1. Seed from dataStore's HebrewStrongs & GreekStrongs (has real occurrences & firstOccurrence)
    for (const def of dataStore.getAllStrongs()) {
      const id = normalizeStrongs(def.strongsNumber);
      if (!id) continue;
      const ml = dataStore.getStrongsMultiLang(id);
      const record: LexiconRecord = {
        strongsNumber: id,
        originalWord: def.word || '',
        language: def.language,
        englishMeaning: cleanShortEnglishMeaning(def.gloss),
        gloss: def.gloss || '',
        transliteration: extractTransliterationFromGloss(def.gloss),
        teluguWord: '',
        teluguMeaning: ml?.telugu || '',
        hindiWord: '',
        hindiMeaning: ml?.hindi || '',
        partOfSpeech: def.partOfSpeech || '',
        occurrences: def.occurrences || 0,
        firstOccurrence: formatFirstReference(def.firstOccurrence || ''),
        rootWord: def.rootWord || ''
      };
      this.lexiconByStrongs.set(id, record);
    }

    // 2. Enrich with StrongsWithTelugu.csv (clean Telugu words, Telugu meanings & concise English)
    const swtPath = path.join(__dirname, '../../data/StrongsWithTelugu.csv');
    if (fs.existsSync(swtPath)) {
      const lines = fs.readFileSync(swtPath, 'utf-8').split('\n');
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const parts = parseCSVLine(line);
        if (parts.length < 5) continue;
        const id = normalizeStrongs(parts[0]);
        if (!id) continue;
        const existing = this.lexiconByStrongs.get(id);
        const orig = parts[1] || existing?.originalWord || '';
        const eng = parts[2] || '';
        const teWord = parts[3] || '';
        const teMeaning = parts[4] || '';
        const langChar: 'H' | 'A' | 'G' = id.startsWith('G') ? 'G' : id.startsWith('A') ? 'A' : 'H';

        const cleanedEng = cleanShortEnglishMeaning(eng);
        const validTeMeaning = teMeaning && teMeaning !== 'అర్థం తెలియదు' ? teMeaning : '';

        if (existing) {
          if (!existing.originalWord && orig) existing.originalWord = orig;
          if (cleanedEng && (!existing.englishMeaning || cleanedEng.length < existing.englishMeaning.length || existing.englishMeaning.includes('('))) {
            // Avoid overwriting with broken fragment if original looks cleaner
            if (!cleanedEng.endsWith('at large') && cleanedEng.length >= 2) {
              existing.englishMeaning = cleanedEng;
            }
          }
          if (teWord) existing.teluguWord = teWord;
          if (validTeMeaning) existing.teluguMeaning = validTeMeaning;
          if (!existing.transliteration && eng) {
            existing.transliteration = extractTransliterationFromGloss(eng);
          }
        } else {
          this.lexiconByStrongs.set(id, {
            strongsNumber: id,
            originalWord: orig,
            language: langChar,
            englishMeaning: cleanedEng,
            gloss: eng,
            transliteration: extractTransliterationFromGloss(eng),
            teluguWord: teWord,
            teluguMeaning: validTeMeaning,
            hindiWord: '',
            hindiMeaning: '',
            partOfSpeech: '',
            occurrences: 0,
            firstOccurrence: '',
            rootWord: ''
          });
        }
      }
    }

    // 3. Build occurrence totals from StrongsConcordance-EnglishTelugu.csv when missing
    const concPath = path.join(__dirname, '../../data/StrongsConcordance-EnglishTelugu.csv');
    if (fs.existsSync(concPath)) {
      const lines = fs.readFileSync(concPath, 'utf-8').split('\n');
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const parts = parseCSVLine(line);
        if (parts.length < 8) continue;
        const id = normalizeStrongs(parts[0]);
        const occ = parseInt(parts[7], 10) || 0;
        const rec = this.lexiconByStrongs.get(id);
        if (rec) {
          if (occ > rec.occurrences) rec.occurrences = occ;
          if (!rec.partOfSpeech && parts[4]) rec.partOfSpeech = parts[4];
          if (!rec.teluguMeaning && parts[6]) rec.teluguMeaning = parts[6];
        }
      }
    }

    // 4. Add TeluguHindiStrongs.csv Hindi entries where missing
    const thsPath = path.join(__dirname, '../../data/TeluguHindiStrongs.csv');
    if (fs.existsSync(thsPath)) {
      const lines = fs.readFileSync(thsPath, 'utf-8').split('\n');
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const parts = parseCSVLine(line);
        if (parts.length < 5) continue;
        const id = normalizeStrongs(parts[0]);
        const rec = this.lexiconByStrongs.get(id);
        if (!rec) continue;
        if (!rec.teluguWord && parts[1]) rec.teluguWord = parts[1];
        if (!rec.teluguMeaning && parts[2]) rec.teluguMeaning = parts[2];
        if (!rec.hindiWord && parts[3]) rec.hindiWord = parts[3];
        if (!rec.hindiMeaning && parts[4]) rec.hindiMeaning = parts[4];
      }
    }

    // 5. Seed canonical Hebrew direct object marker H0853 cleanly
    if (!this.lexiconByStrongs.has('H0853')) {
      this.lexiconByStrongs.set('H0853', {
        strongsNumber: 'H0853',
        originalWord: 'אֵת',
        language: 'H',
        englishMeaning: 'direct object marker (Aleph-Tav)',
        gloss: 'eth — marks the definite direct object',
        transliteration: 'eth',
        teluguWord: 'ఏత్',
        teluguMeaning: 'నిర్దిష్ట కర్మ సూచిక (ఆలెఫ్-తావ్)',
        hindiWord: 'एत',
        hindiMeaning: 'निश्चित कर्म सूचक',
        partOfSpeech: 'particle',
        occurrences: 10978,
        firstOccurrence: 'Genesis 1:1',
        rootWord: ''
      });
    } else {
      const eth = this.lexiconByStrongs.get('H0853')!;
      if (!eth.teluguMeaning) eth.teluguMeaning = 'నిర్దిష్ట కర్మ సూచిక (ఆలెఫ్-తావ్)';
      if (!eth.englishMeaning) eth.englishMeaning = 'direct object marker (Aleph-Tav)';
    }

    // 6. Populate normalized exact + defective-spelling indices (splitting multi-lemma headwords)
    for (const rec of this.lexiconByStrongs.values()) {
      const headwords = rec.originalWord.split(/[\s,;/]+/).filter(Boolean);
      if (rec.language === 'G') {
        for (const hw of headwords) {
          const norm = normalizeGreekToken(hw);
          if (norm.length >= 1) {
            this.addToMap(this.greekExactIndex, norm, rec);
          }
        }
      } else {
        for (const hw of headwords) {
          const norm = normalizeHebrewToken(hw);
          if (norm.length >= 1) {
            this.addToMap(this.hebrewExactIndex, norm, rec);
            const def = stripMatresLectionis(norm);
            if (def && def !== norm && def.length >= 2) {
              this.addToMap(this.hebrewDefectiveIndex, def, rec);
            }
          }
        }
      }
    }
  }

  private buildWholeBibleOccurrenceIndex(): void {
    const allVerses = dataStore.getAllVerses();
    for (const verse of allVerses) {
      const key = `${verse.bookId}-${verse.chapter}-${verse.verse}`;
      const isOT = verse.bookId <= 39;

      if (isOT && verse.hebrewText) {
        const seen = new Set<string>();
        const tokens = splitOriginalVerse(verse.hebrewText, true);
        for (const raw of tokens) {
          const norm = normalizeHebrewToken(raw);
          if (!norm) continue;
          let entry = this.bibleHebrewOccurrences.get(norm);
          if (!entry) {
            entry = { total: 0, verseKeys: [] };
            this.bibleHebrewOccurrences.set(norm, entry);
          }
          entry.total++;
          if (!seen.has(norm)) {
            seen.add(norm);
            entry.verseKeys.push(key);
          }
        }
      } else if (!isOT && verse.greekText) {
        const seen = new Set<string>();
        const tokens = splitOriginalVerse(verse.greekText, false);
        for (const raw of tokens) {
          const norm = normalizeGreekToken(raw);
          if (!norm) continue;
          let entry = this.bibleGreekOccurrences.get(norm);
          if (!entry) {
            entry = { total: 0, verseKeys: [] };
            this.bibleGreekOccurrences.set(norm, entry);
          }
          entry.total++;
          if (!seen.has(norm)) {
            seen.add(norm);
            entry.verseKeys.push(key);
          }
        }
      }
    }
  }

  private loadTSKCrossReferences(): void {
    const filePath = path.join(__dirname, '../../data/cross_references.txt');
    if (!fs.existsSync(filePath)) return;
    const lines = fs.readFileSync(filePath, 'utf-8').split('\n');
    for (const line of lines) {
      if (!line.trim() || line.startsWith('From Verse') || line.startsWith('#')) continue;
      const [fromOSIS, toOSIS, votesStr] = line.split('\t');
      if (!fromOSIS || !toOSIS) continue;
      const fromParts = fromOSIS.split('-')[0].split('.');
      const toParts = toOSIS.split('-')[0].split('.');
      if (fromParts.length < 3 || toParts.length < 3) continue;
      const fb = OSIS_TO_BOOK_ID[fromParts[0]];
      const fc = parseInt(fromParts[1], 10);
      const fv = parseInt(fromParts[2], 10);
      const tb = OSIS_TO_BOOK_ID[toParts[0]];
      const tc = parseInt(toParts[1], 10);
      const tv = parseInt(toParts[2], 10);
      if (!fb || !tb || [fc, fv, tc, tv].some(Number.isNaN)) continue;

      const key = `${fb}-${fc}-${fv}`;
      const book = dataStore.getBook(tb);
      const item = {
        bookId: tb,
        bookName: book?.bookName || `Book ${tb}`,
        chapter: tc,
        verse: tv,
        votes: parseInt(votesStr, 10) || 0
      };
      this.addToMap(this.tskIndex, key, item);
    }
    for (const list of this.tskIndex.values()) {
      list.sort((a, b) => b.votes - a.votes);
    }
  }

  public lookupOriginalWord(rawWord: string, isOT: boolean): {
    record: LexiconRecord | null;
    matchType: 'exact' | 'prefix-stem' | 'defective-spelling' | 'unmatched';
    matchedStem: string;
  } {
    this.init();
    if (isOT) {
      const norm = normalizeHebrewToken(rawWord);
      if (!norm) return { record: null, matchType: 'unmatched', matchedStem: '' };

      // 1. Exact Hebrew match
      const exact = pickBestEntry(this.hebrewExactIndex.get(norm));
      if (exact) return { record: exact, matchType: 'exact', matchedStem: norm };

      // 2. Defective spelling match (exact word, optional waw/yod)
      const def = stripMatresLectionis(norm);
      const defMatch = pickBestEntry(this.hebrewDefectiveIndex.get(def));
      if (defMatch && def.length >= 3) {
        return { record: defMatch, matchType: 'defective-spelling', matchedStem: norm };
      }

      // 3. Morphological prefix stripping (longest valid stem >= 2 consonants)
      const tryPrefixes = (prefixes: string[]) => {
        const candidates: Array<{ stem: string; rec: LexiconRecord; defective: boolean }> = [];
        for (const p of prefixes) {
          if (norm.startsWith(p) && norm.length - p.length >= 2) {
            const stem = norm.slice(p.length);
            const rec = pickBestEntry(this.hebrewExactIndex.get(stem));
            if (rec) {
              candidates.push({ stem, rec, defective: false });
              continue;
            }
            const stemDef = stripMatresLectionis(stem);
            if (stemDef.length >= 3) {
              const dRec = pickBestEntry(this.hebrewDefectiveIndex.get(stemDef));
              if (dRec) candidates.push({ stem, rec: dRec, defective: true });
            }
          }
        }
        if (candidates.length === 0) return null;
        candidates.sort((a, b) => {
          if (a.defective !== b.defective) return a.defective ? 1 : -1;
          if (b.stem.length !== a.stem.length) return b.stem.length - a.stem.length;
          return (b.rec.occurrences || 0) - (a.rec.occurrences || 0);
        });
        return candidates[0];
      };

      // Prefer single prefix first (so בראשית -> ראשית, השמים -> שמים, הארץ -> ארץ)
      const p1 = tryPrefixes(HEBREW_PREFIXES_1);
      if (p1) return { record: p1.rec, matchType: p1.defective ? 'defective-spelling' : 'prefix-stem', matchedStem: p1.stem };

      const p2 = tryPrefixes(HEBREW_PREFIXES_2);
      if (p2) return { record: p2.rec, matchType: p2.defective ? 'defective-spelling' : 'prefix-stem', matchedStem: p2.stem };

      const p3 = tryPrefixes(HEBREW_PREFIXES_3);
      if (p3) return { record: p3.rec, matchType: p3.defective ? 'defective-spelling' : 'prefix-stem', matchedStem: p3.stem };

      return { record: null, matchType: 'unmatched', matchedStem: norm };
    }

    const norm = normalizeGreekToken(rawWord);
    if (!norm) return { record: null, matchType: 'unmatched', matchedStem: '' };
    const exact = pickBestEntry(this.greekExactIndex.get(norm));
    if (exact) return { record: exact, matchType: 'exact', matchedStem: norm };
    return { record: null, matchType: 'unmatched', matchedStem: norm };
  }

  public getOccurrencesByToken(
    query: string,
    isOT: boolean,
    limit: number = 30,
    lang: SupportedLang = 'en'
  ): { totalCount: number; verseCount: number; occurrences: OccurrenceItem[] } {
    this.init();
    const norm = isOT ? normalizeHebrewToken(query) : normalizeGreekToken(query);
    if (!norm) return { totalCount: 0, verseCount: 0, occurrences: [] };

    const index = isOT ? this.bibleHebrewOccurrences : this.bibleGreekOccurrences;
    const directKeys = new Set<string>();
    let totalCount = 0;

    const addBucket = (k: string) => {
      const b = index.get(k);
      if (!b) return;
      totalCount += b.total;
      for (const vk of b.verseKeys) directKeys.add(vk);
    };

    addBucket(norm);

    // For Hebrew, also count exact prefixed occurrences (e.g. הארץ, בארץ, לארץ, וארץ)
    if (isOT && norm.length >= 2) {
      const allowedPrefixes = new Set([...HEBREW_PREFIXES_1, ...HEBREW_PREFIXES_2]);
      for (const p of allowedPrefixes) {
        addBucket(p + norm);
      }
      // Also defective spelling match (e.g. אלהים vs אלוהים)
      const def = stripMatresLectionis(norm);
      if (def !== norm && def.length >= 3) {
        addBucket(def);
        for (const p of HEBREW_PREFIXES_1) addBucket(p + def);
      }
    }

    const orderedKeys = Array.from(directKeys).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    const slice = orderedKeys.slice(0, Math.min(Math.max(limit, 1), 300));
    const occurrences: OccurrenceItem[] = [];
    for (const key of slice) {
      const [bStr, cStr, vStr] = key.split('-');
      const bookId = parseInt(bStr, 10);
      const chapter = parseInt(cStr, 10);
      const verse = parseInt(vStr, 10);
      const vObj = dataStore.getVerse(bookId, chapter, verse);
      if (!vObj) continue;
      occurrences.push({
        bookId,
        bookName: vObj.bookName,
        chapter,
        verse,
        reference: `${vObj.bookName} ${chapter}:${verse}`,
        originalText: isOT ? vObj.hebrewText : vObj.greekText,
        englishText: vObj.kjvText || vObj.webText || '',
        teluguText: lang === 'te' ? getTeluguVerseText(bookId, chapter, verse) : undefined
      });
    }

    return {
      totalCount,
      verseCount: orderedKeys.length,
      occurrences
    };
  }

  public getCrossReferencesWithPreview(
    bookId: number,
    chapter: number,
    verse: number,
    lang: SupportedLang = 'en',
    limit: number = 500
  ): CrossRefPreview[] {
    this.init();
    const key = `${bookId}-${chapter}-${verse}`;
    const allRefs = this.tskIndex.get(key) || [];
    const rawRefs = limit > 0 ? allRefs.slice(0, limit) : allRefs;
    return rawRefs.map(r => {
      const vObj = dataStore.getVerse(r.bookId, r.chapter, r.verse);
      const englishText = vObj?.kjvText || vObj?.webText || '';
      const teluguText = getTeluguVerseText(r.bookId, r.chapter, r.verse);
      let previewText = englishText;
      if (lang === 'te' && teluguText) previewText = teluguText;
      else if (lang === 'he' && vObj?.hebrewText) previewText = vObj.hebrewText;
      else if (lang === 'el' && vObj?.greekText) previewText = vObj.greekText;
      return {
        bookId: r.bookId,
        bookName: r.bookName,
        chapter: r.chapter,
        verse: r.verse,
        reference: `${r.bookName} ${r.chapter}:${r.verse}`,
        votes: r.votes,
        previewText,
        englishText,
        teluguText: teluguText || undefined
      };
    });
  }

  public getVerseStudy(
    bookId: number,
    chapter: number,
    verse: number,
    lang: SupportedLang = 'te'
  ): VerseStudyResult | null {
    this.init();
    const verseObj = dataStore.getVerse(bookId, chapter, verse);
    if (!verseObj) return null;
    const book = dataStore.getBook(bookId);
    const bookName = book?.bookName || verseObj.bookName;
    const isOT = bookId <= 39;
    const originalText = isOT ? verseObj.hebrewText : verseObj.greekText;
    const tokens = splitOriginalVerse(originalText, isOT);

    let words: VerseWordBreakdown[] = tokens.map(token => {
      const { record, matchType, matchedStem } = this.lookupOriginalWord(token, isOT);
      const lookupKey = matchedStem || (isOT ? normalizeHebrewToken(token) : normalizeGreekToken(token));
      const occInfo = this.getOccurrencesByToken(lookupKey, isOT, 5, lang);

      const englishMeaning = record?.englishMeaning || '';
      const teluguMeaning = record?.teluguMeaning || '';
      const hindiMeaning = record?.hindiMeaning || '';
      let selectedMeaning = englishMeaning;
      if (lang === 'te') selectedMeaning = teluguMeaning || englishMeaning;
      else if (lang === 'hi') selectedMeaning = hindiMeaning || englishMeaning;

      return {
        word: token,
        strongsNumber: record?.strongsNumber || '',
        lemma: record?.originalWord || token,
        transliteration: record?.transliteration || '',
        englishMeaning,
        teluguWord: record?.teluguWord || '',
        teluguMeaning,
        hindiMeaning,
        selectedMeaning,
        partOfSpeech: record?.partOfSpeech || '',
        language: isOT ? 'Hebrew' : 'Greek',
        strongsTotalOccurrences: record?.occurrences || occInfo.totalCount,
        bibleMatchedOccurrences: occInfo.totalCount,
        verseCount: occInfo.verseCount,
        firstReference: record?.firstOccurrence || occInfo.occurrences[0]?.reference || '',
        matchType,
        sampleOccurrences: occInfo.occurrences.slice(0, 4)
      };
    });

    // When a verse lacks inline Greek NT text in AlamoPolyglot.csv, provide lexicon-matched Greek key words
    if (words.length === 0 && !isOT) {
      const teluguText = getTeluguVerseText(bookId, chapter, verse);
      words = this.buildGreekKeywordFallback(verseObj.kjvText || verseObj.webText || '', teluguText, lang);
    }

    const crossReferences = this.getCrossReferencesWithPreview(bookId, chapter, verse, lang, 0);

    return {
      bookId,
      bookName,
      chapter,
      verse,
      reference: `${bookName} ${chapter}:${verse}`,
      testament: isOT ? 'old' : 'new',
      originalLanguage: isOT ? 'Hebrew' : 'Greek',
      originalText: originalText || (isOT ? '' : verseObj.hebrewText || ''),
      selectedLanguage: lang,
      words,
      crossReferences
    };
  }

  private buildGreekKeywordFallback(englishText: string, teluguText: string, lang: SupportedLang): VerseWordBreakdown[] {
    const CORE_GREEK_CONCEPTS: Array<{ match: RegExp; strongs: string; glossEn: string }> = [
      { match: /\b(beginning|first)\b/i, strongs: 'G746', glossEn: 'beginning, origin' },
      { match: /\b(word|saying)\b/i, strongs: 'G3056', glossEn: 'word, divine utterance (logos)' },
      { match: /\b(god)\b/i, strongs: 'G2316', glossEn: 'God, deity' },
      { match: /\b(lord)\b/i, strongs: 'G2962', glossEn: 'Lord, master' },
      { match: /\b(jesus)\b/i, strongs: 'G2424', glossEn: 'Jesus (salvation)' },
      { match: /\b(christ)\b/i, strongs: 'G5547', glossEn: 'Christ, Anointed One' },
      { match: /\b(spirit)\b/i, strongs: 'G4151', glossEn: 'Spirit, breath' },
      { match: /\b(love|beloved)\b/i, strongs: 'G26', glossEn: 'love (agape)' },
      { match: /\b(faith|believe)\b/i, strongs: 'G4102', glossEn: 'faith, trust' },
      { match: /\b(hope)\b/i, strongs: 'G1680', glossEn: 'hope, confident expectation' },
      { match: /\b(peace)\b/i, strongs: 'G1515', glossEn: 'peace, wholeness (eirene)' },
      { match: /\b(grace)\b/i, strongs: 'G5485', glossEn: 'grace, unmerited favor' },
      { match: /\b(joy|rejoice)\b/i, strongs: 'G5463', glossEn: 'rejoice, gladness' },
      { match: /\b(life|live)\b/i, strongs: 'G2222', glossEn: 'life (zoe)' },
      { match: /\b(light)\b/i, strongs: 'G5457', glossEn: 'light (phos)' },
      { match: /\b(truth|true)\b/i, strongs: 'G225', glossEn: 'truth (aletheia)' },
      { match: /\b(save|salvation)\b/i, strongs: 'G4982', glossEn: 'save, restore' },
      { match: /\b(world)\b/i, strongs: 'G2889', glossEn: 'world, cosmos' },
      { match: /\b(heaven)\b/i, strongs: 'G3772', glossEn: 'heaven, sky' },
      { match: /\b(heart)\b/i, strongs: 'G2588', glossEn: 'heart, inner self' },
      { match: /\b(pray|prayer|supplication)\b/i, strongs: 'G4335', glossEn: 'prayer' },
      { match: /\b(forgive|forgiveness)\b/i, strongs: 'G859', glossEn: 'forgiveness, release' },
      { match: /\b(strength|strengtheneth|strong)\b/i, strongs: 'G1743', glossEn: 'empower, strengthen' },
      { match: /\b(anxious|careful|worry)\b/i, strongs: 'G3309', glossEn: 'anxious care' },
      { match: /\b(kingdom)\b/i, strongs: 'G932', glossEn: 'kingdom, reign' },
      { match: /\b(righteousness|righteous)\b/i, strongs: 'G1343', glossEn: 'righteousness, justice' },
      { match: /\b(mercy|merciful)\b/i, strongs: 'G1656', glossEn: 'mercy, compassion' },
      { match: /\b(blessed)\b/i, strongs: 'G3107', glossEn: 'blessed, deeply happy' },
      { match: /\b(comfort)\b/i, strongs: 'G3874', glossEn: 'comfort, encouragement' },
      { match: /\b(wisdom)\b/i, strongs: 'G4678', glossEn: 'wisdom (sophia)' }
    ];

    const results: VerseWordBreakdown[] = [];
    const seen = new Set<string>();

    const pushRec = (rec: LexiconRecord, glossFallback?: string) => {
      if (seen.has(rec.strongsNumber)) return;
      seen.add(rec.strongsNumber);
      const englishMeaning =
        glossFallback ||
        (/^[A-Za-z]/.test(rec.englishMeaning) ? rec.englishMeaning : '');
      const selectedMeaning =
        lang === 'te'
          ? rec.teluguMeaning || englishMeaning
          : lang === 'hi'
          ? rec.hindiMeaning || englishMeaning
          : englishMeaning || rec.teluguMeaning;
      const occInfo = this.getOccurrencesByToken(rec.originalWord, false, 4, lang);
      results.push({
        word: rec.originalWord,
        strongsNumber: rec.strongsNumber,
        lemma: rec.originalWord,
        transliteration: rec.teluguWord || rec.transliteration || '',
        englishMeaning: englishMeaning || rec.teluguMeaning,
        teluguWord: rec.teluguWord,
        teluguMeaning: rec.teluguMeaning,
        hindiMeaning: rec.hindiMeaning,
        selectedMeaning,
        partOfSpeech: rec.partOfSpeech,
        language: 'Greek',
        strongsTotalOccurrences: rec.occurrences || occInfo.totalCount,
        bibleMatchedOccurrences: occInfo.totalCount,
        verseCount: occInfo.verseCount,
        firstReference: rec.firstOccurrence || occInfo.occurrences[0]?.reference || '',
        matchType: 'prefix-stem',
        sampleOccurrences: occInfo.occurrences.slice(0, 4)
      });
    };

    for (const c of CORE_GREEK_CONCEPTS) {
      if (results.length >= 6) break;
      if (c.match.test(englishText)) {
        const rec = this.lexiconByStrongs.get(c.strongs);
        if (rec) pushRec(rec, c.glossEn);
      }
    }

    // Secondary pass: match exact Telugu meanings present inside the Telugu NT verse
    if (results.length < 4 && teluguText) {
      for (const rec of this.lexiconByStrongs.values()) {
        if (results.length >= 6) break;
        if (rec.language !== 'G') continue;
        const tm = (rec.teluguMeaning || '').trim();
        if (tm.length >= 3 && !tm.includes(' ') && teluguText.includes(tm)) {
          pushRec(rec);
        }
      }
    }

    return results;
  }

  public getLexiconEntry(strongsNumber: string): LexiconRecord | null {
    this.init();
    return this.lexiconByStrongs.get(normalizeStrongs(strongsNumber)) || null;
  }
}

export const bibleStudyEngine = new BibleStudyEngine();
