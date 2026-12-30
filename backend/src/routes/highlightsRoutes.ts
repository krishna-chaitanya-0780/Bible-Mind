import { Router, Request, Response } from 'express';
import { appStore, HighlightColor } from '../services/appStore';
import { getRequestOwnerId } from '../services/localAuth';

const router = Router();
const VALID_COLORS = new Set<HighlightColor>(['amber', 'sage', 'sky', 'rose', 'lavender']);

/**
 * GET /api/highlights
 */
router.get('/', (req: Request, res: Response) => {
  const ownerId = getRequestOwnerId(req);
  if (!ownerId) {
    res.json({ success: true, data: [] });
    return;
  }
  res.json({ success: true, data: appStore.listHighlights(ownerId) });
});

/**
 * PUT /api/highlights
 * Batch-apply a highlight color to 1 or many verses across any books/chapters.
 */
router.put('/', (req: Request, res: Response) => {
  const ownerId = getRequestOwnerId(req);
  if (!ownerId) {
    res.status(400).json({ success: false, error: 'Missing Authorization token or X-Device-Id header.' });
    return;
  }
  const { verses, color } = req.body || {};
  if (!VALID_COLORS.has(color)) {
    res.status(400).json({ success: false, error: 'Invalid highlight color.' });
    return;
  }
  if (!Array.isArray(verses) || verses.length === 0 || verses.length > 100) {
    res.status(400).json({ success: false, error: 'Provide between 1 and 100 verses.' });
    return;
  }

  const sanitized = verses
    .map((v: any) => {
      const bookId = Number(v.bookId);
      const chapter = Number(v.chapter);
      const verse = Number(v.verse);
      if ([bookId, chapter, verse].some(n => !Number.isInteger(n) || n < 1)) return null;
      return {
        key: `${bookId}-${chapter}-${verse}`,
        bookId,
        chapter,
        verse,
        reference: String(v.reference || `${bookId}:${chapter}:${verse}`).slice(0, 80),
        color: color as HighlightColor
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  if (sanitized.length === 0) {
    res.status(400).json({ success: false, error: 'No valid verses provided.' });
    return;
  }

  const saved = appStore.upsertHighlights(ownerId, sanitized);
  res.json({ success: true, data: saved });
});

/**
 * DELETE /api/highlights
 */
router.delete('/', (req: Request, res: Response) => {
  const ownerId = getRequestOwnerId(req);
  if (!ownerId) {
    res.status(400).json({ success: false, error: 'Missing Authorization token or X-Device-Id header.' });
    return;
  }
  const { keys } = req.body || {};
  if (!Array.isArray(keys) || keys.length === 0) {
    res.status(400).json({ success: false, error: 'Provide verse keys to clear.' });
    return;
  }
  const removed = appStore.removeHighlights(ownerId, keys.map(String).slice(0, 100));
  res.json({ success: true, data: { removed } });
});

export default router;
