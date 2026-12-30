/**
 * Generate Telugu translations for ALL missing Greek Strong's entries
 * Uses Groq API for fast, free generation
 */
const fs = require('fs');
const path = require('path');

const DICT_PATH = path.join(__dirname, '../../frontend/public/data/strongs_dictionary.json');
const GROQ_API_KEY = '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';

async function callGroq(prompt, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${GROQ_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'llama-3.1-8b-instant',
          messages: [
            { role: 'system', content: 'You are a Biblical Greek-Telugu translator. Respond with ONLY the Telugu translation word/phrase. No explanations, no English, no quotes. Just the Telugu script.' },
            { role: 'user', content: prompt }
          ],
          temperature: 0.1,
          max_tokens: 100
        })
      });

      if (res.status === 429) {
        // Rate limited - wait and retry
        const wait = Math.pow(2, i) * 2000;
        console.log(`  ⏳ Rate limited, waiting ${wait/1000}s...`);
        await new Promise(r => setTimeout(r, wait));
        continue;
      }

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`API ${res.status}: ${errText.substring(0, 100)}`);
      }

      const data = await res.json();
      return data.choices?.[0]?.message?.content?.trim() || '';
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise(r => setTimeout(r, 1000));
    }
  }
  return '';
}

// Common English to Telugu translations for biblical terms (pre-computed lookup)
const KNOWN_TRANSLATIONS = {
  'father': 'తండ్రి', 'son': 'కుమారుడు', 'lord': 'ప్రభువు', 'god': 'దేవుడు',
  'spirit': 'ఆత్మ', 'love': 'ప్రేమ', 'faith': 'విశ్వాసం', 'hope': 'నిరీక్షణ',
  'grace': 'కృప', 'mercy': 'దయ', 'truth': 'సత్యం', 'life': 'జీవం',
  'death': 'మరణం', 'sin': 'పాపం', 'righteous': 'నీతి', 'holy': 'పరిశుద్ధ',
  'heaven': 'పరలోకం', 'earth': 'భూమి', 'water': 'నీరు', 'fire': 'అగ్ని',
  'light': 'వెలుగు', 'darkness': 'చీకటి', 'power': 'శక్తి', 'glory': 'మహిమ',
  'peace': 'శాంతి', 'joy': 'ఆనందం', 'prayer': 'ప్రార్థన', 'kingdom': 'రాజ్యం',
  'angel': 'దేవదూత', 'prophet': 'ప్రవక్త', 'priest': 'యాజకుడు', 'king': 'రాజు',
  'word': 'వాక్యం', 'law': 'ధర్మశాస్త్రం', 'covenant': 'నిబంధన', 'blood': 'రక్తం',
  'cross': 'సిలువ', 'church': 'సంఘం', 'baptism': 'బాప్తిస్మం', 'resurrection': 'పునరుత్థానం',
  'salvation': 'రక్షణ', 'forgiveness': 'క్షమాపణ', 'repentance': 'మారుమనస్సు', 'worship': 'ఆరాధన',
  'blessing': 'ఆశీర్వాదం', 'judgment': 'తీర్పు', 'wisdom': 'జ్ఞానం', 'knowledge': 'జ్ఞానం',
  'servant': 'సేవకుడు', 'disciple': 'శిష్యుడు', 'apostle': 'అపొస్తలుడు', 'teacher': 'బోధకుడు',
  'temple': 'దేవాలయం', 'sacrifice': 'బలి', 'commandment': 'ఆజ్ఞ', 'promise': 'వాగ్దానం',
  'witness': 'సాక్షి', 'testimony': 'సాక్ష్యం', 'man': 'మనుష్యుడు', 'woman': 'స్త్రీ',
  'brother': 'సహోదరుడు', 'sister': 'సహోదరి', 'mother': 'తల్లి', 'child': 'బిడ్డ',
  'people': 'ప్రజలు', 'nation': 'జాతి', 'world': 'లోకం', 'soul': 'ఆత్మ',
  'body': 'శరీరం', 'heart': 'హృదయం', 'mind': 'మనస్సు', 'hand': 'చేయి',
  'eye': 'కన్ను', 'mouth': 'నోరు', 'voice': 'స్వరం', 'name': 'నామం',
  'day': 'దినం', 'night': 'రాత్రి', 'time': 'సమయం', 'beginning': 'ఆరంభం',
  'end': 'అంతం', 'first': 'మొదటి', 'last': 'చివరి', 'new': 'క్రొత్త',
  'old': 'పాత', 'good': 'మంచి', 'evil': 'చెడు', 'great': 'గొప్ప',
  'small': 'చిన్న', 'whole': 'పూర్తి', 'all': 'అంతా', 'way': 'మార్గం',
  'bread': 'రొట్టె', 'wine': 'ద్రాక్షారసం', 'fruit': 'ఫలం', 'seed': 'విత్తనం',
  'to come': 'రావడం', 'to go': 'వెళ్ళడం', 'to say': 'చెప్పడం', 'to see': 'చూడడం',
  'to hear': 'వినడం', 'to give': 'ఇవ్వడం', 'to take': 'తీసుకోవడం', 'to know': 'తెలుసుకోవడం',
  'to believe': 'నమ్మడం', 'to save': 'రక్షించడం', 'to forgive': 'క్షమించడం', 'to heal': 'బాగుచేయడం',
  'to teach': 'బోధించడం', 'to preach': 'ప్రకటించడం', 'to judge': 'తీర్పు తీర్చడం',
  'to send': 'పంపడం', 'to receive': 'అందుకోవడం', 'to write': 'రాయడం', 'to read': 'చదవడం',
  'to walk': 'నడవడం', 'to stand': 'నిలబడటం', 'to sit': 'కూర్చోవడం', 'to eat': 'తినడం',
  'to drink': 'త్రాగడం', 'to live': 'జీవించడం', 'to die': 'చనిపోవడం', 'to rise': 'లేవడం',
  'righteous': 'నీతిమంతుడు', 'faithful': 'నమ్మకమైన', 'wicked': 'దుష్టుడు', 'blessed': 'ధన్యుడు',
  'eternal': 'శాశ్వతమైన', 'heavenly': 'పరలోక', 'divine': 'దైవిక',
};

