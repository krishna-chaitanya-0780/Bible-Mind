import { Router, Request, Response } from 'express';
import { appStore, generateId, NoteKind, StoredNote } from '../services/appStore';
import { getRequestOwnerId } from '../services/localAuth';
import { proofreadText } from '../services/proofreadService';

const router = Router();

const VALID_KINDS: NoteKind[] = ['summary', 'point', 'bookmark', 'word', 'crossref'];

function buildSmartTitle(params: {
  kind: NoteKind;
  reference: string;
  language: string;
  selectedWords?: string[];
  originalWords?: Array<{ word?: string; transliteration?: string; translatedMeaning?: string; meaning?: string }>;
  content?: string;
}): string {
  const { kind, reference, language, selectedWords = [], originalWords = [], content = '' } = params;
  const firstOrig = originalWords[0];
  const origLabel = firstOrig?.translatedMeaning || firstOrig?.meaning || firstOrig?.word || '';
  const pickedWord = selectedWords.find(w => w.trim().length > 0)?.trim() || '';
  const snippet = content
    .replace(/\s+/g, ' ')
    .trim()
    .split(/[.!?\n]/)[0]
    ?.slice(0, 42)
    .trim();

  if (language === 'te') {
    if (kind === 'summary') return `సారాంశం / సందేశం · ${reference}`;
    if (kind === 'bookmark') return `బుక్‌మార్క్ · ${reference}`;
    if (kind === 'word' && (origLabel || pickedWord)) {
      return `పద అధ్యయనం: ${pickedWord || origLabel} (${reference})`;
    }
    if (kind === 'crossref') return `పరస్పర సూచనలు · ${reference}`;
    if (pickedWord) return `${pickedWord} — ${reference}`;
    if (origLabel) return `${origLabel} · ${reference}`;
    if (snippet) return `${snippet} (${reference})`;
    return `ధ్యాన గమనిక · ${reference}`;
  }

  if (language === 'hi') {
    if (kind === 'summary') return `सारांश / संदेश · ${reference}`;
    if (kind === 'bookmark') return `बुकमार्क · ${reference}`;
    if (kind === 'word' && (origLabel || pickedWord)) {
      return `शब्द अध्ययन: ${pickedWord || origLabel} (${reference})`;
    }
    if (kind === 'crossref') return `संदर्भ · ${reference}`;
    if (snippet) return `${snippet} (${reference})`;
    return `मनन नोट · ${reference}`;
  }

  if (kind === 'summary') return `Message summary · ${reference}`;
  if (kind === 'bookmark') return `Bookmark · ${reference}`;
  if (kind === 'word' && (origLabel || pickedWord)) {
    return `Word study: ${pickedWord || origLabel} (${reference})`;
  }
  if (kind === 'crossref') return `Cross-references · ${reference}`;
  if (pickedWord) return `${pickedWord} — ${reference}`;
  if (origLabel) return `${origLabel} · ${reference}`;
  if (snippet) return `${snippet} (${reference})`;
  return `Reflection · ${reference}`;
}

/**
 * POST /api/notes/proofread
 * Cleans Telugu/English spelling, duplicate vowel marks, punctuation spacing & capitalization.
 */
router.post('/proofread', (req: Request, res: Response) => {
  const { text, title } = req.body || {};
  const result = proofreadText(String(text || '').slice(0, 10000));
  const titleResult = typeof title === 'string' && title.trim() ? proofreadText(title.slice(0, 200)) : null;
  res.json({
    success: true,
    data: {
      ...result,
      titleCorrected: titleResult ? titleResult.corrected : undefined,
      titleChanges: titleResult ? titleResult.changes : []
    }
  });
});

/**
 * POST /api/notes/auto-title
 */
router.post('/auto-title', (req: Request, res: Response) => {
  const { kind, reference, language, selectedWords, originalWords, content } = req.body || {};
  const safeKind: NoteKind = VALID_KINDS.includes(kind) ? kind : 'point';
  const title = buildSmartTitle({
    kind: safeKind,
    reference: String(reference || 'Scripture').slice(0, 80),
    language: String(language || 'en'),
    selectedWords: Array.isArray(selectedWords) ? selectedWords.map(String) : [],
    originalWords: Array.isArray(originalWords) ? originalWords : [],
    content: String(content || '')
  });
  res.json({ success: true, data: { title } });
});

/**
 * GET /api/notes?kind=point|bookmark|word|crossref&q=...
 */
router.get('/', (req: Request, res: Response) => {
  const ownerId = getRequestOwnerId(req);
  if (!ownerId) {
    res.json({ success: true, data: [], meta: { total: 0, scope: 'none' } });
    return;
  }

  let notes = appStore.listNotes(ownerId);
  const kind = String(req.query.kind || '').trim();
  const q = String(req.query.q || '').trim().toLowerCase();

  if (kind && VALID_KINDS.includes(kind as NoteKind)) {
    notes = notes.filter(n => n.kind === kind);
  }
  if (q) {
    notes = notes.filter(
      n =>
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.reference.toLowerCase().includes(q) ||
        n.selectedWords.some(w => w.toLowerCase().includes(q)) ||
        n.tags.some(t => t.toLowerCase().includes(q))
    );
  }

  res.json({
    success: true,
    data: notes,
    meta: { total: notes.length, scope: ownerId.startsWith('guest:') ? 'device' : 'account' }
  });
});

