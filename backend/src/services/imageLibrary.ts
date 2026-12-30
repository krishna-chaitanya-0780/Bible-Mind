import fs from 'fs';
import path from 'path';

export interface LibraryImageMeta {
  filename: string;
  url: string;
  referenceHint: string;
  themes: string[];
}

// Curated zero-text artworks only (excludes old AI images that had garbled baked-in text).
const CLEAN_ARTWORKS: LibraryImageMeta[] = [
  {
    filename: 'Psalm_23_4_1.png',
    url: '/generated_images/Psalm_23_4_1.png',
    referenceHint: 'Valley of Light',
    themes: ['grief', 'fear', 'comfort', 'dark-season', 'courage', 'protection', 'loss', 'perseverance']
  },
  {
    filename: 'Psalm_119_105_1766572201524.jpg',
    url: '/generated_images/Psalm_119_105_1766572201524.jpg',
    referenceHint: 'Lamp Unto My Feet',
    themes: ['direction', 'wisdom', 'decisions', 'guidance', 'study', 'word', 'truth', 'light', 'clarity', 'new-beginning']
  },
  {
    filename: 'Psalm_19_1_1766663783688.jpg',
    url: '/generated_images/Psalm_19_1_1766663783688.jpg',
    referenceHint: 'Morning Glory',
    themes: ['peace', 'stillness', 'anxiety', 'rest', 'hope', 'future', 'gratitude', 'praise', 'joy', 'year-promise', 'wonder']
  },
  {
    filename: 'Genesis_1_1_1767962026540.jpg',
    url: '/generated_images/Genesis_1_1_1767962026540.jpg',
    referenceHint: 'Radiant Wings',
    themes: ['strength', 'creation', 'beginning', 'purpose', 'exhaustion', 'work', 'leadership', 'temptation', 'endurance']
  },
  {
    filename: 'background-bible.jpg',
    url: '/clean_art/background-bible.jpg',
    referenceHint: 'Open Study Bible',
    themes: ['study', 'word', 'discipline', 'wisdom', 'reflection', 'peace', 'hope', 'prayer', 'year-promise']
  }
];

export function listUniqueLibraryImages(): LibraryImageMeta[] {
  const imagesDir = path.join(__dirname, '../../public/generated_images');
  const cleanDir = path.join(__dirname, '../../public/clean_art');

  return CLEAN_ARTWORKS.filter(item => {
    if (item.url.startsWith('/generated_images/')) {
      return fs.existsSync(path.join(imagesDir, item.filename));
    }
    if (item.url.startsWith('/clean_art/')) {
      return fs.existsSync(path.join(cleanDir, item.filename));
    }
    return true;
  });
}

export function pickImageForTheme(themes: string[], _preferReference?: string): string {
  const images = listUniqueLibraryImages();
  if (images.length === 0) return '/clean_art/background-bible.jpg';

  let best = images[0];
  let bestScore = -1;
  const target = new Set(themes.map(t => t.toLowerCase()));

  for (const img of images) {
    let score = 0;
    for (const t of img.themes) {
      if (target.has(t.toLowerCase())) score += 2;
    }
    if (score > bestScore) {
      bestScore = score;
      best = img;
    }
  }

  return best.url;
}
