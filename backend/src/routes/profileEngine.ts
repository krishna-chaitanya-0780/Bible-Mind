import { Router, Request, Response } from 'express';
import { appStore, generateId, ReflectionRecord, YearPromiseRecord } from '../services/appStore';
import { bibleStudyEngine, SupportedLang } from '../services/bibleStudyEngine';
import { dataStore } from '../services/dataStore';
import { pickImageForTheme } from '../services/imageLibrary';
import { getRequestOwnerId } from '../services/localAuth';
import { getTeluguVerseText } from '../services/teluguStore';

const router = Router();

interface CuratedVerse {
  bookId: number;
  chapter: number;
  verse: number;
  themes: string[];
  keywords: string[];
  imageThemes: string[];
  fontSuggestion: string;
  reasonEn: string;
  reasonTe: string;
}

const BEHAVIORAL_LIBRARY: CuratedVerse[] = [
  // Peace / Anxiety / Stress
  {
    bookId: 50, chapter: 4, verse: 6,
    themes: ['anxiety', 'stress', 'peace', 'overwhelm'],
    keywords: ['anxious', 'worry', 'worried', 'stress', 'tension', 'panic', 'restless', 'mind', 'భయం', 'ఆందోళన', 'చింత', 'ఒత్తిడి'],
    imageThemes: ['peace', 'stillness', 'rest'],
    fontSuggestion: 'Newsreader',
    reasonEn: 'When your mind keeps looping over tomorrow, this verse redirects nervous energy into specific, honest prayer instead of carrying it alone.',
    reasonTe: 'రేపటి గురించి మనసు కలవరపడుతున్నప్పుడు, ఆ భారాన్ని ఒంటరిగా మోయకుండా ప్రతి అవసరాన్ని ప్రార్థనలో దేవుని ముందుంచమని ఈ వాక్యం ఓదార్పునిస్తుంది.'
  },
  {
    bookId: 19, chapter: 46, verse: 10,
    themes: ['peace', 'stillness', 'anxiety', 'burnout'],
    keywords: ['tired', 'burnout', 'noise', 'calm', 'stop', 'still', 'quiet', 'శాంతి', 'అలసట', 'నిశ్శబ్దం'],
    imageThemes: ['stillness', 'peace', 'Psalm 46:10'],
    fontSuggestion: 'Cormorant Garamond',
    reasonEn: 'Before making another exhausting effort, this verse gives permission to pause and let God stay sovereign over what you cannot control.',
    reasonTe: 'నీ నియంత్రణలో లేని విషయాలపై అలసిపోయినప్పుడు, కాసేపు ఆగి “నేనే దేవుడను” అనే ఆయన సార్వభౌమత్వాన్ని విశ్వసించమని ఈ వచనం పిలుస్తుంది.'
  },
  {
    bookId: 40, chapter: 11, verse: 28,
    themes: ['exhaustion', 'rest', 'peace', 'grief', 'burnout'],
    keywords: ['heavy', 'exhausted', 'weary', 'tired', 'burden', 'sleep', 'rest', 'భారం', 'విశ్రాంతి', 'అలసి'],
    imageThemes: ['rest', 'peace', 'comfort'],
    fontSuggestion: 'Literata',
    reasonEn: 'You do not have to earn rest by proving your strength first. This invitation is addressed specifically to people carrying heavy, unseen weight.',
    reasonTe: 'ఇతరులకు కనిపించని భారాలు మోస్తున్నప్పుడు, నీ బలం నిరూపించుకోవాల్సిన అవసరం లేదు — విశ్రాంతి కోసం నేరుగా రమ్మని యేసు పిలుస్తున్నాడు.'
  },
  // Grief / Comfort / Loss / Loneliness
  {
    bookId: 19, chapter: 34, verse: 18,
    themes: ['grief', 'loneliness', 'comfort', 'sadness'],
    keywords: ['sad', 'cry', 'crying', 'broken', 'heartbroken', 'alone', 'lonely', 'loss', 'died', 'pain', 'దుఃఖం', 'ఒంటరి', 'బాధ', 'ఏడుపు'],
    imageThemes: ['grief', 'comfort', 'dark-season'],
    fontSuggestion: 'Newsreader',
    reasonEn: 'Grief often makes God feel distant. Scripture directly reverses that fear: closeness to God intensifies right where your heart feels fractured.',
    reasonTe: 'దుఃఖంలో ఉన్నప్పుడు దేవుడు దూరంగా ఉన్నాడని అనిపించవచ్చు; కానీ విరిగిన హృదయం దగ్గరే ఆయన అత్యంత సమీపంగా ఉంటాడని ఈ వాక్యం హామీ ఇస్తుంది.'
  },
  {
    bookId: 19, chapter: 23, verse: 4,
    themes: ['grief', 'fear', 'comfort', 'courage'],
    keywords: ['dark', 'valley', 'shadow', 'death', 'scared', 'afraid', 'night', 'fear', 'భయం', 'చీకటి', 'ఓదార్పు'],
    imageThemes: ['grief', 'fear', 'protection'],
    fontSuggestion: 'Cormorant Garamond',
    reasonEn: 'Notice the shift from “He” to “You” right in the darkest line — hardship turns theology into personal presence walking beside you.',
    reasonTe: 'చీకటి లోయలో కూడా నీవు ఒంటరిగా నడవవు; ఆ వచనంలో “ఆయన” నుండి “నీవు” అనే సాన్నిహిత్యం దేవుడు నీ పక్కనే నడుస్తున్నాడని చూపిస్తుంది.'
  },
  // Direction / Decisions / Confusion / Career
  {
    bookId: 20, chapter: 3, verse: 5,
    themes: ['direction', 'decisions', 'wisdom', 'career'],
    keywords: ['confused', 'decision', 'choose', 'career', 'job', 'future', 'path', 'next step', 'direction', 'clarity', 'నిర్ణయం', 'దారి', 'భవిష్యత్తు', 'ఉద్యోగం', 'గందరగోళం'],
    imageThemes: ['direction', 'wisdom', 'guidance'],
    fontSuggestion: 'Newsreader',
    reasonEn: 'When multiple paths look risky and over-thinking freezes you, this verse invites honest humility over forcing certainty alone.',
    reasonTe: 'ఏ దారి ఎంచుకోవాలో తెలియక ఆలోచనలు నిలిచిపోయినప్పుడు, నీ స్వంత జ్ఞానంపైనే ఆధారపడకుండా పూర్ణ హృదయంతో దేవునిపై నమ్మకం ఉంచమని ఇది నేర్పిస్తుంది.'
  },
  {
    bookId: 59, chapter: 1, verse: 5,
    themes: ['wisdom', 'decisions', 'direction', 'leadership'],
    keywords: ['wisdom', 'decide', 'advice', 'unsure', 'stuck', 'smart', 'plan', 'జ్ఞానం', 'సలహా', 'తెలివి'],
    imageThemes: ['wisdom', 'light', 'clarity'],
    fontSuggestion: 'Literata',
    reasonEn: 'Feeling stuck does not disqualify you — James insists God gives practical wisdom generously and never scolds you for asking.',
    reasonTe: 'సందిగ్ధంలో ఉన్నప్పుడు అడగడానికి సంకోచించవద్దు; దేవుడు విమర్శించకుండా ఉదారంగా ఆచరణాత్మక జ్ఞానాన్ని ఇస్తాడని యాకోబు హామీ ఇస్తున్నాడు.'
  },
  {
    bookId: 19, chapter: 119, verse: 105,
    themes: ['direction', 'study', 'truth', 'decisions'],
    keywords: ['lamp', 'light', 'word', 'scripture', 'study', 'learn', 'guide', 'వాక్యం', 'వెలుగు', 'అధ్యయనం'],
    imageThemes: ['direction', 'wisdom', 'word'],
    fontSuggestion: 'Newsreader',
    reasonEn: 'A lamp illuminates the next step, not the whole decade. Returning steadily to the Word clarifies what to do right now.',
    reasonTe: 'దీపం మొత్తం భవిష్యత్తును కాదు, నీ ముందున్న అడుగును వెలిగిస్తుంది. వాక్యాన్ని నిత్యం చదవడమే నేటి సరైన మార్గాన్ని స్పష్టం చేస్తుంది.'
  },
  // Strength / Temptation / Discipline / Perseverance
  {
    bookId: 23, chapter: 40, verse: 31,
    themes: ['strength', 'perseverance', 'hope', 'exhaustion'],
    keywords: ['weak', 'give up', 'quit', 'waiting', 'slow', 'exhausted', 'strength', 'energy', 'బలం', 'ఓపిక', 'నీరసం'],
    imageThemes: ['strength', 'perseverance', 'hope'],
    fontSuggestion: 'Playfair Display',
    reasonEn: 'When waiting drains you faster than working, renewal comes not from pushing harder but from trusting steadily in God\'s timing.',
    reasonTe: 'పని కంటే ఎదురుచూపే ఎక్కువ అలసట తెచ్చినప్పుడు, తొందరపడకుండా యెహోవా కొరకు ఎదురుచూడటమే కొత్త బలాన్ని ఇస్తుంది.'
  },
  {
    bookId: 46, chapter: 10, verse: 13,
    themes: ['temptation', 'discipline', 'self-control', 'strength'],
    keywords: ['temptation', 'habit', 'sin', 'addiction', 'fail', 'struggle', 'urge', 'lust', 'anger', 'శోధన', 'అలవాటు', 'పాపం', 'కోపం'],
    imageThemes: ['strength', 'light', 'courage'],
    fontSuggestion: 'Literata',
    reasonEn: 'Shame whispers that nobody else struggles like this. Paul counters directly: the pull is common, and an exit door always exists.',
    reasonTe: '“ఇది నాకే జరుగుతుంది” అనే సిగ్గును ఈ వాక్యం తొలగిస్తుంది; ప్రతి శోధనలోనూ దేవుడు తప్పించుకునే మార్గాన్ని సిద్ధం చేస్తాడు.'
  },
  {
    bookId: 50, chapter: 4, verse: 13,
    themes: ['strength', 'courage', 'leadership', 'work'],
    keywords: ['work', 'exam', 'goal', 'impossible', 'hard', 'project', 'focus', 'courage', 'confidence', 'ధైర్యం', 'లక్ష్యం', 'పని', 'పరీక్ష'],
    imageThemes: ['strength', 'courage', 'work'],
    fontSuggestion: 'Newsreader',
    reasonEn: 'In context, this is about staying steady in both scarcity and abundance — Christ supplies resilient strength for whatever season is in front of you.',
    reasonTe: 'కొదువ ఉన్నా సమృద్ధి ఉన్నా నిలకడగా ముందుకు సాగడానికి క్రీస్తు ఇచ్చే ఆంతరిక బలమే నీకు తోడుగా ఉంటుందని ఈ వచనం గుర్తుచేస్తుంది.'
  },
  // Forgiveness / Relationships / Family
  {
    bookId: 49, chapter: 4, verse: 32,
    themes: ['forgiveness', 'relationships', 'family', 'love'],
    keywords: ['forgive', 'hurt', 'betrayed', 'family', 'friend', 'marriage', 'relationship', 'bitter', 'angry', 'క్షమ', 'కుటుంబం', 'సంబంధం', 'గాయం'],
    imageThemes: ['peace', 'comfort', 'hope'],
    fontSuggestion: 'Cormorant Garamond',
    reasonEn: 'Release does not pretend the hurt was small — it frees you from replaying yesterday while trusting God to hold justice.',
    reasonTe: 'క్షమించడం అంటే జరిగిన గాయాన్ని తక్కువ చేయడం కాదు; పాత బాధతో బంధించబడకుండా మనసుకు స్వేచ్ఛనిచ్చి దేవుని కృపను ప్రతిబింబించడం.'
  },
  {
    bookId: 46, chapter: 13, verse: 4,
    themes: ['relationships', 'family', 'love', 'patience'],
    keywords: ['love', 'patient', 'kind', 'spouse', 'parents', 'people', 'conflict', 'ప్రేమ', 'సహనం', 'దయ'],
    imageThemes: ['light', 'hope', 'peace'],
    fontSuggestion: 'Cormorant Garamond',
    reasonEn: 'Healthy love is measured in quiet patience during friction, not in grand moments. This anchors how you respond to the person in front of you.',
    reasonTe: 'నిజమైన ప్రేమ గొప్ప మాటల్లో కాదు, కఠిన సమయాల్లో చూపే దీర్ఘశాంతం మరియు దయలోనే కనిపిస్తుంది.'
  },
  // Gratitude / Worship / Purpose / Hope
  {
    bookId: 19, chapter: 19, verse: 1,
    themes: ['gratitude', 'praise', 'wonder', 'joy'],
    keywords: ['thankful', 'grateful', 'happy', 'joy', 'blessed', 'praise', 'beauty', 'wonder', 'కృతజ్ఞత', 'సంతోషం', 'స్తుతి'],
    imageThemes: ['gratitude', 'praise', 'wonder'],
    fontSuggestion: 'Playfair Display',
    reasonEn: 'Gratitude deepens joy when you let it turn outward into worship — even the sky itself mirrors the faithfulness of the Creator.',
    reasonTe: 'మనసు సంతోషంగా ఉన్నప్పుడు ఆ కృతజ్ఞతను దేవుని స్తుతిగా మార్చు; ఆకాశమంతా ఆయన మహిమను నిశ్శబ్దంగా ప్రకటిస్తోంది.'
  },
  {
    bookId: 24, chapter: 29, verse: 11,
    themes: ['hope', 'future', 'purpose', 'year-promise'],
    keywords: ['hope', 'purpose', 'meaning', 'tomorrow', 'new year', 'year', 'promise', 'future', 'నిరీక్షణ', 'ఆశ', 'లక్ష్యం', 'వాగ్దానం'],
    imageThemes: ['future', 'hope', 'year-promise'],
    fontSuggestion: 'Playfair Display',
    reasonEn: 'Even during uncertain stretches, God\'s intention toward you is constructive — shaping continuity, hope, and purpose instead of chaos.',
    reasonTe: 'పరిస్థితులు అస్పష్టంగా కనిపించినా, నీ భవిష్యత్తు విషయంలో దేవుని ఆలోచనలు శాంతి మరియు నిరీక్షణతో కూడినవిగా ఉంటాయి.'
  },
  {
    bookId: 23, chapter: 43, verse: 19,
    themes: ['hope', 'new-beginning', 'year-promise', 'purpose'],
    keywords: ['fresh start', 'restart', 'new', 'begin', 'change', 'stuck', 'past', 'regret', 'కొత్త', 'ప్రారంభం', 'గతం'],
    imageThemes: ['new-beginning', 'light', 'hope'],
    fontSuggestion: 'Newsreader',
    reasonEn: 'If you are resuming after a long pause or regret, God explicitly frames the next chapter as a new pathway through dry ground.',
    reasonTe: 'చాలా కాలం విరామం తర్వాత మళ్ళీ ప్రారంభిస్తున్నావు కదా — ఎడారిలో కూడా దేవుడు కొత్త మార్గాన్ని తెరవగలడని ఈ వాగ్దానం చెబుతోంది.'
  },
  {
    bookId: 45, chapter: 8, verse: 28,
    themes: ['purpose', 'hope', 'grief', 'direction', 'year-promise'],
    keywords: ['why', 'mistake', 'regret', 'lost time', 'meaning', 'plan', 'purpose', 'ఎందుకు', 'తప్పు', 'సమయం'],
    imageThemes: ['hope', 'creation', 'future'],
    fontSuggestion: 'Newsreader',
    reasonEn: 'This does not call every setback good — it promises God weaves even delayed seasons and hard lessons into something redemptive.',
    reasonTe: 'ప్రతి కష్టమైన ఘటన మంచిది అని కాదు; ఆలస్యాలనూ, పాఠాలనూ కలిపి దేవుడు చివరకు నీ మేలుకొరకు మలచగలడన్నదే ఈ వాగ్దానం.'
  },
  // Deeper Study / Leadership / Integrity
  {
    bookId: 6, chapter: 1, verse: 9,
    themes: ['leadership', 'courage', 'fear', 'direction', 'year-promise'],
    keywords: ['lead', 'step out', 'start', 'build', 'courage', 'brave', 'responsibility', 'నాయకత్వం', 'ధైర్యం', 'బాధ్యత'],
    imageThemes: ['courage', 'strength', 'leadership'],
    fontSuggestion: 'Playfair Display',
    reasonEn: 'Courage is not the absence of hesitation — it is stepping into the task entrusted to you because God accompanies you everywhere you go.',
    reasonTe: 'భయం లేకపోవడం ధైర్యం కాదు; దేవుడు నీ వెంట ఉన్నాడని నమ్మి నీకు అప్పగించిన బాధ్యతలోకి అడుగుపెట్టడమే నిజమైన ధైర్యం.'
  },
  {
    bookId: 19, chapter: 1, verse: 2,
    themes: ['study', 'discipline', 'wisdom', 'purpose'],
    keywords: ['study', 'hebrew', 'greek', 'deep', 'meditate', 'understand', 'knowledge', 'scholar', 'అధ్యయనం', 'ధ్యానం', 'హీబ్రూ', 'గ్రీకు'],
    imageThemes: ['study', 'wisdom', 'word'],
    fontSuggestion: 'Newsreader',
    reasonEn: 'Steady, unhurried meditation on scripture turns knowledge into rooted stability that survives dry seasons.',
    reasonTe: 'వాక్యాన్ని తొందరపడకుండా లోతుగా ధ్యానించడమే కాలానుగుణ ఒడిదుడుకుల్లో నిలబడే బలాన్ని అందిస్తుంది.'
  }
];