/**
 * POST /api/notes
 */
router.post('/', (req: Request, res: Response) => {
  const ownerId = getRequestOwnerId(req);
  if (!ownerId) {
    res.status(400).json({ success: false, error: 'Missing Authorization token or X-Device-Id header.' });
    return;
  }

  const {
    kind,
    bookId,
    chapter,
    verse,
    reference,
    language,
    title,
    content,
    linkedVerses,
    selectedWords,
    originalWords,
    crossRefs,
    highlightColor,
    fontFamily,
    accentColor,
    tags
  } = req.body || {};

  const safeKind: NoteKind = VALID_KINDS.includes(kind) ? kind : 'point';
  const safeRef = String(reference || '').trim();
  if (!safeRef) {
    res.status(400).json({ success: false, error: 'Verse reference is required.' });
    return;
  }

  const safeLang = String(language || 'en');
  const safeSelected = Array.isArray(selectedWords) ? selectedWords.map(String).slice(0, 20) : [];
  const safeOriginal = Array.isArray(originalWords) ? originalWords.slice(0, 20) : [];
  const safeCross = Array.isArray(crossRefs) ? crossRefs.slice(0, 20) : [];
  const safeContent = String(content || '').slice(0, 8000);

  const finalTitle =
    String(title || '').trim() ||
    buildSmartTitle({
      kind: safeKind,
      reference: safeRef,
      language: safeLang,
      selectedWords: safeSelected,
      originalWords: safeOriginal,
      content: safeContent
    });

  const now = new Date().toISOString();
  const note: StoredNote = {
    id: generateId('note'),
    userId: ownerId,
    kind: safeKind,
    bookId: Number(bookId) || 1,
    chapter: Number(chapter) || 1,
    verse: Number(verse) || 1,
    reference: safeRef,
    language: safeLang,
    title: finalTitle.slice(0, 160),
    content: safeContent,
    linkedVerses: Array.isArray(linkedVerses) ? linkedVerses.slice(0, 50) : [],
    selectedWords: safeSelected,
    originalWords: safeOriginal,
    crossRefs: safeCross,
    highlightColor: typeof highlightColor === 'string' ? (highlightColor as StoredNote['highlightColor']) : undefined,
    fontFamily: String(fontFamily || 'Newsreader').slice(0, 60),
    accentColor: String(accentColor || '#6E5423').slice(0, 24),
    tags: Array.isArray(tags) ? tags.map(t => String(t).slice(0, 40)).slice(0, 12) : [],
    createdAt: now,
    updatedAt: now
  };

  appStore.createNote(note);
  res.status(201).json({ success: true, data: note });
});

/**
 * PUT /api/notes/:id
 */
router.put('/:id', (req: Request, res: Response) => {
  const ownerId = getRequestOwnerId(req);
  if (!ownerId) {
    res.status(401).json({ success: false, error: 'Missing Authorization token or X-Device-Id header.' });
    return;
  }

  const { title, content, fontFamily, accentColor, tags, crossRefs, originalWords, selectedWords, linkedVerses, highlightColor } = req.body || {};
  const patch: Partial<StoredNote> = {};
  if (typeof title === 'string') patch.title = title.trim().slice(0, 160);
  if (typeof content === 'string') patch.content = content.slice(0, 12000);
  if (typeof fontFamily === 'string') patch.fontFamily = fontFamily.slice(0, 60);
  if (typeof accentColor === 'string') patch.accentColor = accentColor.slice(0, 24);
  if (typeof highlightColor === 'string') patch.highlightColor = highlightColor as StoredNote['highlightColor'];
  if (Array.isArray(tags)) patch.tags = tags.map(t => String(t).slice(0, 40)).slice(0, 12);
  if (Array.isArray(crossRefs)) patch.crossRefs = crossRefs.slice(0, 40);
  if (Array.isArray(linkedVerses)) patch.linkedVerses = linkedVerses.slice(0, 50);
  if (Array.isArray(originalWords)) patch.originalWords = originalWords.slice(0, 30);
  if (Array.isArray(selectedWords)) patch.selectedWords = selectedWords.map(String).slice(0, 30);

  const updated = appStore.updateNote(req.params.id, ownerId, patch);
  if (!updated) {
    res.status(404).json({ success: false, error: 'Note not found.' });
    return;
  }
  res.json({ success: true, data: updated });
});

/**
 * DELETE /api/notes/:id
 */
router.delete('/:id', (req: Request, res: Response) => {
  const ownerId = getRequestOwnerId(req);
  if (!ownerId) {
    res.status(401).json({ success: false, error: 'Missing Authorization token or X-Device-Id header.' });
    return;
  }

  const ok = appStore.deleteNote(req.params.id, ownerId);
  if (!ok) {
    res.status(404).json({ success: false, error: 'Note not found.' });
    return;
  }
  res.json({ success: true });
});

export default router;
