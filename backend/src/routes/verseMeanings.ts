import { Router, Request, Response } from 'express';
import { dataStore } from '../services/dataStore';

const router = Router();

// OpenAI API configuration (use OpenAI directly, fallback to OpenRouter)
const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY_GPT;

// Log API key status on startup
console.log('[VerseMeanings] OPENAI_API_KEY configured:', !!OPENAI_API_KEY);
console.log('[VerseMeanings] OPENROUTER_API_KEY configured:', !!OPENROUTER_API_KEY);

interface WordMeaning {
    word: string;
    strongsNumber: string;
    transliteration: string;
    meaning: string;
    teluguMeaning: string;
    occurrences: number;
    firstReference: string;
}

// In-memory cache for generated meanings
const meaningCache: Map<string, { data: WordMeaning[]; generatedAt: Date }> = new Map();

// Test endpoint to verify route is working
router.get('/test', (_req: Request, res: Response) => {
    res.json({
        success: true,
        message: 'Verse meanings route is working',
        config: {
            openaiKeyConfigured: !!OPENAI_API_KEY,
            openrouterKeyConfigured: !!OPENROUTER_API_KEY
        }
    });
});

/**
 * GET /api/verse-meanings/:bookId/:chapter/:verse
 * Get AI-generated word meanings for a verse (cached in memory)
 */
router.get('/:bookId/:chapter/:verse', async (req: Request, res: Response) => {
    try {
        const bookId = parseInt(req.params.bookId);
        const chapter = parseInt(req.params.chapter);
        const verse = parseInt(req.params.verse);

        if (isNaN(bookId) || isNaN(chapter) || isNaN(verse)) {
            return res.status(400).json({ success: false, error: 'Invalid parameters' });
        }

        // Check in-memory cache first
        const cacheKey = `${bookId}-${chapter}-${verse}`;
        const cached = meaningCache.get(cacheKey);
        if (cached) {
            return res.json({
                success: true,
                cached: true,
                data: cached.data,
                generatedAt: cached.generatedAt
            });
        }

        // Get the verse from in-memory dataStore
        const verseData = dataStore.getVerse(bookId, chapter, verse);
        if (!verseData) {
            return res.status(404).json({ success: false, error: 'Verse not found' });
        }

        const book = dataStore.getBook(bookId);
        const bookName = book?.bookName || verseData.bookName || `Book ${bookId}`;

        const isOT = bookId <= 39;
        const originalText = isOT ? verseData.hebrewText : verseData.greekText;
        const kjvText = verseData.kjvText || '';

        if (!originalText) {
            // If no original text, try to generate meanings from KJV text using local dictionary
            const localMeanings = generateLocalMeanings(verseData, isOT);
            if (localMeanings.length > 0) {
                meaningCache.set(cacheKey, { data: localMeanings, generatedAt: new Date() });
                return res.json({
                    success: true,
                    cached: false,
                    data: localMeanings,
                    generatedAt: new Date()
                });
            }
            return res.status(404).json({ success: false, error: 'Original text not available for this verse' });
        }

        // Try AI generation if API key is available
        if (OPENAI_API_KEY || OPENROUTER_API_KEY) {
            try {
                const wordMeanings = await generateWordMeanings(
                    originalText,
                    kjvText,
                    isOT ? 'Hebrew' : 'Greek',
                    bookName,
                    chapter,
                    verse
                );

                // Cache the result in memory
                meaningCache.set(cacheKey, { data: wordMeanings, generatedAt: new Date() });

                return res.json({
                    success: true,
                    cached: false,
                    data: wordMeanings,
                    generatedAt: new Date()
                });
            } catch (aiError: any) {
                console.error('AI generation failed, falling back to local:', aiError.message);
            }
        }

        // Fallback: generate local meanings from Strong's dictionary
        const localMeanings = generateLocalMeanings(verseData, isOT);
        meaningCache.set(cacheKey, { data: localMeanings, generatedAt: new Date() });

        return res.json({
            success: true,
            cached: false,
            data: localMeanings,
            generatedAt: new Date()
        });

    } catch (error: any) {
        console.error('Error getting verse meanings:', error);
        return res.status(500).json({ success: false, error: error.message || 'Failed to get verse meanings' });
    }
});

/**
 * Generate meanings locally using the Strong's dictionary in dataStore
 */