function hydrateVerse(entry: CuratedVerse, lang: SupportedLang) {
  const v = dataStore.getVerse(entry.bookId, entry.chapter, entry.verse);
  const englishText = v?.kjvText || v?.webText || '';
  const teluguText = getTeluguVerseText(entry.bookId, entry.chapter, entry.verse);
  const reference = `${v?.bookName || 'Scripture'} ${entry.chapter}:${entry.verse}`;
  const verseText = lang === 'te' && teluguText ? teluguText : englishText;

  // Grab the most meaningful original word in this verse
  const study = bibleStudyEngine.getVerseStudy(entry.bookId, entry.chapter, entry.verse, lang);
  const keyWord = study?.words.find(w => w.strongsNumber && w.strongsNumber !== 'H0853' && w.englishMeaning.length > 2) || study?.words[0];

  return {
    reference,
    verseText,
    englishText,
    teluguText: teluguText || undefined,
    keyOriginalWord: keyWord
      ? {
          word: keyWord.word,
          strongsNumber: keyWord.strongsNumber,
          transliteration: keyWord.transliteration,
          meaning: keyWord.englishMeaning,
          translatedMeaning: keyWord.selectedMeaning,
          occurrences: keyWord.strongsTotalOccurrences
        }
      : undefined
  };
}

