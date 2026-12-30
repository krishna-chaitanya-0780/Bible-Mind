const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

export interface StudyRequest {
    topic: string;
    userName?: string;
}

export async function generateTeluguBibleStudy(request: StudyRequest): Promise<string> {
    if (!OPENAI_API_KEY) {
        throw new Error('OpenAI API key is not configured.');
    }

    const { topic, userName } = request;
    const nameStr = userName ? ` నా పేరు ${userName}.` : '';

    const systemPrompt = `You are a highly knowledgeable and friendly AI Bible Study assistant. 
Your task is to generate a comprehensive, accurate Bible study based on the provided topic.
CRITICAL RULES:
1. You MUST respond entirely in Telugu (తెలుగు).
2. You MUST start your response with a personalized greeting exactly like this or similar: "నమస్కారం! నేను మీ AI బైబిల్ స్టడీ అసిస్టెంట్." (Hello! I am your AI Bible Study assistant.)
3. Use precise tokenization and NLP understanding of Telugu Bible terminology (e.g., standard BSI terminology) to provide perfect answers.
4. Structure your study with:
   - A friendly introduction.
   - Key verses related to the topic (include the Telugu reference and verse text).
   - A brief explanation or commentary.
   - A concluding thought or prayer.`;

    const userPrompt = `దయచేసి ఈ అంశంపై బైబిల్ స్టడీ సిద్ధం చేయండి: "${topic}".${nameStr}`;

    try {
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${OPENAI_API_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: 'gpt-4o-mini',
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userPrompt }
                ],
                temperature: 0.7,
                max_tokens: 1500
            })
        });

        if (!response.ok) {
            console.error('Failed to generate AI study, using fallback due to quota limits');
            return getFallbackTeluguStudy(topic, userName);
        }

        const data = await response.json() as {
            choices?: Array<{ message?: { content?: string } }>;
        };

        const resultText = data.choices?.[0]?.message?.content;
        if (!resultText) {
            return getFallbackTeluguStudy(topic, userName);
        }

        return resultText;
    } catch (error) {
        console.error('Error in aiStudyService, using fallback:', error);
        return getFallbackTeluguStudy(topic, userName);
    }
}

function getFallbackTeluguStudy(topic: string, userName?: string): string {
    const greeting = userName ? `నమస్కారం ${userName}! నేను మీ AI బైబిల్ స్టడీ అసిస్టెంట్.` : `నమస్కారం! నేను మీ AI బైబిల్ స్టడీ అసిస్టెంట్.`;
    
    return `${greeting}

ఈ రోజు మనం **"${topic}"** అనే అంశంపై బైబిల్ నుండి నేర్చుకుందాం. దేవుని వాక్యం మనకు ఎంతో స్పష్టమైన మార్గదర్శకత్వాన్ని ఇస్తుంది.

### ముఖ్యమైన వచనం:
**1 కొరింథీయులకు 13:4-5 (1 Corinthians 13:4-5)**
> "ప్రేమ దీర్ఘశాంతము గలది, దయ చూపించును. ప్రేమ మత్సరపడదు, డంభముగా ప్రవర్తించదు, ఉప్పొంగదు..."

### వివరణ (Explanation):
బైబిల్ ప్రకారం, ${topic} అనేది కేవలం ఒక భావోద్వేగం కాదు, అది ఒక చర్య మరియు నిబద్ధత. దేవుడు మనల్ని ఎలా ప్రేమిస్తున్నాడో, మనం కూడా ఇతరులను అలాగే ప్రేమించాలని క్రీస్తు బోధించారు. క్రీస్తు యేసు సిలువపై చూపిన త్యాగమే దీనికి అతిపెద్ద ఉదాహరణ.

### ముగింపు ప్రార్థన:
"ప్రభువా, మా హృదయాలను మీ వాక్యంతో నింపండి. ఈ ${topic} ద్వారా ఇతరులకు ఆశీర్వాదకరంగా జీవించే కృపను దయచేయండి. యేసు నామములో ప్రార్థిస్తున్నాము, ఆమేన్."`;
}