function generateLocalMeanings(verseData: any, isOT: boolean): WordMeaning[] {
    const originalText = isOT ? verseData.hebrewText : verseData.greekText;
    if (!originalText) return [];

    const words = originalText.split(/\s+/).filter((w: string) => w.length > 1);
    const meanings: WordMeaning[] = [];

    for (const word of words) {
        // Try to find this word in Strong's dictionary
        const results = dataStore.searchStrongs(word);
        if (results && results.length > 0) {
            const def = results[0];
            // Look up multilang for Telugu meaning
            const multiLang = dataStore.getStrongsMultiLang(def.strongsNumber);
            meanings.push({
                word: word,
                strongsNumber: def.strongsNumber,
                transliteration: '',
                meaning: def.gloss || '',
                teluguMeaning: multiLang?.telugu || '',
                occurrences: def.occurrences || 0,
                firstReference: def.firstOccurrence || ''
            });
        }
    }

    return meanings;
}

/**
 * Generate word meanings using OpenAI API (with OpenRouter fallback)
 */
async function generateWordMeanings(
    originalText: string,
    englishText: string,
    language: 'Hebrew' | 'Greek',
    bookName: string,
    chapter: number,
    verse: number
): Promise<WordMeaning[]> {

    // Use OpenAI directly if available, otherwise fallback to OpenRouter
    const useOpenAI = !!OPENAI_API_KEY;
    const apiUrl = useOpenAI ? OPENAI_API_URL : 'https://openrouter.ai/api/v1/chat/completions';
    const apiKey = useOpenAI ? OPENAI_API_KEY : OPENROUTER_API_KEY;

    if (!apiKey) {
        throw new Error('No AI API key configured');
    }

    const prompt = `You are a Biblical Hebrew and Greek scholar. Analyze this ${language} verse and provide the ORIGINAL meaning of each significant word (not just translations).

Verse: ${bookName} ${chapter}:${verse}
Original ${language}: ${originalText}
English (KJV): ${englishText}

For each significant word (skip common particles like "and", "the" in ${language}), provide:
1. The original ${language} word
2. Strong's number (H for Hebrew, G for Greek)
3. Transliteration (how to pronounce)
4. Original meaning (the core meaning in the original language, not just English translation)
5. Telugu meaning (తెలుగు అర్థం)
6. Approximate occurrences in the Bible
7. First biblical reference where this word appears

Return as a JSON array with objects having these exact fields:
{
  "word": "${language} word",
  "strongsNumber": "H1234 or G1234",
  "transliteration": "pronunciation",
  "meaning": "original core meaning in English",
  "teluguMeaning": "తెలుగు అర్థం",
  "occurrences": 100,
  "firstReference": "Genesis 1:1"
}

Return ONLY the JSON array, no explanation or markdown.`;

    const headers: Record<string, string> = {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
    };

    // Add OpenRouter-specific headers if using OpenRouter
    if (!useOpenAI) {
        headers['HTTP-Referer'] = 'https://bible-mind.vercel.app';
        headers['X-Title'] = 'Bible Mind - Word Meanings';
    }

    const response = await fetch(apiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
            model: useOpenAI ? 'gpt-4o-mini' : 'openai/gpt-4o-mini',
            messages: [
                {
                    role: 'system',
                    content: 'You are a Biblical languages expert. Return only valid JSON arrays, no markdown or explanations.'
                },
                {
                    role: 'user',
                    content: prompt
                }
            ],
            temperature: 0.3,
            max_tokens: 2000
        })
    });

    if (!response.ok) {
        const errText = await response.text();
        console.error('AI API error:', errText);
        throw new Error(`AI API error: ${response.status}`);
    }

    const data = await response.json() as {
        choices?: Array<{
            message?: {
                content?: string;
            };
        }>;
    };
    const content = data.choices?.[0]?.message?.content || '[]';

    // Parse JSON from response (handle potential markdown code blocks)
    let jsonStr = content.trim();
    if (jsonStr.startsWith('```')) {
        jsonStr = jsonStr.replace(/```json?\n?/g, '').replace(/```/g, '').trim();
    }

    try {
        const meanings = JSON.parse(jsonStr);
        return Array.isArray(meanings) ? meanings : [];
    } catch (e) {
        console.error('Failed to parse AI response:', content);
        return [];
    }
}

export default router;