function chooseBestBehavioralVerse(
  intents: string[],
  message: string,
  excludeRefs: Set<string>
): CuratedVerse {
  const intentSet = new Set(intents.map(i => i.toLowerCase().trim()));
  const msgLower = (message || '').toLowerCase();

  const scored = BEHAVIORAL_LIBRARY.map(entry => {
    let score = 0;
    for (const t of entry.themes) {
      if (intentSet.has(t.toLowerCase())) score += 5;
    }
    for (const kw of entry.keywords) {
      if (msgLower.includes(kw.toLowerCase())) score += 3;
    }
    // Check partial overlap for English words in message
    const tokens = msgLower.split(/[^a-z\u0C00-\u0C7F]+/u).filter(w => w.length >= 3);
    for (const tok of tokens) {
      for (const kw of entry.keywords) {
        if (kw.includes(tok) || tok.includes(kw)) score += 1;
      }
    }
    const key = `${entry.bookId}-${entry.chapter}-${entry.verse}`;
    if (excludeRefs.has(key)) score -= 4; // gently avoid repeating the immediately previous verse
    return { entry, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.entry || BEHAVIORAL_LIBRARY[0];
}

/**
 * GET /api/profile
 */
router.get('/', (req: Request, res: Response) => {
  const ownerId = getRequestOwnerId(req);
  if (!ownerId) {
    res.json({
      success: true,
      data: {
        userId: 'anonymous',
        yearPromise: null,
        intents: [],
        recentNote: '',
        readingHistory: [],
        reflectionHistory: []
      }
    });
    return;
  }
  const profile = appStore.getProfile(ownerId);
  res.json({ success: true, data: profile });
});

/**
 * POST /api/profile/reflect
 * Human-mind behavioral verse analyzer: scores intent chips + free-text reflection
 * + reading history (never random!) and returns a matched verse, original word insight,
 * thoughtful explanation, matched backend artwork, and ideal font pairing.
 */
router.post('/reflect', (req: Request, res: Response) => {
  const ownerId = getRequestOwnerId(req) || 'public';
  const { intents, message, language } = req.body || {};
  const safeLang: SupportedLang = ['en', 'te', 'hi', 'he', 'el'].includes(language) ? language : 'te';
  const safeIntents = Array.isArray(intents) ? intents.map(String).slice(0, 10) : [];
  const safeMessage = String(message || '').trim().slice(0, 1000);

  if (safeIntents.length === 0 && !safeMessage) {
    res.status(400).json({
      success: false,
      error: 'Please select at least one focus area or share what is on your mind.'
    });
    return;
  }

  const profile = appStore.getProfile(ownerId);
  const recentKeys = new Set(
    profile.reflectionHistory.slice(0, 3).map(r => `${r.bookId}-${r.chapter}-${r.verse}`)
  );

  const chosen = chooseBestBehavioralVerse(safeIntents, safeMessage, recentKeys);
  const hydrated = hydrateVerse(chosen, safeLang);
  const imageUrl = pickImageForTheme(chosen.imageThemes, hydrated.reference);
  const reason = safeLang === 'te' ? chosen.reasonTe : chosen.reasonEn;

  const reflection: ReflectionRecord = {
    id: generateId('ref'),
    intents: safeIntents,
    message: safeMessage,
    language: safeLang,
    bookId: chosen.bookId,
    chapter: chosen.chapter,
    verse: chosen.verse,
    reference: hydrated.reference,
    verseText: hydrated.verseText,
    englishText: hydrated.englishText,
    teluguText: hydrated.teluguText,
    reason,
    keyOriginalWord: hydrated.keyOriginalWord,
    imageUrl,
    fontSuggestion: chosen.fontSuggestion,
    engine: 'semantic-local',
    createdAt: new Date().toISOString()
  };

  profile.intents = safeIntents;
  profile.recentNote = safeMessage;
  profile.reflectionHistory = [reflection, ...profile.reflectionHistory].slice(0, 20);
  appStore.saveProfile(profile);

  res.json({ success: true, data: reflection });
});

/**
 * GET /api/profile/year-promise
 */
router.get('/year-promise', (req: Request, res: Response) => {
  const ownerId = getRequestOwnerId(req);
  if (!ownerId) {
    res.json({ success: true, data: null });
    return;
  }
  const profile = appStore.getProfile(ownerId);
  res.json({ success: true, data: profile.yearPromise });
});

/**
 * POST /api/profile/year-promise
 */
router.post('/year-promise', (req: Request, res: Response) => {
  const ownerId = getRequestOwnerId(req) || 'public';
  const { category, year, language } = req.body || {};
  const safeLang: SupportedLang = ['en', 'te', 'hi', 'he', 'el'].includes(language) ? language : 'te';
  const safeYear = parseInt(String(year || new Date().getFullYear()), 10) || new Date().getFullYear();
  const safeCategory = String(category || 'hope').toLowerCase().trim();

  const candidates = BEHAVIORAL_LIBRARY.filter(v => v.themes.includes('year-promise') || v.themes.includes(safeCategory));
  const pool = candidates.length > 0 ? candidates : BEHAVIORAL_LIBRARY;

  // Deterministic per ownerId + year + category so your year promise stays stable and intentional
  let hash = safeYear;
  const seedStr = `${ownerId}:${safeYear}:${safeCategory}`;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  const chosen = pool[hash % pool.length];
  const hydrated = hydrateVerse(chosen, safeLang);
  const imageUrl = pickImageForTheme(chosen.imageThemes, hydrated.reference);

  const record: YearPromiseRecord = {
    year: safeYear,
    category: safeCategory,
    bookId: chosen.bookId,
    chapter: chosen.chapter,
    verse: chosen.verse,
    reference: hydrated.reference,
    verseText: hydrated.verseText,
    englishText: hydrated.englishText,
    teluguText: hydrated.teluguText,
    language: safeLang,
    imageUrl,
    reflection: safeLang === 'te' ? chosen.reasonTe : chosen.reasonEn,
    createdAt: new Date().toISOString()
  };

  const profile = appStore.getProfile(ownerId);
  profile.yearPromise = record;
  appStore.saveProfile(profile);

  res.json({ success: true, data: record });
});

export default router;
