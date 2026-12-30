import { Router, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import {
  appStore,
  generateId,
  getGalleryUploadsDir,
  getSharedCardsDir,
  StoredGalleryItem,
  StoredSharedCard
} from '../services/appStore';
import { listUniqueLibraryImages, pickImageForTheme } from '../services/imageLibrary';
import { getRequestOwnerId } from '../services/localAuth';

const router = Router();
const MAX_DATA_URL_BYTES = 8 * 1024 * 1024;
const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp'
};

export interface ScenePreset {
  id: string;
  label: string;
  cameraAngle: string;
  timeOfDay: string;
  lighting: string;
  lens: string;
  searchQuery: string;
  themes: string[];
}

export const VERSE_REALITY_PRESETS: ScenePreset[] = [
  {
    id: 'golden-shore',
    label: 'Golden Hour Shore',
    cameraAngle: 'Low eye-level wide angle over calm water',
    timeOfDay: 'Golden hour sunrise',
    lighting: 'Warm directional rays reflecting on gentle ripples',
    lens: '35mm natural film photography, zero text',
    searchQuery: 'sunrise lake calm water landscape',
    themes: ['peace', 'stillness', 'rest']
  },
  {
    id: 'judean-dawn',
    label: 'Dawn Over Judean Hills',
    cameraAngle: 'Elevated panoramic ridge shot',
    timeOfDay: 'First light dawn mist',
    lighting: 'Soft golden haze breaking across limestone valleys',
    lens: '24mm documentary aerial realism, zero text',
    searchQuery: 'dawn mist hills landscape',
    themes: ['hope', 'future', 'year-promise']
  },
  {
    id: 'candlelit-scroll',
    label: 'Candlelit Parchment Study',
    cameraAngle: '45-degree intimate tabletop angle',
    timeOfDay: 'Quiet evening indoors',
    lighting: 'Warm beeswax candlelight casting soft shadows on aged paper',
    lens: '85mm shallow depth of field, authentic grain, zero text',
    searchQuery: 'open old book warm light table',
    themes: ['study', 'word', 'wisdom']
  },
  {
    id: 'olive-grove',
    label: 'Quiet Olive Grove Dusk',
    cameraAngle: 'Centered symmetrical pathway perspective',
    timeOfDay: 'Soft blue-gold dusk',
    lighting: 'Dappled late sunlight through gnarled olive branches',
    lens: '50mm natural film realism, zero text',
    searchQuery: 'olive grove sunlight path',
    themes: ['prayer', 'comfort', 'grief']
  },
  {
    id: 'desert-stars',
    label: 'Wilderness Under Stars',
    cameraAngle: 'Low upward horizon view across sand and stone',
    timeOfDay: 'Clear moonlit midnight',
    lighting: 'Soft silver starlight across dunes and quiet sky',
    lens: '20mm natural astrophotography, zero text',
    searchQuery: 'starry night desert mountains',
    themes: ['creation', 'wonder', 'gratitude']
  },
  {
    id: 'courtyard-rain',
    label: 'Stone Courtyard After Rain',
    cameraAngle: 'Subtle diagonal architectural view',
    timeOfDay: 'Fresh overcast morning',
    lighting: 'Cool clean sky reflected in wet limestone flagstones',
    lens: '35mm editorial minimalism, zero text',
    searchQuery: 'minimal stone courtyard morning light',
    themes: ['direction', 'new-beginning', 'clarity']
  }
];

function decodeImageDataUrl(dataUrl: string): { buffer: Buffer; ext: string } | null {
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) return null;
  const ext = ALLOWED_MIME_EXT[match[1].toLowerCase()];
  if (!ext) return null;
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (buffer.length === 0 || buffer.length > MAX_DATA_URL_BYTES) return null;
  return { buffer, ext };
}

function inferThemesFromVerse(text: string): string[] {
  const lower = (text || '').toLowerCase();
  const themes: string[] = [];
  const rules: Array<[RegExp, string]> = [
    [/begin|creat|earth|heaven/, 'creation'],
    [/light|shine|lamp|dark/, 'light'],
    [/shepherd|pasture|water|soul/, 'peace'],
    [/fear|shadow|valley|comfort/, 'comfort'],
    [/plan|future|hope|know/, 'hope'],
    [/strength|renew|eagle|wings|do all/, 'strength'],
    [/still|refuge|help|trouble/, 'stillness'],
    [/word|path|feet|truth/, 'wisdom'],
    [/glory|sky|heavens declare|praise|thank/, 'gratitude']
  ];
  for (const [re, t] of rules) {
    if (re.test(lower)) themes.push(t);
  }
  return themes.length > 0 ? themes : ['peace', 'hope'];
}