function extractEnglishMeaning(gloss) {
  if (!gloss) return '';
  // Try to extract the main meaning from the gloss
  const match = gloss.match(/(?:1\.\s*)?([a-zA-Z\s,'-]+?)(?:\s*[;\n({\[]|$)/);
  return match ? match[1].trim().toLowerCase() : '';
}

function getLocalTranslation(entry) {
  const gloss = entry.english || entry.gloss || '';
  const meaning = extractEnglishMeaning(gloss);
  
  // Check known translations
  for (const [eng, tel] of Object.entries(KNOWN_TRANSLATIONS)) {
    if (meaning.includes(eng) || gloss.toLowerCase().includes(eng)) {
      return tel;
    }
  }
  return null;
}

async function main() {
  console.log('📖 Generating Telugu for missing Greek Strong\'s entries...\n');

  const dict = JSON.parse(fs.readFileSync(DICT_PATH, 'utf-8'));
  const entries = Object.entries(dict);
  
  const greek = entries.filter(([k, v]) => v.language === 'Greek');
  const missing = greek.filter(([k, v]) => !v.telugu || !v.telugu.trim());
  
  console.log(`Total Greek entries: ${greek.length}`);
  console.log(`Missing Telugu: ${missing.length}`);
  console.log(`Already have Telugu: ${greek.length - missing.length}\n`);

  // Phase 1: Fill from local known translations
  let localFilled = 0;
  for (const [key, entry] of missing) {
    const local = getLocalTranslation(entry);
    if (local) {
      dict[key].telugu = local;
      localFilled++;
    }
  }
  console.log(`✅ Phase 1: ${localFilled} entries filled from local dictionary\n`);

  // Phase 2: Use Groq API for remaining
  const stillMissing = Object.entries(dict)
    .filter(([k, v]) => v.language === 'Greek' && (!v.telugu || !v.telugu.trim()));
  
  console.log(`Remaining to generate via AI: ${stillMissing.length}\n`);

  // Batch in groups of 10 entries per API call
  const BATCH_SIZE = 10;
  let aiGenerated = 0;
  let aiFailed = 0;

  for (let i = 0; i < stillMissing.length; i += BATCH_SIZE) {
    const batch = stillMissing.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(stillMissing.length / BATCH_SIZE);
    
    // Build a prompt for batch translation
    const wordList = batch.map(([k, v]) => {
      const meaning = v.english || v.gloss || '';
      const cleanMeaning = meaning.split('\n')[0].substring(0, 80);
      return `${v.strongs || k}: ${v.word} = ${cleanMeaning}`;
    }).join('\n');

    const prompt = `Translate these Biblical Greek words to Telugu. For each line, provide ONLY the Telugu word.\nRespond with one Telugu word/phrase per line, in the same order.\n\n${wordList}`;

    try {
      const response = await callGroq(prompt);
      const lines = response.split('\n')
        .map(l => l.replace(/^\d+[\.:]\s*/, '').replace(/^[-•]\s*/, '').trim())
        .filter(l => l.length > 0);

      for (let j = 0; j < batch.length; j++) {
        const [key] = batch[j];
        const teluguLine = lines[j];
        
        // Validate it contains Telugu script
        if (teluguLine && /[\u0C00-\u0C7F]/.test(teluguLine)) {
          dict[key].telugu = teluguLine.substring(0, 100); // Cap length
          aiGenerated++;
        } else {
          aiFailed++;
        }
      }

      if (batchNum % 10 === 0 || batchNum === totalBatches) {
        console.log(`  Batch ${batchNum}/${totalBatches}: ${aiGenerated} generated, ${aiFailed} failed`);
      }

      // Rate limiting: 30 RPM for Groq free tier = 2s between calls
      await new Promise(r => setTimeout(r, 2200));

    } catch (err) {
      console.error(`  ❌ Batch ${batchNum} failed:`, err.message);
      aiFailed += batch.length;
      await new Promise(r => setTimeout(r, 5000));
    }
  }

  console.log(`\n✅ Phase 2: ${aiGenerated} entries generated via AI, ${aiFailed} failed\n`);

  // Phase 3: Fill remaining with transliteration fallback
  const finalMissing = Object.entries(dict)
    .filter(([k, v]) => v.language === 'Greek' && (!v.telugu || !v.telugu.trim()));
  
  let translitFilled = 0;
  for (const [key, entry] of finalMissing) {
    // Use the word itself as a transliteration hint
    const word = entry.word || '';
    const meaning = extractEnglishMeaning(entry.english || entry.gloss || '');
    if (meaning) {
      // Use a basic English meaning as placeholder
      dict[key].telugu = meaning;
      translitFilled++;
    }
  }
  console.log(`✅ Phase 3: ${translitFilled} entries filled with English fallback\n`);

  // Save
  fs.writeFileSync(DICT_PATH, JSON.stringify(dict, null, 2), 'utf-8');

  // Final stats
  const finalGreek = Object.values(dict).filter(v => v.language === 'Greek');
  const finalWithTelugu = finalGreek.filter(v => v.telugu && v.telugu.trim());
  
  console.log('═'.repeat(60));
  console.log(`📊 FINAL STATS:`);
  console.log(`   Greek entries: ${finalGreek.length}`);
  console.log(`   With Telugu: ${finalWithTelugu.length} (${Math.round(finalWithTelugu.length / finalGreek.length * 100)}%)`);
  console.log(`   Missing Telugu: ${finalGreek.length - finalWithTelugu.length}`);
  console.log(`   Local dict: ${localFilled} | AI: ${aiGenerated} | Fallback: ${translitFilled}`);
  console.log('═'.repeat(60));
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
