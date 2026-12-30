import { Router, Request, Response } from 'express';
import { bibleStudyEngine, SupportedLang } from '../services/bibleStudyEngine';

const router = Router();

function parseLang(raw: unknown): SupportedLang {
  const s = String(raw || 'te').toLowerCase();
  if (s === 'en' || s === 'te' || s === 'hi' || s === 'he' || s === 'el') return s;
  return 'te';
}

/**
 * GET /api/study/verse/:bookId/:chapter/:verse?lang=te|en|hi|he|el
 * Returns original-language word breakdown (Hebrew/Greek -> selected language),
 * real whole-Bible occurrence counts, and TSK cross-references with verse text preview.
 */
router.get('/verse/:bookId/:chapter/:verse', (req: Request, res: Response) => {
  const bookId = parseInt(req.params.bookId, 10);
  const chapter = parseInt(req.params.chapter, 10);
  const verse = parseInt(req.params.verse, 10);
  const lang = parseLang(req.query.lang);

  if ([bookId, chapter, verse].some(n => Number.isNaN(n) || n < 1)) {
    res.status(400).json({ success: false, error: 'Valid bookId, chapter, and verse numbers are required.' });
    return;
  }

  const study = bibleStudyEngine.getVerseStudy(bookId, chapter, verse, lang);
  if (!study) {
    res.status(404).json({ success: false, error: 'Verse not found.' });
    return;
  }

  res.json({ success: true, data: study });
});

/**
 * GET /api/study/occurrences?word=...&testament=old|new&lang=te&limit=40
 * Returns real whole-Bible occurrence counts and matching verses across all 66 books.
 */
router.get('/occurrences', (req: Request, res: Response) => {
  const word = String(req.query.word || '').trim();
  const testament = String(req.query.testament || 'old').toLowerCase();
  const lang = parseLang(req.query.lang);
  const limit = Math.min(Math.max(parseInt(String(req.query.limit || '40'), 10) || 40, 1), 100);

  if (!word) {
    res.status(400).json({ success: false, error: 'Query parameter "word" is required.' });
    return;
  }

  const isOT = testament !== 'new' && testament !== 'greek' && testament !== 'nt';
  const result = bibleStudyEngine.getOccurrencesByToken(word, isOT, limit, lang);
  res.json({
    success: true,
    data: {
      word,
      testament: isOT ? 'old' : 'new',
      ...result
    }
  });
});

/**
 * GET /api/study/lexicon/:strongs
 */
router.get('/lexicon/:strongs', (req: Request, res: Response) => {
  const entry = bibleStudyEngine.getLexiconEntry(req.params.strongs);
  if (!entry) {
    res.status(404).json({ success: false, error: 'Strong\'s entry not found.' });
    return;
  }
  res.json({ success: true, data: entry });
});

export default router;