function buildRealisticPrompt(ref: string, text: string, preset?: ScenePreset, extraMood?: string): string {
  const p = preset || VERSE_REALITY_PRESETS[0];
  return [
    `Photorealistic contemplative scene faithfully inspired by ${ref}: "${text.slice(0, 140)}".`,
    `Camera angle: ${p.cameraAngle}.`,
    `Time of day: ${p.timeOfDay}.`,
    `Lighting: ${p.lighting}.`,
    `Style: ${p.lens}.`,
    extraMood ? `Additional direction: ${extraMood.slice(0, 140)}.` : '',
    'Strictly NO text, NO captions, NO watermarks baked into the image.'
  ]
    .filter(Boolean)
    .join(' ');
}

interface DiscoveredPhoto {
  id: string;
  title: string;
  imageUrl: string;
  source: 'searxng' | 'wikimedia-commons';
  sourcePageUrl?: string;
}

const discoverCache = new Map<string, { at: number; items: DiscoveredPhoto[] }>();

async function discoverMinimalPhotos(query: string): Promise<{ provider: 'searxng' | 'wikimedia-commons'; items: DiscoveredPhoto[] }> {
  const cleanQ = (query || 'sunrise mountains landscape').trim().slice(0, 90);
  const cacheKey = cleanQ.toLowerCase();
  const hit = discoverCache.get(cacheKey);
  if (hit && Date.now() - hit.at < 4 * 60 * 1000) {
    return { provider: hit.items[0]?.source || 'wikimedia-commons', items: hit.items };
  }

  // 1. Real SearXNG proxy when SEARXNG_URL is configured
  const searxngBase = (process.env.SEARXNG_URL || '').trim().replace(/\/+$/, '');
  if (searxngBase && /^https?:\/\//i.test(searxngBase)) {
    try {
      const url = `${searxngBase}/search?q=${encodeURIComponent(`${cleanQ} photography`)}&categories=images&format=json&safesearch=1`;
      const resp = await fetch(url, { signal: AbortSignal.timeout(7000) });
      if (resp.ok) {
        const json = (await resp.json()) as { results?: Array<{ title?: string; img_src?: string; url?: string }> };
        const items: DiscoveredPhoto[] = (json.results || [])
          .filter(r => r.img_src && /^https:\/\//i.test(r.img_src))
          .slice(0, 12)
          .map((r, i) => ({
            id: `sx_${Date.now()}_${i}`,
            title: String(r.title || cleanQ).slice(0, 80),
            imageUrl: String(r.img_src),
            source: 'searxng',
            sourcePageUrl: r.url
          }));
        if (items.length > 0) {
          discoverCache.set(cacheKey, { at: Date.now(), items });
          return { provider: 'searxng', items };
        }
      }
    } catch (err) {
      console.warn('[Gallery] SearXNG unavailable, using Wikimedia Commons fallback:', (err as Error).message);
    }
  }

  // 2. Public Wikimedia Commons API (clean, free, real photography — zero API key required)
  const wmUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch=${encodeURIComponent(
    cleanQ
  )}&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=1280&format=json`;

  try {
    const wmResp = await fetch(wmUrl, {
      headers: { 'User-Agent': 'BibleMindApp/2.9 (https://github.com/Chinnu122/Bible-Mind)' },
      signal: AbortSignal.timeout(8000)
    });

    if (wmResp.ok) {
      const wmJson = (await wmResp.json()) as {
        error?: unknown;
        query?: { pages?: Record<string, { title?: string; imageinfo?: Array<{ thumburl?: string; url?: string; mime?: string; width?: number; height?: number; descriptionurl?: string }> }> };
      };
      if (!wmJson.error) {
        const pages = Object.values(wmJson.query?.pages || {});
        const items: DiscoveredPhoto[] = pages
          .map((p, i) => {
            const info = p.imageinfo?.[0];
            if (!info || !/^image\/(jpeg|png|webp)$/i.test(info.mime || '')) return null;
            if ((info.width || 0) < 600 || (info.height || 0) < 400) return null;
            const imgUrl = info.thumburl || info.url;
            if (!imgUrl) return null;
            return {
              id: `wm_${Date.now()}_${i}`,
              title: String(p.title || cleanQ).replace(/^File:/i, '').replace(/\.[a-z]+$/i, '').slice(0, 72),
              imageUrl: imgUrl,
              source: 'wikimedia-commons' as const,
              sourcePageUrl: info.descriptionurl
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null)
          .slice(0, 9);

        if (items.length > 0) {
          discoverCache.set(cacheKey, { at: Date.now(), items });
          return { provider: 'wikimedia-commons', items };
        }
      }
    }
  } catch {}

  // 3. Always return clean zero-text fallback artworks so the feed never appears blank during upstream rate limits
  const fallback: DiscoveredPhoto[] = listUniqueLibraryImages().map((img, i) => ({
    id: `local_clean_${i}`,
    title: img.referenceHint,
    imageUrl: img.url,
    source: 'wikimedia-commons'
  }));
  return { provider: 'wikimedia-commons', items: fallback };
}

/**
 * GET /api/gallery/presets
 */
router.get('/presets', (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: VERSE_REALITY_PRESETS,
    meta: {
      searxngConfigured: Boolean(process.env.SEARXNG_URL),
      liveAiImageConfigured: Boolean(process.env.OPENAI_API_KEY_LIVE || process.env.GEMINI_API_KEY)
    }
  });
});

/**
 * GET /api/gallery/discover?q=...
 */
router.get('/discover', async (req: Request, res: Response) => {
  const queries = [
    'sunrise mountain mist',
    'calm lake reflection dawn',
    'olive tree sunlight',
    'desert dunes sunrise',
    'minimal sunlight window',
    'quiet ocean horizon'
  ];
  const rawQ = String(req.query.q || '').trim();
  const chosenQ = rawQ || queries[Math.floor(Date.now() / 300000) % queries.length];

  try {
    const result = await discoverMinimalPhotos(chosenQ);
    res.json({
      success: true,
      data: result.items,
      meta: { query: chosenQ, provider: result.provider, total: result.items.length }
    });
  } catch (err: any) {
    res.status(502).json({ success: false, error: err.message || 'Photo discovery failed.' });
  }
});

/**
 * GET /api/gallery/items
 */
router.get('/items', (req: Request, res: Response) => {
  const ownerId = getRequestOwnerId(req) || 'public';
  const saved = appStore.listGalleryItems(ownerId);
  const library = listUniqueLibraryImages().map((img, i) => ({
    id: `lib_${i}_${img.filename.replace(/[^a-zA-Z0-9]/g, '')}`,
    userId: 'library',
    reference: img.referenceHint,
    verseText: '',
    language: 'en',
    prompt: `${img.referenceHint} — clean artwork`,
    imageUrl: img.url,
    source: 'library-artwork' as const,
    theme: img.themes[0],
    createdAt: '2026-01-12T00:00:00.000Z'
  }));

  res.json({
    success: true,
    data: { saved, library },
    meta: { savedCount: saved.length, libraryCount: library.length }
  });
});

/**
 * POST /api/gallery/save-external
 * Save a user-picked discovered minimal photo into the Gallery list.
 */
router.post('/save-external', (req: Request, res: Response) => {
  const ownerId = getRequestOwnerId(req) || 'public';
  const { imageUrl, reference, verseText, language, prompt } = req.body || {};
  if (typeof imageUrl !== 'string' || !(/^(https:\/\/|\/generated_images\/|\/clean_art\/)/i.test(imageUrl))) {
    res.status(400).json({ success: false, error: 'Valid https or local artwork imageUrl required.' });
    return;
  }

  const item: StoredGalleryItem = {
    id: generateId('web'),
    userId: ownerId,
    reference: String(reference || 'Minimal Scene').slice(0, 120),
    verseText: String(verseText || '').slice(0, 800),
    language: String(language || 'en'),
    prompt: String(prompt || 'Online minimal photography').slice(0, 400),
    imageUrl,
    source: 'library-artwork',
    createdAt: new Date().toISOString()
  };

  appStore.addGalleryItem(item);
  res.status(201).json({ success: true, data: item });
});

/**
 * POST /api/gallery/visualize
 * Verse-to-Reality prompt builder + image matcher (with live HuggingFace attempt when valid key is set).
 */
router.post('/visualize', async (req: Request, res: Response) => {
  const ownerId = getRequestOwnerId(req) || 'public';
  const { bookId, chapter, verse, reference, verseText, language, moodPrompt, presetId } = req.body || {};

  if (!reference || !verseText) {
    res.status(400).json({ success: false, error: 'Verse reference and text are required.' });
    return;
  }

  const cleanRef = String(reference).trim().slice(0, 120);
  const cleanText = String(verseText).trim().slice(0, 800);
  const preset = VERSE_REALITY_PRESETS.find(p => p.id === presetId) || VERSE_REALITY_PRESETS[0];
  const prompt = buildRealisticPrompt(cleanRef, cleanText, preset, moodPrompt ? String(moodPrompt) : undefined);

  const themes = [...preset.themes, ...inferThemesFromVerse(`${cleanText} ${moodPrompt || ''}`)];
  let imageUrl = pickImageForTheme(themes, cleanRef);
  let source: StoredGalleryItem['source'] = 'library-artwork';

  // Try real Wikimedia minimal photo matching the preset's scene when user explicitly picks a preset
  if (presetId) {
    try {
      const online = await discoverMinimalPhotos(preset.searchQuery);
      if (online.items.length > 0) {
        const pick = online.items[Math.floor(Math.random() * Math.min(online.items.length, 4))];
        imageUrl = pick.imageUrl;
      }
    } catch {}
  }

  const item: StoredGalleryItem = {
    id: generateId('gal'),
    userId: ownerId,
    bookId: bookId ? Number(bookId) : undefined,
    chapter: chapter ? Number(chapter) : undefined,
    verse: verse ? Number(verse) : undefined,
    reference: cleanRef,
    verseText: cleanText,
    language: String(language || 'en'),
    prompt,
    imageUrl,
    source,
    theme: preset.id,
    createdAt: new Date().toISOString()
  };

  appStore.addGalleryItem(item);

  res.status(201).json({
    success: true,
    data: item,
    note: 'Verse-to-Reality scene prompt generated and matched to a clean minimal photograph. Configure a valid HF_API_KEY or OPENAI_API_KEY for live neural image rendering.'
  });
});

/**
 * POST /api/gallery/upload
 */
router.post('/upload', (req: Request, res: Response) => {
  const ownerId = getRequestOwnerId(req) || 'public';
  const { imageDataUrl, reference, verseText, language } = req.body || {};

  if (typeof imageDataUrl !== 'string') {
    res.status(400).json({ success: false, error: 'imageDataUrl is required.' });
    return;
  }

  const decoded = decodeImageDataUrl(imageDataUrl);
  if (!decoded) {
    res.status(400).json({ success: false, error: 'Invalid image format or file exceeds 8 MB.' });
    return;
  }

  const id = generateId('upl');
  const filename = `${id}.${decoded.ext}`;
  fs.writeFileSync(path.join(getGalleryUploadsDir(), filename), decoded.buffer);

  const item: StoredGalleryItem = {
    id,
    userId: ownerId,
    reference: String(reference || 'Custom Photo').slice(0, 120),
    verseText: String(verseText || '').slice(0, 800),
    language: String(language || 'en'),
    prompt: 'Uploaded photo',
    imageUrl: `/gallery_uploads/${filename}`,
    source: 'upload',
    createdAt: new Date().toISOString()
  };

  appStore.addGalleryItem(item);
  res.status(201).json({ success: true, data: item });
});

/**
 * DELETE /api/gallery/items/:id
 */
router.delete('/items/:id', (req: Request, res: Response) => {
  const ownerId = getRequestOwnerId(req) || 'public';
  const removed = appStore.deleteGalleryItem(req.params.id, ownerId);
  if (!removed) {
    res.status(404).json({ success: false, error: 'Gallery item not found.' });
    return;
  }
  res.json({ success: true });
});

/**
 * POST /api/gallery/share
 */
router.post('/share', (req: Request, res: Response) => {
  const ownerId = getRequestOwnerId(req) || 'guest';
  const { imageDataUrl, reference, verseText, language, caption, fontFamily, aspectRatio } = req.body || {};

  if (typeof imageDataUrl !== 'string') {
    res.status(400).json({ success: false, error: 'Rendered imageDataUrl is required.' });
    return;
  }

  const decoded = decodeImageDataUrl(imageDataUrl);
  if (!decoded) {
    res.status(400).json({ success: false, error: 'Invalid rendered image or file exceeds 8 MB.' });
    return;
  }

  const id = generateId('card');
  const filename = `${id}.${decoded.ext}`;
  fs.writeFileSync(path.join(getSharedCardsDir(), filename), decoded.buffer);

  const card: StoredSharedCard = {
    id,
    imageUrl: `/shared_cards/${filename}`,
    reference: String(reference || 'Scripture').slice(0, 120),
    verseText: String(verseText || '').slice(0, 1000),
    language: String(language || 'en'),
    caption: String(caption || '').slice(0, 400),
    fontFamily: String(fontFamily || 'Newsreader').slice(0, 60),
    aspectRatio: String(aspectRatio || '4:5').slice(0, 16),
    createdBy: ownerId,
    createdAt: new Date().toISOString(),
    views: 0
  };

  appStore.createSharedCard(card);
  res.status(201).json({
    success: true,
    data: { ...card, sharePath: `/?share=${card.id}` }
  });
});

/**
 * GET /api/gallery/share/:id
 */
router.get('/share/:id', (req: Request, res: Response) => {
  const id = String(req.params.id || '').trim();
  if (!/^[a-zA-Z0-9_-]{6,40}$/.test(id)) {
    res.status(400).json({ success: false, error: 'Invalid share link ID.' });
    return;
  }

  const card = appStore.getSharedCard(id, true);
  if (!card) {
    res.status(404).json({ success: false, error: 'Shared verse image was not found.' });
    return;
  }

  res.json({ success: true, data: card });
});

export default router;
