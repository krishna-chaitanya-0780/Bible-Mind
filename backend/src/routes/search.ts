import { Router, Request, Response } from 'express';
import { dataStore } from '../services/dataStore';

const router = Router();

/**
 * GET /api/search?q=query&limit=20&book=Genesis
 *
 * Search Bible verses across all available languages (English, Hebrew, Greek, etc).
 *
 * Limit behavior:
 *   - limit omitted           -> default 100
 *   - limit=0 / "all" / "*"   -> NO cap, return every match
 *   - limit=N (positive int)  -> return up to N matches
 */
router.get('/', (req: Request, res: Response) => {
  const query = (req.query.q as string) || '';
  const rawLimit = (req.query.limit as string) || '';
  const bookFilter = req.query.book as string | undefined;

  if (!query || query.trim().length < 2) {
    res.status(400).json({
      success: false,
      error: 'Search query must be at least 2 characters',
      code: 400,
    });
    return;
  }

  // Parse limit. Treat 0, negatives, "all", "*" as "no cap".
  let limit = 100;
  let noLimit = false;
  if (rawLimit) {
    const lower = rawLimit.toLowerCase();
    if (lower === 'all' || lower === '*' || lower === '0') {
      noLimit = true;
    } else {
      const parsed = parseInt(rawLimit, 10);
      if (!Number.isNaN(parsed)) {
        if (parsed <= 0) noLimit = true;
        else limit = parsed;
      }
    }
  }

  // Fetch either everything or just the cap
  let results = dataStore.searchVerses(query, noLimit ? 0 : limit);

  // Optional book filter
  if (bookFilter) {
    const book = dataStore.getBookByName(bookFilter);
    if (book) {
      results = results.filter(v => v.bookId === book.bookId);
    }
  }

  // Format results with canonical references
  const formattedResults = results.map(verse => ({
    ...verse,
    reference: `${verse.bookName} ${verse.chapter}:${verse.verse}`,
  }));

  res.json({
    success: true,
    data: formattedResults,
    meta: {
      total: formattedResults.length,
      query,
      limit: noLimit ? 'all' : limit,
    },
  });
});

/**
 * GET /api/search/strongs?q=query&limit=all
 * Search Strong's definitions (lexicon). `limit=0/all/*` returns every match.
 */
router.get('/strongs', (req: Request, res: Response) => {
  const query = (req.query.q as string) || '';
  const rawLimit = (req.query.limit as string) || '';

  if (!query || query.trim().length < 2) {
    res.status(400).json({
      success: false,
      error: 'Search query must be at least 2 characters',
      code: 400,
    });
    return;
  }

  let results = dataStore.searchStrongs(query);

  if (rawLimit) {
    const lower = rawLimit.toLowerCase();
    const isAll = lower === 'all' || lower === '*' || lower === '0';
    if (!isAll) {
      const parsed = parseInt(rawLimit, 10);
      if (!Number.isNaN(parsed) && parsed > 0) {
        results = results.slice(0, parsed);
      }
    }
  }

  res.json({
    success: true,
    data: results,
    meta: { total: results.length, query },
  });
});

export default router;
