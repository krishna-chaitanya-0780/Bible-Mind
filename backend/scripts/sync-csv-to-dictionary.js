const fs = require('fs');
const path = require('path');
const csvParser = require('csv-parser');

const CSV_PATH = path.join(__dirname, '../data/StrongsWithTelugu.csv');
const DICT_PATH = path.join(__dirname, '../../frontend/public/data/strongs_dictionary.json');
const OUTPUT_CSV_PATH = path.join(__dirname, '../data/TeluguHindiStrongs.csv');

function normalizeKey(key) {
  if (!key) return '';
  const match = key.trim().match(/^([HG])0*(\d+)$/i);
  if (match) {
    return match[1].toUpperCase() + match[2];
  }
  return key.trim().toUpperCase();
}

function normalizeKeyToFull(key) {
  if (!key) return '';
  const match = key.trim().match(/^([HG])0*(\d+)$/i);
  if (match) {
    const num = match[2].padStart(4, '0');
    return match[1].toUpperCase() + num;
  }
  return key.trim().toUpperCase();
}

async function run() {
  console.log('Starting sync from StrongsWithTelugu.csv to strongs_dictionary.json...');

  if (!fs.existsSync(CSV_PATH)) {
    console.error(`CSV file not found at: ${CSV_PATH}`);
    process.exit(1);
  }

  if (!fs.existsSync(DICT_PATH)) {
    console.error(`Dictionary file not found at: ${DICT_PATH}`);
    process.exit(1);
  }

  const csvEntries = new Map();

  await new Promise((resolve, reject) => {
    fs.createReadStream(CSV_PATH)
      .pipe(csvParser())
      .on('data', (row) => {
        const strongsRaw = row["Strong's Number"] || row["strongs_number"] || row["strongs"] || '';
        const normalized = normalizeKey(strongsRaw);
        if (!normalized) return;

        const teluguWord = (row["Telugu Word"] || row["telugu_word"] || '').trim();
        const teluguMeaning = (row["Telugu Meaning"] || row["telugu_meaning"] || '').trim();

        csvEntries.set(normalized, {
          strongsRaw,
          teluguWord,
          teluguMeaning,
          originalRow: row
        });
      })
      .on('end', resolve)
      .on('error', reject);
  });

  console.log(`Parsed ${csvEntries.size} entries from CSV.`);

  // 1. Load strongs_dictionary.json
  console.log('Loading strongs_dictionary.json...');
  const dictData = JSON.parse(fs.readFileSync(DICT_PATH, 'utf8'));

  let mergedCount = 0;
  let greekMerged = 0;
  let hebrewMerged = 0;

  for (const [key, value] of Object.entries(dictData)) {
    const normalizedKey = normalizeKey(key);
    if (csvEntries.has(normalizedKey)) {
      const csvEntry = csvEntries.get(normalizedKey);
      const teluguVal = csvEntry.teluguMeaning || csvEntry.teluguWord;
      
      if (teluguVal) {
        value.telugu = teluguVal;
        mergedCount++;
        if (normalizedKey.startsWith('G')) {
          greekMerged++;
        } else {
          hebrewMerged++;
        }
      }
    }
  }

  console.log('Saving updated strongs_dictionary.json...');
  fs.writeFileSync(DICT_PATH, JSON.stringify(dictData, null, 2), 'utf8');
  console.log(`Merged ${mergedCount} entries into JSON dictionary (Hebrew: ${hebrewMerged}, Greek: ${greekMerged}).`);

  // 2. Generate and overwrite backend/data/TeluguHindiStrongs.csv
  console.log('Generating backend TeluguHindiStrongs.csv...');
  const csvRows = ['strongs_number,telugu_word,telugu_meaning,hindi_word,hindi_meaning'];
  
  // Format should match: strongs_number,telugu_word,telugu_meaning,hindi_word,hindi_meaning
  // Keep the leading zeros for this file if the backend service dataStore.ts maps headers correctly and normalizes keys.
  // Actually, dataStore.ts uses:
  // const strongsNumber = this.normalizeStrongsNumber(strongsNumberRaw);
  // Let's ensure strongs_number is formatted nicely, e.g., H0001, G0001 (or G1/H1 depending on original)
  // Let's write them out using standard leading zeros: H0001, G0001 etc.
  for (const [normalizedKey, csvEntry] of csvEntries.entries()) {
    const fullStrongsKey = normalizeKeyToFull(normalizedKey);
    const teluguWord = csvEntry.teluguWord.replace(/"/g, '""');
    const teluguMeaning = csvEntry.teluguMeaning.replace(/"/g, '""');
    // Hindi can remain empty
    csvRows.push(`"${fullStrongsKey}","${teluguWord}","${teluguMeaning}","",""`);
  }

  fs.writeFileSync(OUTPUT_CSV_PATH, csvRows.join('\n'), 'utf8');
  console.log(`Successfully wrote ${csvRows.length - 1} entries to ${OUTPUT_CSV_PATH}`);
  console.log('Sync completed successfully!');
}

run().catch(err => {
  console.error('Error running sync:', err);
});
