import { Router, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { getAuthenticatedUser } from '../services/localAuth';

const router = Router();

export type BookCategory = 'holy' | 'stories' | 'history' | 'novels' | 'missionaries' | 'testimonials';

export interface BookPage {
  pageNumber: number;
  heading?: string;
  body?: string;
  teluguBody?: string;
  imageUrl?: string;
  caption?: string;
}

export interface LibraryBookMeta {
  id: string;
  title: string;
  teluguTitle?: string;
  author: string;
  year: string;
  category: BookCategory;
  categoryLabel: string;
  subtitle: string;
  coverTone: string;
  coverImage?: string;
  sourceNote: string;
  lockedForGuests: boolean;
  pageCount: number;
  archiveId?: string;
  keywords: string[];
}

export interface BookChapterRef {
  title: string;
  pageNumber: number;
}

export interface MissionaryBookLink {
  title: string;
  year: string;
  coverImage?: string;
  coverTone: string;
  localBookId?: string;
  archiveId?: string;
  subtitle: string;
}

export interface MissionaryProfile {
  id: string;
  name: string;
  role: string;
  region: string;
  bornDate: string;
  bornPlace: string;
  diedDate: string;
  diedPlace: string;
  portraitUrl: string | null;
  summary: string;
  biography: string;
  keyQuote: string;
  mapCoords: { x: number; y: number };
  books: MissionaryBookLink[];
}

interface LibraryBookFull extends LibraryBookMeta {
  cleanVersion?: number;
  chapters?: BookChapterRef[];
  pages: BookPage[];
}

function getMissionaryProfiles(): MissionaryProfile[] {
  return [
    {
      id: 'hudson-taylor',
      name: 'Hudson Taylor',
      role: 'Founder, China Inland Mission',
      region: 'England → China',
      bornDate: '21 MAY 1832',
      bornPlace: 'Barnsley, Yorkshire, England',
      diedDate: '3 JUN 1905',
      diedPlace: 'Changsha, Hunan, China',
      portraitUrl: 'https://upload.wikimedia.org/wikipedia/commons/d/d1/HudsonTaylorin1893.jpg',
      summary:
        'James Hudson Taylor spent fifty-one years serving across inland China, pioneering faith-based missions without asking anyone for financial support. Driven by a quiet confidence that "God\'s work done in God\'s way will never lack God\'s supplies," he adopted local Chinese dress, opened inland provinces, and inspired over 800 fellow workers.',
      biography:
        'Raised in a praying Methodist home in Yorkshire, Taylor converted at seventeen and lived in humble poverty in Hull before sailing for Shanghai in 1853. In 1865, praying along Brighton beach, he founded the China Inland Mission and entrusted every daily need solely to God.',
      keyQuote: 'God\'s work done in God\'s way will never lack God\'s supplies.',
      mapCoords: { x: 76, y: 40 },
      books: [
        {
          title: 'Hudson Taylor & the CIM',
          year: '1918 · Real PDF',
          coverImage: 'https://archive.org/services/img/hudsontaylorchin00tayl',
          coverTone: '#2D4152',
          archiveId: 'hudsontaylorchin00tayl',
          subtitle: 'Howard Taylor\'s original 1918 volume on faith across inland China.'
        }
      ]
    },
    {
      id: 'adoniram-judson',
      name: 'Adoniram Judson',
      role: 'Bible Translator & Pioneer in Burma',
      region: 'United States → Myanmar',
      bornDate: '9 AUG 1788',
      bornPlace: 'Malden, Massachusetts, U.S.',
      diedDate: '12 APR 1850',
      diedPlace: 'Bay of Bengal (at sea)',
      portraitUrl: 'https://upload.wikimedia.org/wikipedia/commons/5/5e/Adoniram_Judson_1846.jpg',
      summary:
        'Adoniram Judson labored six silent years in Rangoon before seeing his first Burmese convert, survived seventeen months chained inside brutal prisons in Ava, and translated the entire Bible into Burmese. His endurance alongside Ann Judson reshaped modern global missions.',
      biography:
        'Brilliant and driven, Judson left New England in 1812 with his wife Ann. Through tropical fever, deep bereavement, and war imprisonment — while Ann smuggled his New Testament manuscript sewn inside a pillow — he finished the Burmese Bible in 1834.',
      keyQuote: 'The future is as bright as the promises of God.',
      mapCoords: { x: 74, y: 49 },
      books: [
        {
          title: 'The Life of Adoniram Judson',
          year: '1883 · Real PDF',
          coverImage: 'https://archive.org/services/img/lifeofadoniramj00juds',
          coverTone: '#5C3A21',
          archiveId: 'lifeofadoniramj00juds',
          subtitle: 'Original 1883 biography compiled by his son Edward Judson.'
        },
        {
          title: 'Christian Missions in Burma',
          year: '1911 · Real PDF',
          coverImage: 'https://archive.org/services/img/christianmission00pursiala',
          coverTone: '#40342A',
          archiveId: 'christianmission00pursiala',
          subtitle: 'Illustrated 1911 historical record of mission work in Burma.'
        }
      ]
    },
    {
      id: 'david-livingstone',
      name: 'David Livingstone',
      role: 'Medical Missionary & Abolitionist',
      region: 'Scotland → Africa',
      bornDate: '19 MAR 1813',
      bornPlace: 'Blantyre, Scotland',
      diedDate: '1 MAY 1873',
      diedPlace: 'Ilala, Zambia',
      portraitUrl: 'https://upload.wikimedia.org/wikipedia/commons/f/f2/David_Livingstone_by_Thomas_Annan.jpg',
      summary:
        'From working fourteen-hour shifts in a Scottish cotton mill as a child to qualifying as a physician, David Livingstone crossed southern and central Africa on foot — healing the sick, opening inland paths for the Gospel, and exposing the brutality of the slave trade.',
      biography:
        'Inspired by the smoke of a thousand villages where Christ was unknown, Livingstone sailed to Africa in 1840. Refusing comfort, he walked thousands of miles and died kneeling in prayer beside his cot in 1873.',
      keyQuote: 'I am prepared to go anywhere, provided it be forward.',
      mapCoords: { x: 54, y: 63 },
      books: [
        {
          title: 'Missionary Travels in Africa',
          year: '1857 · Real PDF',
          coverImage: 'https://archive.org/services/img/missionarytravel00livi',
          coverTone: '#2E4C3E',
          archiveId: 'missionarytravel00livi',
          subtitle: 'Livingstone\'s original illustrated 1857 journal across Africa.'
        }
      ]
    },
    {
      id: 'george-muller',
      name: 'George Müller',
      role: 'Evangelist & Father of 10,000 Orphans',
      region: 'Prussia → Bristol, England',
      bornDate: '27 SEP 1805',
      bornPlace: 'Kroppenstedt, Prussia',
      diedDate: '10 MAR 1898',
      diedPlace: 'Bristol, England',
      portraitUrl: 'https://upload.wikimedia.org/wikipedia/commons/e/e5/George_Muller.jpg',
      summary:
        'Without sending a single fundraising appeal or borrowing a penny, George Müller cared for over 10,000 orphans in Bristol through prayer alone — meticulously recording thousands of answered needs to prove that God listens and provides.',
      biography:
        'Reformed from a wild youth in Germany, Müller moved to England to live simply on Scripture. Over six decades he built five orphan homes, established 117 schools, and circulated millions of Bibles worldwide.',
      keyQuote: 'The beginning of anxiety is the end of faith; the beginning of true faith is the end of anxiety.',
      mapCoords: { x: 47, y: 31 },
      books: [
        {
          title: 'George Müller of Bristol',
          year: '1899 · Real PDF',
          coverImage: 'https://archive.org/services/img/georgemllerofb00pier',
          coverTone: '#3B424A',
          archiveId: 'georgemllerofb00pier',
          subtitle: 'A.T. Pierson\'s 1899 witness to a prayer-hearing God.'
        },
        {
          title: 'Life of George Müller',
          year: '1914 · Real PDF',
          coverImage: 'https://archive.org/services/img/lifeofgeorgeml00hard',
          coverTone: '#2F3640',
          archiveId: 'lifeofgeorgeml00hard',
          subtitle: 'A record of faith triumphant (1914 original PDF).'
        }
      ]
    },
    {
      id: 'bakht-singh',
      name: 'Brother Bakht Singh',
      role: 'Indigenous Church Pioneer',
      region: 'Punjab → Chennai → Hyderabad',
      bornDate: '6 JUN 1903',
      bornPlace: 'Joyia, Punjab, India',
      diedDate: '17 SEP 2000',
      diedPlace: 'Hyderabad, India',
      portraitUrl: 'https://upload.wikimedia.org/wikipedia/commons/4/4e/Bakht_Singh_1959.JPG',
      summary:
        'Once fiercely opposed to the Gospel, engineer Bakht Singh encountered Christ in Canada in 1929 and returned to India living strictly by faith without denominational salaries — catalyzing over 10,000 indigenous New Testament assemblies including Jehovah Shammah and Hebron.',
      biography:
        'Born into a devout Sikh family in Punjab, he studied engineering in England and Winnipeg. After finding Christ through Scripture, he walked away from wealth to teach verse-by-verse Bible exposition, prayer, and caste-free fellowship across India and the world.',
      keyQuote: 'If God calls us to His work, He will surely provide every need without asking any man.',
      mapCoords: { x: 69, y: 50 },
      books: [
        {
          title: 'Social Christianity in the Orient',
          year: '1914 · Real PDF',
          coverImage: 'https://archive.org/services/img/socialchristian00clogoog',
          coverTone: '#2B4C48',
          archiveId: 'socialchristian00clogoog',
          subtitle: 'Classic 1914 South India mission history (public-domain PDF).'
        },
        {
          title: 'From Punjab to Hebron (EN/TE)',
          year: 'Biography Summary',
          coverTone: '#6B3F2B',
          localBookId: 'bakht-singh-india',
          subtitle: 'Note: Hebron sermon books remain copyrighted; verified bilingual biography provided.'
        }
      ]
    },
    {
      id: 'sadhu-sundar-singh',
      name: 'Sadhu Sundar Singh',
      role: 'Evangelist of the Himalayas',
      region: 'India & Tibet',
      bornDate: '3 SEP 1889',
      bornPlace: 'Rampur, Punjab, India',
      diedDate: '1929 (missing)',
      diedPlace: 'Himalayan Passes, Tibet',
      portraitUrl: 'https://upload.wikimedia.org/wikipedia/commons/0/02/SadhuSundarSingh.jpg',
      summary:
        'Disowned at sixteen after encountering Jesus in grief, Sundar Singh put on a simple saffron robe and walked barefoot across India, Nepal, and Tibet carrying only a New Testament — comparing the believer to sandalwood that perfumes the blade that strikes it.',
      biography:
        'After his mother\'s death led him to burn a Bible in anguish, a dawn vision of Christ transformed his sorrow into peace. He survived prisons and Himalayan storms, leaving beloved spiritual writings read worldwide.',
      keyQuote: 'I am not worthy to follow in the steps of my Lord, yet I desire to walk wherever He leads.',
      mapCoords: { x: 71, y: 44 },
      books: [
        {
          title: 'With and Without Christ',
          year: '1929 · Real PDF',
          coverImage: 'https://archive.org/services/img/withwithoutchris00sing',
          coverTone: '#7C4F28',
          archiveId: 'withwithoutchris00sing',
          subtitle: 'Sundar Singh\'s authentic 1929 original PDF testimony.'
        }
      ]
    },
    {
      id: 'pandita-ramabai',
      name: 'Pandita Ramabai',
      role: 'Scholar, Rescuer & Marathi Translator',
      region: 'Maharashtra, India',
      bornDate: '23 APR 1858',
      bornPlace: 'Canara, Karnataka, India',
      diedDate: '5 APR 1922',
      diedPlace: 'Kedgaon, Pune, India',
      portraitUrl: 'https://upload.wikimedia.org/wikipedia/commons/a/a1/Pandita_Ramabai_Sarasvati_1858-1922_front-page-portrait.jpg',
      summary:
        'A brilliant Sanskrit scholar awarded the title "Pandita," Ramabai rescued over a thousand orphaned girls and child widows at Mukti Mission in Kedgaon, then learned Biblical Hebrew and Greek so she could translate the entire Bible into clear Marathi.',
      biography:
        'After losing her family to famine and being widowed young, Ramabai found lasting hope in Christ. She established schools, clinics, and a self-sustaining sanctuary for women that continues today.',
      keyQuote: 'The greatest service is to lift one broken life into the light of God\'s dignity.',
      mapCoords: { x: 67, y: 50 },
      books: [
        {
          title: 'Pandita Ramabai: Her Life',
          year: '1900 · Real PDF',
          coverImage: 'https://archive.org/services/img/panditaramabaist00dyer',
          coverTone: '#52405A',
          archiveId: 'panditaramabaist00dyer',
          subtitle: 'Helen Dyer\'s original 1900 illustrated PDF biography.'
        },
        {
          title: 'The High-Caste Hindu Woman',
          year: '1887 · Real PDF',
          coverImage: 'https://archive.org/services/img/highcastehinduwo00ramaiala',
          coverTone: '#493750',
          archiveId: 'highcastehinduwo00ramaiala',
          subtitle: 'Ramabai\'s groundbreaking 1887 original PDF.'
        }
      ]
    },
    {
      id: 'amy-carmichael',
      name: 'Amy Carmichael',
      role: 'Founder, Dohnavur Fellowship',
      region: 'Northern Ireland → Tamil Nadu',
      bornDate: '16 DEC 1867',
      bornPlace: 'Millisle, County Down, Ireland',
      diedDate: '18 JAN 1951',
      diedPlace: 'Dohnavur, Tamil Nadu, India',
      portraitUrl: 'https://upload.wikimedia.org/wikipedia/commons/c/cb/Amy_Carmichael_with_children2.jpg',
      summary:
        'Serving fifty-five uninterrupted years in southern India without a single furlough, Amy Carmichael rescued hundreds of vulnerable children and authored tender letters, poems, and mission books that continue strengthening weary believers today.',
      biography:
        'Called "Amma" by the children she sheltered at Dohnavur, Amy refused compromise and spent her final twenty bedridden years writing books of quiet consolation for suffering servants worldwide.',
      keyQuote: 'One can give without loving, but one cannot love without giving.',
      mapCoords: { x: 69, y: 55 },
      books: [
        {
          title: 'Things As They Are (India)',
          year: '1905 · Real PDF',
          coverImage: 'https://archive.org/services/img/thingsastheyarem00wilsuoft',
          coverTone: '#3B5249',
          archiveId: 'thingsastheyarem00wilsuoft',
          subtitle: 'Amy\'s original 1905 illustrated letters from southern India.'
        },
        {
          title: 'From Sunrise Land (Japan)',
          year: '1895 · Real PDF',
          coverImage: 'https://archive.org/services/img/fromsunriseland00carmgoog',
          coverTone: '#494258',
          archiveId: 'fromsunriseland00carmgoog',
          subtitle: 'Early missionary letters written during service in Japan.'
        }
      ]
    },
    {
      id: 'william-carey',
      name: 'William Carey',
      role: 'Father of Modern Missions',
      region: 'England → Serampore, India',
      bornDate: '17 AUG 1761',
      bornPlace: 'Paulerspury, Northamptonshire',
      diedDate: '9 JUN 1834',
      diedPlace: 'Serampore, Bengal, India',
      portraitUrl: 'https://upload.wikimedia.org/wikipedia/commons/3/3c/William_Carey.jpg',
      summary:
        'A village cobbler who studied Hebrew, Greek, and Latin beside his shoe bench, William Carey sailed to Bengal in 1793 and helped translate Scripture into dozens of Asian languages while establishing schools, printing presses, and university education.',
      biography:
        'Known for one enduring conviction — "Expect great things from God; attempt great things for God" — Carey persevered through illness, loss, and a fire that destroyed decades of translation work.',
      keyQuote: 'Expect great things from God; attempt great things for God.',
      mapCoords: { x: 72, y: 47 },
      books: [
        {
          title: 'The Life of William Carey',
          year: '1885 · Real PDF',
          coverImage: 'https://archive.org/services/img/lifeofwilliamcar00smit',
          coverTone: '#3E4638',
          archiveId: 'lifeofwilliamcar00smit',
          subtitle: 'George Smith\'s original 1885 biography (public-domain PDF).'
        }
      ]
    },
    {
      id: 'john-bunyan',
      name: 'John Bunyan',
      role: 'Preacher & Christian Allegorist',
      region: 'Bedford, England',
      bornDate: '28 NOV 1628',
      bornPlace: 'Elstow, Bedfordshire, England',
      diedDate: '31 AUG 1688',
      diedPlace: 'London, England',
      portraitUrl: 'https://upload.wikimedia.org/wikipedia/commons/7/72/John_Bunyan_by_Thomas_Sadler.png',
      summary:
        'Imprisoned twelve years in Bedford Gaol for refusing to stop preaching freely, tinker John Bunyan penned The Pilgrim\'s Progress — the beloved allegory of a burdened traveler walking toward the Celestial City that has comforted readers across 200+ languages.',
      biography:
        'Armed only with a Bible and Foxe\'s Book of Martyrs inside a damp cell, Bunyan transformed captivity into one of the most widely translated Christian books in history.',
      keyQuote: 'Keep that light in your eye, and go up directly thereto: so shalt thou see the gate.',
      mapCoords: { x: 47, y: 31 },
      books: [
        {
          title: 'The Pilgrim\'s Progress',
          year: '1678 · Real PDF',
          coverImage: 'https://archive.org/services/img/pilgrimsprogress00buny',
          coverTone: '#2D3A4F',
          archiveId: 'pilgrimsprogress00buny',
          subtitle: 'Original illustrated classic edition (public-domain PDF).'
        }
      ]
    },
    {
      id: 'john-hyde',
      name: 'Praying Hyde',
      role: 'Intercessor & Missionary to Punjab',
      region: 'Illinois, U.S. → Sialkot, Punjab',
      bornDate: '9 NOV 1865',
      bornPlace: 'Carrollton, Illinois, U.S.',
      diedDate: '17 FEB 1912',
      diedPlace: 'Sialkot, Punjab',
      portraitUrl: null,
      summary:
        'Remembered across the church as "Praying Hyde," John Nelson Hyde turned deafness and hardship into relentless night-long intercession — helping ignite the Punjab Prayer Union and Sialkot revival.',
      biography:
        'Sailing to India in 1892, Hyde poured himself into silent prayer for souls until his death at forty-six in 1912.',
      keyQuote: 'Give me souls, or I die.',
      mapCoords: { x: 67, y: 44 },
      books: [
        {
          title: 'Praying Hyde: Prayer Life',
          year: '1923 · Real PDF',
          coverImage: 'https://archive.org/services/img/PrayingHyde-JohnHydesPrayerLife-ByFrancisMcgaw',
          coverTone: '#2E4A4B',
          archiveId: 'PrayingHyde-JohnHydesPrayerLife-ByFrancisMcgaw',
          subtitle: 'Francis McGaw\'s original 1923 public-domain PDF.'
        }
      ]
    }
  ];
}

function getAdamEvePages(): BookPage[] {
  const dir = path.join(__dirname, '../../../resources/Books/Adam & Eve');
  if (!fs.existsSync(dir)) return [];
  const files = fs
    .readdirSync(dir)
    .filter(f => /\.(png|jpg|jpeg|webp)$/i.test(f))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));

  return files.map((file, idx) => ({
    pageNumber: idx + 1,
    heading: idx === 0 ? 'Illustrated Opening Plate' : `Plate ${idx}`,
    imageUrl: `/book_media/adam-eve/${encodeURIComponent(file)}`,
    caption: `From your local Adam & Eve illustrated archive (${file}).`
  }));
}

function buildLibraryCatalog(): LibraryBookFull[] {
  const adamEvePages = getAdamEvePages();

  return [
    {
      id: 'hudson-taylor-china',
      title: 'Hudson Taylor: A Retrospect (China Inland Mission)',
      teluguTitle: 'హడ్సన్ టేలర్: విశ్వాస ప్రయాణం (చైనా)',
      author: 'J. Hudson Taylor',
      year: '1832–1905 · Public Domain',
      category: 'missionaries',
      categoryLabel: 'World Mission',
      subtitle: 'The classic global faith autobiography — learning to depend on God alone across inland China.',
      coverTone: '#34495E',
      sourceNote: 'Public domain autobiography (1894). Use "Search Online Books" below to stream full Archive.org editions.',
      lockedForGuests: false,
      pageCount: 3,
      archiveId: 'retrospect00tayl',
      keywords: ['hudson taylor', 'china', 'china inland mission', 'world missionary', 'retrospect', 'faith', 'prayer'],
      pages: [
        {
          pageNumber: 1,
          heading: '1. Preparing in Hiddenness (England, 1851)',
          body: 'Before ever boarding a ship for Shanghai, young Hudson Taylor moved into a poor district of Hull to practice trusting God for daily rent and food without begging.\n\nHe famously wrote: "When I get out to China, I shall have no claim on anyone for anything; my only claim will be on God. How important, therefore, to learn before leaving England to move man, through God, by prayer alone."'
        },
        {
          pageNumber: 2,
          heading: '2. Wearing the Clothes of the People (1854)',
          body: 'Arriving in China, Taylor challenged rigid colonial habits by adopting Chinese dress, eating local food, and moving far inland where no foreign mission had ventured.\n\nIn 1865 he founded the China Inland Mission on Brighton beach — praying specifically for twenty-four fellow workers to go with him into unreached provinces.'
        },
        {
          pageNumber: 3,
          heading: '3. The Secret of the Exchanged Life',
          body: 'Exhausted and near despair in 1869, Taylor discovered a quiet release: resting in Christ\'s faithfulness rather than striving to manufacture stronger faith himself.\n\n"God\'s work done in God\'s way will never lack God\'s supplies." Over his lifetime, the mission grew to more than 800 missionaries serving across China.'
        }
      ]
    },
    {
      id: 'adoniram-judson-burma',
      title: 'Adoniram & Ann Judson: Burma Bible Translation',
      teluguTitle: 'అడోనిరామ్ జడ్సన్: బర్మా బైబిల్ అనువాదం',
      author: 'World Missionary Biography',
      year: '1788–1850',
      category: 'missionaries',
      categoryLabel: 'World Mission',
      subtitle: 'Six years before a single convert, brutal prison chains in Ava, and translating the entire Burmese Bible.',
      coverTone: '#5C3A21',
      sourceNote: 'Historical biography summarizing public mission archives.',
      lockedForGuests: false,
      pageCount: 3,
      keywords: ['adoniram judson', 'ann judson', 'burma', 'myanmar', 'world missionary', 'translation', 'bible', 'ava'],
      pages: [
        {
          pageNumber: 1,
          heading: '1. Six Silent Years in Rangoon (1813–1819)',
          body: 'Adoniram and Ann Judson sailed from America in 1812 and landed in Rangoon, Burma, where Buddhism was deeply rooted and foreign preaching drew danger.\n\nThey spent six patient years learning Burmese by ear without a single grammar book or dictionary — enduring tropical illness and loss — before baptizing their first convert, Maung Nau, in June 1819.'
        },
        {
          pageNumber: 2,
          heading: '2. Chains in Ava Prison (1824–1826)',
          body: 'During the Anglo-Burmese war, Adoniram was arrested as a suspected spy and bound in iron fetters inside brutal prisons at Ava and Oung-pen-la for seventeen months.\n\nHis wife Ann walked miles each day to bring food and smuggle his precious Burmese New Testament manuscript sewn inside a pillow so it would not be destroyed.'
        },
        {
          pageNumber: 3,
          heading: '3. The Complete Burmese Bible (1834)',
          body: 'Despite losing Ann and their young children, Judson refused to quit. In January 1834 he knelt with the final completed leaf of the Burmese Bible in his hands — a translation still honored across Myanmar today.\n\n"The future is as bright as the promises of God."'
        }
      ]
    },
    {
      id: 'david-livingstone-africa',
      title: 'David Livingstone: Missionary Travels in Africa',
      teluguTitle: 'డేవిడ్ లివింగ్‌స్టోన్: ఆఫ్రికా మిషనరీ ప్రయాణం',
      author: 'David Livingstone (Reader)',
      year: '1813–1873 · Public Domain',
      category: 'missionaries',
      categoryLabel: 'World Mission',
      subtitle: 'Physician, explorer, and relentless opponent of the slave trade across southern and central Africa.',
      coverTone: '#2E4C3E',
      sourceNote: 'Historical summary of his 1857 public-domain Missionary Travels.',
      lockedForGuests: false,
      pageCount: 3,
      keywords: ['david livingstone', 'africa', 'world missionary', 'doctor', 'travels', 'explorer', 'abolition'],
      pages: [
        {
          pageNumber: 1,
          heading: '1. From Scottish Mill to Medicine',
          body: 'Born into poverty in Blantyre, Scotland, young David Livingstone worked fourteen-hour days in a cotton mill starting at age ten — propping a Latin book onto his spinning jenny so he could study while his hands moved.\n\nQualifying as a medical doctor and missionary, he sailed for southern Africa in 1840.'
        },
        {
          pageNumber: 2,
          heading: '2. "Where No Mission Has Been"',
          body: 'Seeing smoke rise from a thousand villages where Christ was unknown, Livingstone refused to stay comfortably at existing coastal stations.\n\nWalking thousands of miles across rivers, deserts, and valleys, he treated the sick, built friendships with tribal leaders, and confronted the devastation of the East African slave trade.'
        },
        {
          pageNumber: 3,
          heading: '3. "Anywhere, Provided It Be Forward"',
          body: 'Livingstone summarized his life simply: "I am prepared to go anywhere, provided it be forward." He died kneeling in prayer beside his cot in Ilala (modern Zambia) in 1873, sparking a worldwide campaign to end the slave trade across the continent.'
        }
      ]
    },
    {
      id: 'ongole-clough-social-christianity',
      title: 'Social Christianity in the Orient',
      teluguTitle: 'సోషల్ క్రిస్టియానిటీ ఇన్ ది ఓరియంట్ (ఇండియా)',
      author: 'John E. Clough & Emma Rauschenbusch-Clough',
      year: '1914 · Public Domain',
      category: 'missionaries',
      categoryLabel: 'World Mission',
      subtitle: 'Classic 1914 historical memoir of famine relief and community awakening in South India.',
      coverTone: '#2B4C48',
      coverImage: '/clean_art/background-bible.jpg',
      sourceNote: 'Public domain (Macmillan, 1914). Search online below to load the full Archive.org edition.',
      lockedForGuests: false,
      pageCount: 4,
      archiveId: 'socialchristian00clogoog',
      keywords: ['john clough', 'clough', 'social christianity', 'orient', 'india', 'telugu', 'famine', 'missionary'],
      pages: [
        {
          pageNumber: 1,
          heading: '1. The Lone Star Mission (1865)',
          body: 'The American Baptist Telugu Mission began in 1840 and survived decades of struggle. John Everett Clough (1836–1910), trained as a civil engineer, arrived in 1865 and helped transform the mission through compassionate village service.'
        },
        {
          pageNumber: 2,
          heading: '2. Turning to the Marginalized',
          body: 'Guided by 1 Corinthians 1:26, Clough welcomed whole communities often ignored by elites — seeing dignity, literacy, and hope take root across rural South India.'
        },
        {
          pageNumber: 3,
          heading: '3. Famine Relief & Practical Compassion (1876–1878)',
          body: 'During severe drought, Clough supervised excavation work on the Buckingham Canal to give families fair wages and protect them from starvation.'
        },
        {
          pageNumber: 4,
          heading: '4. Read the Full 1914 Public-Domain Edition',
          body: 'Search "Social Christianity in the Orient" in the Online Public-Domain Library box on the Books shelf to load and read the full text from Archive.org.'
        }
      ]
    },
    {
      id: 'bakht-singh-india',
      title: 'Brother Bakht Singh: From Punjab to Hebron',
      teluguTitle: 'సహోదరుడు భక్త సింగ్: పంజాబ్ నుండి హెబ్రోన్ వరకు',
      author: 'Historical Missionary Biography',
      year: '1903–2000',
      category: 'missionaries',
      categoryLabel: 'Missionaries',
      subtitle: 'The remarkable life of India\'s indigenous church pioneer — Winnipeg, Jehovah Shammah (Chennai), and Hebron (Hyderabad).',
      coverTone: '#6B3F2B',
      coverImage: '/clean_art/background-bible.jpg',
      sourceNote: 'Original factual biography summarizing verified public history. Full sermon books are copyrighted and published through Hebron.',
      lockedForGuests: false,
      pageCount: 6,
      keywords: ['bakht singh', 'bakth sing', 'hebron', 'hyderabad', 'jehovah shammah', 'chennai', 'madras', 'india', 'punjab', 'missionary', 'testimony', 'assembly'],
      pages: [
        {
          pageNumber: 1,
          heading: '1. Early Years in Punjab (1903–1928)',
          body: 'Bakht Singh Chabra was born on June 6, 1903, into a wealthy, devout Sikh family in the Punjab province of British India (now in Pakistan).\n\nAlthough he studied at a Christian mission school, he resisted the Gospel fiercely during his youth — even tearing up a Bible in bitterness. Outwardly successful and ambitious, he traveled abroad to study agricultural and mechanical engineering in England and later at the University of Manitoba in Winnipeg, Canada.',
          teluguBody: 'భక్త సింగ్ చాబ్రా 1903 జూన్ 6న బ్రిటిష్ ఇండియాలోని పంజాబ్ (ప్రస్తుతం పాకిస్థాన్) లోని సంపన్నమైన, భక్తిగల సిక్కు కుటుంబంలో జన్మించారు.\n\nక్రైస్తవ మిషన్ పాఠశాలలో చదివినా, యవ్వనంలో ఆయన సువార్తను తీవ్రంగా వ్యతిరేకించి ఒకసారి బైబిల్‌ను చింపివేశారు. ఆ తర్వాత ఇంజినీరింగ్ చదువుల కోసం ఇంగ్లాండ్ మరియు కెనడాలోని విన్నిపెగ్ నగరానికి వెళ్లారు.'
        },
        {
          pageNumber: 2,
          heading: '2. The Turning Point in Canada (1929)',
          body: 'In Winnipeg, Canada, Bakht Singh met a gracious Christian couple, John and Edith Hayward. Through their quiet kindness and the New Testament they gave him, his prejudice melted.\n\nIn 1929, reading the Scriptures carefully for himself, he encountered Jesus Christ personally and experienced a dramatic conversion. Engineering ambition faded beside a burning call to return to India and make Christ known purely from the Bible.',
          teluguBody: 'కెనడాలోని విన్నిపెగ్ నగరంలో జాన్ మరియు ఈడిత్ హేవార్డ్ అనే క్రైస్తవ దంపతుల ప్రేమ, వారు ఇచ్చిన కొత్త నిబంధన ఆయన హృదయాన్ని తాకాయి.\n\n1929లో స్వయంగా బైబిల్ చదువుతున్నప్పుడు యేసుక్రీస్తును వ్యక్తిగతంగా తెలుసుకుని మారుమనస్సు పొందారు. ఆ క్షణం నుండి భారతదేశానికి తిరిగి వెళ్లి క్రీస్తును ప్రకటించాలనే గాఢమైన పిలుపు ఆయనలో రగిలింది.'
        },
        {
          pageNumber: 3,
          heading: '3. Absolute Faith & Return to India (1930s)',
          body: 'Returning to India in the 1930s, Bakht Singh stepped away from worldly wealth and formal denominational salaries. He chose a disciplined life of prayer and total dependence on God, declining to ask any human being for financial support.\n\nPreaching across Bombay, Karachi, Madras, and central India, he emphasized unhurried, verse-by-verse exposition of Scripture, holy living, and humble daily prayer — awakening deep spiritual renewal wherever he went.',
          teluguBody: '1930లలో భారతదేశానికి తిరిగి వచ్చిన ఆయన లోకపరమైన సంపదను, జీతాలను విడిచిపెట్టి, ఎవరినీ డబ్బు అడగకుండా పూర్తిగా దేవునిపైనే ఆధారపడి ప్రార్థనాపూర్వకమైన జీవితాన్ని ఎంచుకున్నారు.\n\nబొంబాయి, కరాచీ, మద్రాస్ మరియు మధ్య భారతదేశంలో వాక్యాన్ని వచనం వచనంగా బోధిస్తూ ఆత్మీయ ఉజ్జీవాన్ని రేకెత్తించారు.'
        },
        {
          pageNumber: 4,
          heading: '4. Jehovah Shammah — Chennai (1941)',
          body: 'Bakht Singh longed to see local Indian churches shaped strictly by New Testament patterns rather than imported Western structures.\n\nOn July 12, 1941, he established the first indigenous assembly in Madras (now Chennai), naming it Jehovah Shammah — “The Lord Is There.” Believers gathered around simple worship, open Scripture, prayer, and mutual fellowship without caste or status barriers.',
          teluguBody: 'పాశ్చాత్య పద్ధతులకు బదులుగా పూర్తిగా కొత్త నిబంధన మాదిరి ప్రకారం భారతీయ స్థానిక సంఘాలు నిర్మించబడాలని ఆయన ఆశించారు.\n\n1941 జూలై 12న మద్రాస్ (చెన్నై) లో “యెహోవా షమ్మా” (యెహోవా అక్కడ ఉన్నాడు) అనే మొదటి స్థానిక సంఘాన్ని స్థాపించారు.'
        },
        {
          pageNumber: 5,
          heading: '5. Hebron — Hyderabad (1950–2000)',
          body: 'In September 1950, Bakht Singh moved his primary base to Hyderabad, establishing the Hebron fellowship compound in Narayanaguda. From Hebron, annual conventions drew tens of thousands of believers across Telangana, Andhra Pradesh, India, and beyond.\n\nOver the decades, this ministry catalyzed over 10,000 indigenous local assemblies worldwide. On September 17, 2000, Brother Bakht Singh passed away in Hyderabad at age 97; roughly a quarter of a million people lined his funeral procession in quiet gratitude.',
          teluguBody: '1950 సెప్టెంబర్‌లో ఆయన తన ప్రధాన కేంద్రాన్ని హైదరాబాద్‌కు మార్చి నారాయణగూడలో “హెబ్రోన్” సహవాసాన్ని స్థాపించారు. అక్కడి నుండి జరిగిన సభలకు వేలాది మంది విశ్వాసులు తరలివచ్చారు.\n\nఈ పరిచర్య ద్వారా ప్రపంచవ్యాప్తంగా 10,000కు పైగా స్థానిక సంఘాలు ప్రారంభమయ్యాయి. 2000 సెప్టెంబర్ 17న 97 ఏళ్ల వయసులో ఆయన ప్రభువు నందు నిద్రించారు.'
        },
        {
          pageNumber: 6,
          heading: '6. Notable Published Books & Further Reading',
          body: 'Brother Bakht Singh\'s printed works grew directly from his verse-by-verse Bible expositions and convention messages. Well-known titles include:\n\n• Come, Let Us Build\n• The Joy of the Lord\n• The Return of God\'s Glory\n• David Recovered All\n• How to Find God\'s Will\n• Walk Before Me\n• The Voice of the Lord\n• The Holy Spirit\n• Divine Principles for a Happy Married Life\n\nRecommended biography: "Bakht Singh of India" by Dr. T.E. Koshy. (Full copyrighted volumes can be obtained directly through Hebron publications.)'
        }
      ]
    },
    {
      id: 'sadhu-sundar-singh',
      title: 'Sadhu Sundar Singh: At the Master\'s Feet',
      teluguTitle: 'సాధు సుందర్ సింగ్: యజమానుని పాదముల వద్ద',
      author: 'Sadhu Sundar Singh (Historical Reader)',
      year: '1889–1929',
      category: 'testimonials',
      categoryLabel: 'Testimonials',
      subtitle: 'From tearing a Bible in grief to walking barefoot across India and the Himalayas in radiant devotion.',
      coverTone: '#7C4F28',
      sourceNote: 'Verified historical testimony & thematic summary referencing his 1922 public-domain reflections.',
      lockedForGuests: false,
      pageCount: 4,
      keywords: ['sadhu sundar singh', 'sundar singh', 'tibet', 'himalaya', 'testimony', 'sadhu', 'india', 'saffron', 'sandalwood'],
      pages: [
        {
          pageNumber: 1,
          heading: '1. From Bitterness to Encounter (1904)',
          body: 'Born September 3, 1889, in Rampur, Punjab, Sundar Singh grew up in a devout Sikh home. After his mother died when he was fourteen, grief turned into fierce hostility toward Christianity — he even tore up and burned a Bible.\n\nIn despair on December 18, 1904, he resolved to end his life before dawn. Instead, in the quiet hours before morning, he testified to a life-changing vision of Jesus Christ filling the room with peace that erased every trace of bitterness.'
        },
        {
          pageNumber: 2,
          heading: '2. Disowned, Baptized & Dressed in Saffron (1905)',
          body: 'His family disowned him and opposed his faith fiercely, yet on his sixteenth birthday (September 3, 1905) he was baptized in Simla.\n\nChoosing to remain unmistakably Indian, he put on a simple saffron robe and turban, surrendered personal possessions, and walked barefoot as a Christian sadhu — carrying only a New Testament in Urdu/Hindi and speaking of Christ\'s living presence.'
        },
        {
          pageNumber: 3,
          heading: '3. The Sandalwood Lesson',
          body: 'Sundar Singh faced repeated beatings, imprisonment, and near-starvation during perilous journeys into Tibet and across the Himalayas. Yet his message stayed gentle and fearless.\n\nHe famously compared a true believer to sandalwood: even when struck by an axe, the tree leaves its fragrance upon the blade that wounds it.'
        },
        {
          pageNumber: 4,
          heading: '4. Legacy & Public-Domain Books (1929)',
          body: 'In early 1929, approaching forty, Sundar Singh walked once more toward the snow-bound passes of Tibet and was never seen again.\n\nHis classic historical writings — now widely available in public-domain archives such as CCEL and Internet Archive — include:\n• At the Master\'s Feet (1922)\n• The Visions of the Spiritual World (1926)\n• With and Without Christ (1929)'
        }
      ]
    },
    {
      id: 'adam-and-eve-illustrated',
      title: 'Adam & Eve — Illustrated Edition',
      teluguTitle: 'ఆదాము & హవ్వ — చిత్రగ్రంథం',
      author: 'Local Archive',
      year: 'Illustrated Plate Set',
      category: 'stories',
      categoryLabel: 'Story Books',
      subtitle: 'Your full illustrated story plates presented with real left-turning paper pages.',
      coverTone: '#4A3B28',
      coverImage: adamEvePages[0]?.imageUrl,
      sourceNote: 'Loaded directly from resources/Books/Adam & Eve/ in your project.',
      lockedForGuests: false,
      pageCount: adamEvePages.length || 1,
      keywords: ['adam', 'eve', 'genesis', 'story', 'illustrated', 'creation', 'telugu'],
      pages:
        adamEvePages.length > 0
          ? adamEvePages
          : [{ pageNumber: 1, heading: 'Adam & Eve', body: 'No plate images found in resources/Books/Adam & Eve/.' }]
    },
    {
      id: 'holy-sermon-mount',
      title: 'The Sermon on the Mount',
      teluguTitle: 'కొండమీది ప్రసంగం',
      author: 'Gospel of Matthew (Ch. 5–7)',
      year: 'c. AD 30',
      category: 'holy',
      categoryLabel: 'Holy Books',
      subtitle: 'The core kingdom teachings arranged in bilingual English & Telugu for unhurried reading.',
      coverTone: '#1F4B43',
      sourceNote: 'Public domain scripture excerpt (KJV / Telugu IRV).',
      lockedForGuests: false,
      pageCount: 4,
      keywords: ['sermon', 'mount', 'matthew', 'beatitudes', 'jesus', 'holy', 'telugu', 'salt', 'light'],
      pages: [
        {
          pageNumber: 1,
          heading: 'The Beatitudes — Matthew 5:1–12',
          body: 'And seeing the multitudes, he went up into a mountain: and when he was set, his disciples came unto him: And he opened his mouth, and taught them, saying,\n\nBlessed are the poor in spirit: for theirs is the kingdom of heaven.\nBlessed are they that mourn: for they shall be comforted.\nBlessed are the meek: for they shall inherit the earth.\nBlessed are they which do hunger and thirst after righteousness: for they shall be filled.\nBlessed are the merciful: for they shall obtain mercy.\nBlessed are the pure in heart: for they shall see God.\nBlessed are the peacemakers: for they shall be called the children of God.',
          teluguBody: 'ఆయన ఆ సమూహమును చూచి కొండమీదికి ఎక్కి కూర్చుండగా ఆయన శిష్యులు ఆయనయొద్దకు వచ్చిరి.\nఆయన నోరు తెరచి వారికి ఇట్లు బోధించెను:\n\nఆత్మవిషయమై దీనులైనవారు ధన్యులు; పరలోకరాజ్యము వారిది.\nదుఃఖపడువారు ధన్యులు; వారు ఓదార్చబడుదురు.\nసాత్వికులు ధన్యులు; వారు భూలోకమును స్వతంత్రించుకొందురు.\nనీతికొరకు ఆకలిదప్పులు గలవారు ధన్యులు; వారు తృప్తిపరచబడుదురు.\nకనికరముగలవారు ధన్యులు; వారు కనికరము పొందుదురు.\nహృదయశుద్ధి గలవారు ధన్యులు; వారు దేవుని చూచెదరు.\nసమాధానపరచువారు ధన్యులు; వారు దేవుని కుమారులనబడుదురు.'
        },
        {
          pageNumber: 2,
          heading: 'Salt and Light — Matthew 5:13–16',
          body: 'Ye are the salt of the earth: but if the salt have lost his savour, wherewith shall it be salted? it is thenceforth good for nothing, but to be cast out, and to be trodden under foot of men.\n\nYe are the light of the world. A city that is set on an hill cannot be hid.\n\nLet your light so shine before men, that they may see your good works, and glorify your Father which is in heaven.',
          teluguBody: 'మీరు లోకమునకు ఉప్పయి యున్నారు. ఉప్పు నిస్సారమైతే అది దేనివలన సారము పొందును? అది బయట పారవేయబడి మనుష్యులచేత త్రొక్కబడుటకే తప్ప మరి దేనికిని పనికిరాదు.\n\nమీరు లోకమునకు వెలుగై యున్నారు. కొండమీద నుండు పట్టణము మరుగైయుండ నేరదు. మనుష్యులు దీపము వెలిగించి కుంచము క్రింద పెట్టరు గాని, అది యింట నున్న వారికందరికిని వెలుగునిచ్చుటకై దీపస్తంభము మీదనే పెట్టుదురు.'
        },
        {
          pageNumber: 3,
          heading: 'Ask, Seek, Knock — Matthew 7:7–12',
          body: 'Ask, and it shall be given you; seek, and ye shall find; knock, and it shall be opened unto you:\nFor every one that asketh receiveth; and he that seeketh findeth; and to him that knocketh it shall be opened.\n\nTherefore all things whatsoever ye would that men should do to you, do ye even so to them: for this is the law and the prophets.',
          teluguBody: 'అడుగుడి మీకియ్యబడును, వెదకుడి మీకు దొరకును, తట్టుడి మీకు తీయబడును. అడుగు ప్రతివాడును పొందును, వెదకువానికి దొరకును, తట్టువానికి తీయబడును.\n\nకావున మనుష్యులు మీకు ఏమి చేయవలెనని మీరు కోరుదురో ఆలాగే మీరును వారికి చేయుడి. ఇదే ధర్మశాస్త్రమును ప్రవక్తల ఉపదేశమునై యున్నది.'
        },
        {
          pageNumber: 4,
          heading: 'The House on the Rock — Matthew 7:24–27',
          body: 'Therefore whosoever heareth these sayings of mine, and doeth them, I will liken him unto a wise man, which built his house upon a rock:\nAnd the rain descended, and the floods came, and the winds blew, and beat upon that house; and it fell not: for it was founded upon a rock.',
          teluguBody: 'కాబట్టి ఈ నా మాటలు విని వాటిచొప్పున చేయు ప్రతివాడును బండమీద తన యిల్లు కట్టుకొనిన బుద్ధిమంతుని పోలియుండును. వాన కురిసెను, వరదలు వచ్చెను, గాలి విసిరి ఆ యింటిమీద కొట్టెను గాని అది బండమీద పునాది వేయబడినందున పడలేదు.'
        }
      ]
    },
    {
      id: 'novel-pilgrims-progress',
      title: 'The Pilgrim\'s Progress — Opening Journey',
      teluguTitle: 'యాత్రికుని ప్రయాణం — ప్రారంభ అధ్యాయం',
      author: 'John Bunyan',
      year: '1678',
      category: 'novels',
      categoryLabel: 'Novels',
      subtitle: 'Selected public-domain opening passages from the classic Christian allegory.',
      coverTone: '#2D3A4F',
      sourceNote: 'Public domain text (John Bunyan, 1678).',
      lockedForGuests: false,
      pageCount: 3,
      keywords: ['pilgrim', 'bunyan', 'novel', 'allegory', 'journey', 'story'],
      pages: [
        {
          pageNumber: 1,
          heading: 'Chapter I — The Burden and the Book',
          body: 'As I walked through the wilderness of this world, I lighted on a certain place where was a Den, and I laid me down in that place to sleep: and, as I slept, I dreamed a dream.\n\nI dreamed, and behold I saw a man clothed with rags, standing in a certain place, with his face from his own house, a book in his hand, and a great burden upon his back.'
        },
        {
          pageNumber: 2,
          heading: 'Evangelist Points to the Shining Light',
          body: 'Then Evangelist asked him, "Do you see yonder wicket-gate?" The man said, "No." Then said the other, "Do you see yonder shining light?" He said, "I think I do." Then said Evangelist, "Keep that light in your eye, and go up directly thereto: so shalt thou see the gate."'
        },
        {
          pageNumber: 3,
          heading: 'The Hill of Difficulty and Mercy',
          body: 'Every pilgrim meets valleys of shadow and hills of testing. What Bunyan portrayed three centuries ago mirrors quiet courage today: keeping your eye on the light of God\'s Word until the burden lifts at the Cross.'
        }
      ]
    },
    {
      id: 'pandita-ramabai',
      title: 'Pandita Ramabai: Mukti Mission & the Marathi Bible',
      teluguTitle: 'పండిత రమాబాయి: ముక్తి మిషన్ & మరాఠీ బైబిల్',
      author: 'Historical Biography',
      year: '1858–1922',
      category: 'missionaries',
      categoryLabel: 'Missionaries',
      subtitle: 'Sanskrit scholar, champion for child widows, and translator of the entire Bible from Hebrew and Greek.',
      coverTone: '#52405A',
      sourceNote: 'Verified historical biography summarizing public records (unlocked on sign-in).',
      lockedForGuests: true,
      pageCount: 4,
      keywords: ['pandita ramabai', 'ramabai', 'mukti mission', 'kedgaon', 'marathi bible', 'women', 'india', 'hebrew', 'greek'],
      pages: [
        {
          pageNumber: 1,
          heading: '1. Sanskrit Prodigy (1858–1878)',
          body: 'Born April 23, 1858, Rama Dongre was taught Sanskrit by her scholarly father against rigid social norms. After losing her parents and sister during the Great Famine of 1876–78, her extraordinary mastery of texts won her the rare titles “Pandita” and “Sarasvati” in Calcutta.'
        },
        {
          pageNumber: 2,
          heading: '2. Widowed Early & Called to Serve',
          body: 'After breaking caste barriers to marry lawyer Bipin Behari Medhvi in 1880, she was widowed just two years later. Traveling to England in 1883, she embraced Christianity and dedicated her life to educating vulnerable women and child widows across India.'
        },
        {
          pageNumber: 3,
          heading: '3. Mukti Mission, Kedgaon',
          body: 'Following the severe famines of the late 1890s, Ramabai rescued over a thousand starving women and orphans, establishing the Mukti Mission in Kedgaon near Pune — a self-sustaining sanctuary of housing, schooling, vocational training, and care that endures to this day.'
        },
        {
          pageNumber: 4,
          heading: '4. Translating from Hebrew & Greek (1924)',
          body: 'So ordinary women and children could read Scripture in clear everyday Marathi, Ramabai studied Biblical Hebrew and Greek herself. She finished correcting the final proofs shortly before passing away on April 5, 1922; the complete Kedgaon Marathi Bible was published in 1924.'
        }
      ]
    },
    {
      id: 'praying-hyde',
      title: 'John Hyde: Praying Hyde of Punjab',
      teluguTitle: 'జాన్ హైడ్: పంజాబ్ ప్రార్థనా వీరుడు',
      author: 'Historical Biography',
      year: '1865–1912',
      category: 'testimonials',
      categoryLabel: 'Testimonials',
      subtitle: 'How a missionary struggling with deafness and language became a catalyst for revival through intercession.',
      coverTone: '#2E4A4B',
      sourceNote: 'Verified historical biography summarizing public missionary records (unlocked on sign-in).',
      lockedForGuests: true,
      pageCount: 3,
      keywords: ['john hyde', 'praying hyde', 'sialkot', 'punjab', 'prayer', 'revival', 'india', 'testimony'],
      pages: [
        {
          pageNumber: 1,
          heading: '1. Stepping Into the Gap (1892)',
          body: 'John Nelson Hyde (born November 9, 1865, in Illinois) sailed to India in 1892 after his older brother Edmund died preparing for missions. On the voyage, convicted by a friend\'s letter, he humbled himself in fervent prayer — marking the turning point of his life.'
        },
        {
          pageNumber: 2,
          heading: '2. Turning Weakness Into Intercession',
          body: 'Arriving in the Punjab, Hyde struggled with partial deafness, difficult languages, and stiff resistance. Instead of retreating, he poured nights into silent intercessory prayer for the people around him.'
        },
        {
          pageNumber: 3,
          heading: '3. The Sialkot Convention (1904)',
          body: 'In 1904 at Sialkot, Hyde helped launch the Punjab Prayer Union, uniting believers to pray daily for spiritual awakening across India. Exhausted by fasting and tireless intercession, he passed away on February 17, 1912, at age 46 — remembered globally as “Praying Hyde.”'
        }
      ]
    },
    {
      id: 'missionary-pioneers',
      title: 'Pioneers of Faith: Carey, Carmichael, Clough & Müller',
      teluguTitle: 'విశ్వాస మార్గదర్శకులు: కేరీ, కార్మైకేల్, క్లఫ్ & ముల్లర్',
      author: 'Biographical Reader',
      year: '1793–1951',
      category: 'missionaries',
      categoryLabel: 'Missionaries',
      subtitle: 'Four enduring testimonies of translation, rescue, Telugu ministry in Ongole, and faith-filled prayer.',
      coverTone: '#6B4226',
      sourceNote: 'Curated historical biographies starter shelf (unlocked with sign-in).',
      lockedForGuests: true,
      pageCount: 4,
      keywords: ['william carey', 'amy carmichael', 'john clough', 'ongole', 'telugu', 'george muller', 'missionary'],
      pages: [
        {
          pageNumber: 1,
          heading: 'William Carey (1761–1834) — Serampore, India',
          body: 'A shoemaker who learned Greek, Hebrew, Latin, and Dutch at his workbench, William Carey sailed to India in 1793 and helped translate and print scripture into dozens of Indian languages — driven by one quiet motto:\n\n"Expect great things from God; attempt great things for God."'
        },
        {
          pageNumber: 2,
          heading: 'Amy Carmichael (1867–1951) — Dohnavur, Tamil Nadu',
          body: 'Amy Carmichael spent fifty-five years in southern India rescuing vulnerable children and founding the Dohnavur Fellowship, writing letters and poetry of enduring comfort even through twenty final years of illness.'
        },
        {
          pageNumber: 3,
          heading: 'John Clough (1836–1910) — Ongole, Andhra Pradesh',
          body: 'Working directly among Telugu communities in Ongole during famine years, John Clough organized relief labor while preaching dignity, hope, and scripture in Telugu.'
        },
        {
          pageNumber: 4,
          heading: 'George Müller (1805–1898) — Bristol Orphanages',
          body: 'Without asking any person for money, George Müller cared for over ten thousand orphans solely through prayer, carefully recording every answered need in his journals.'
        }
      ]
    },
    {
      id: 'history-church-origins',
      title: 'Early Witnesses: Antiquities & Canon',
      teluguTitle: 'ఆదిమ సాక్ష్యములు: చరిత్ర & గ్రంథ క్రమం',
      author: 'Curated Historical Reader',
      year: '1st–5th Century',
      category: 'history',
      categoryLabel: 'History',
      subtitle: 'How the ancient Hebrew scrolls, Greek codices, and Telugu Bible reached readers today.',
      coverTone: '#5A3A2E',
      sourceNote: 'Starter historical summary (unlocked on sign-in).',
      lockedForGuests: true,
      pageCount: 3,
      keywords: ['history', 'leningrad codex', 'septuagint', 'alexandrinus', 'telugu bible', 'manuscripts'],
      pages: [
        {
          pageNumber: 1,
          heading: 'From Reed Scrolls to Parchment Codices',
          body: 'The Masoretic tradition preserved exact Hebrew consonants and added vowel points (nikkud) so pronunciation endured. The Leningrad Codex (AD 1008) powers this app\'s Hebrew Old Testament.'
        },
        {
          pageNumber: 2,
          heading: 'Alexandria and the Greek Septuagint',
          body: 'Translated in Alexandria from the 3rd century BC, the Greek Septuagint (LXX) bridged Hebrew Scripture to the Mediterranean world — preserved in Codex Alexandrinus (5th century AD).'
        },
        {
          pageNumber: 3,
          heading: 'Scripture Reaches Telugu Homes',
          body: 'Dedicated scholars worked across generations to bring the Bible into natural, clear Telugu so families in Andhra and Telangana could read Scripture in their heart language.'
        }
      ]
    },
    {
      id: 'story-psalms-of-trust',
      title: 'Evening Psalms of Quiet Trust',
      teluguTitle: 'సాయంకాల విశ్వాస కీర్తనలు',
      author: 'Book of Psalms',
      year: 'Ancient Israel',
      category: 'holy',
      categoryLabel: 'Holy Books',
      subtitle: 'Comforting psalms paired with Telugu translation for restful reflection.',
      coverTone: '#39463E',
      sourceNote: 'Public domain scripture (Psalms 23, 46, 121).',
      lockedForGuests: true,
      pageCount: 3,
      keywords: ['psalms', 'trust', 'evening', 'comfort', 'shepherd', 'telugu'],
      pages: [
        {
          pageNumber: 1,
          heading: 'Psalm 23 — The Shepherd',
          body: 'The LORD is my shepherd; I shall not want.\nHe maketh me to lie down in green pastures: he leadeth me beside the still waters.\nHe restoreth my soul: he leadeth me in the paths of righteousness for his name\'s sake.',
          teluguBody: 'యెహోవా నా కాపరి, నాకు లేమి కలుగదు.\nపచ్చికగల చోట్ల ఆయన నన్ను పరుండజేయుచున్నాడు; శాంతికరమైన జలములయొద్ద నన్ను నడిపించుచున్నాడు.\nనా ప్రాణమునకు ఆయన సేదదీర్చుచున్నాడు; తన నామమునుబట్టి నీతిమార్గములలో నన్ను నడిపించుచున్నాడు.'
        },
        {
          pageNumber: 2,
          heading: 'Psalm 46 — Be Still',
          body: 'God is our refuge and strength, a very present help in trouble.\n\nBe still, and know that I am God.',
          teluguBody: 'దేవుడు మనకు ఆశ్రయమును దుర్గమునై యున్నాడు; ఆపత్కాలములో ఆయన నమ్ముకొనదగిన సహాయకుడు.\n\nఊరకుండుడి, నేనే దేవుడనని తెలిసికొనుడి.'
        },
        {
          pageNumber: 3,
          heading: 'Psalm 121 — My Help Comes from the Lord',
          body: 'I will lift up mine eyes unto the hills, from whence cometh my help.\nMy help cometh from the LORD, which made heaven and earth.',
          teluguBody: 'కొండలతట్టు నా కన్ను లెత్తుచున్నాను; నాకు సహాయము ఎక్కడనుండి వచ్చును?\nభూమ్యాకాశములను సృజించిన యెహోవావలననే నాకు సహాయము కలుగును.'
        }
      ]
    }
  ];
}

/**
 * GET /api/library/missionaries
 * Real public-domain world missionary author profiles with verified portraits and online books.
 */
router.get('/missionaries', (_req: Request, res: Response) => {
  const data = getMissionaryProfiles();
  res.json({ success: true, data, meta: { total: data.length } });
});

/**
 * GET /api/library/books?q=...&category=...
 */
router.get('/books', (req: Request, res: Response) => {
  const user = getAuthenticatedUser(req);
  const q = String(req.query.q || '').trim().toLowerCase();
  const cat = String(req.query.category || '').trim().toLowerCase();

  let catalog = buildLibraryCatalog();
  if (cat && cat !== 'all') {
    catalog = catalog.filter(b => b.category === cat);
  }
  if (q) {
    catalog = catalog.filter(
      b =>
        b.title.toLowerCase().includes(q) ||
        (b.teluguTitle || '').toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.subtitle.toLowerCase().includes(q) ||
        b.categoryLabel.toLowerCase().includes(q) ||
        b.keywords.some(k => k.includes(q)) ||
        b.pages.some(p => (p.heading || '').toLowerCase().includes(q) || (p.body || '').toLowerCase().includes(q))
    );
  }

  const list = catalog.map(({ pages: _pages, keywords: _kw, ...meta }) => ({
    ...meta,
    isLocked: meta.lockedForGuests && !user
  }));

  res.json({
    success: true,
    data: list,
    meta: { total: list.length, authenticated: !!user, query: q }
  });
});

/**
 * GET /api/library/books/:id
 */
router.get('/books/:id', (req: Request, res: Response) => {
  const user = getAuthenticatedUser(req);
  const catalog = buildLibraryCatalog();
  const book = catalog.find(b => b.id === req.params.id);

  if (!book) {
    res.status(404).json({ success: false, error: 'Book not found.' });
    return;
  }

  if (book.lockedForGuests && !user) {
    res.status(403).json({
      success: false,
      error: 'Sign in on your Profile tab to unlock this book.',
      code: 'BOOK_LOCKED'
    });
    return;
  }

  const { keywords: _kw, ...cleanBook } = book;
  res.json({
    success: true,
    data: {
      ...cleanBook,
      isLocked: false
    }
  });
});

// ---------------- Real Public-Domain Book Discovery & Full-Text Pagination (Internet Archive) ----------------
const ARCHIVE_CACHE_DIR = path.join(__dirname, '../../data/app_store/book_cache');

function ensureArchiveCacheDir(): void {
  if (!fs.existsSync(ARCHIVE_CACHE_DIR)) {
    fs.mkdirSync(ARCHIVE_CACHE_DIR, { recursive: true });
  }
}

function cleanArchiveText(raw: string): string {
  const normalized = raw
    .replace(/\r\n/g, '\n')
    .replace(/\u00a0/g, ' ')
    // Rejoin hyphenated line breaks typical of scanned books
    .replace(/([A-Za-z])-\s*\n\s*([a-z])/g, '$1$2');

  const rawLines = normalized.split('\n');
  const filteredLines: string[] = [];

  for (const line of rawLines) {
    const t = line.trim();
    if (!t) {
      filteredLines.push('');
      continue;
    }
    // Strip common digitization watermarks & scan garbage
    if (
      /digitized by google|internet archive|university of california|original from|generated on \d|http:\/\/www\.archive\.org|this is a digital copy|public domain in the usa/i.test(t)
    ) {
      continue;
    }
    // Drop isolated OCR page numbers or decorative dot leaders
    if (/^\d{1,4}$/.test(t) || /^[ivxlcdmIVXLCDM]{1,5}$/.test(t) || /^[•·._\-=*\s]{4,}$/.test(t)) {
      continue;
    }
    // Normalize excessive spaces and common OCR punctuation gaps without collapsing straight-quote word spaces
    filteredLines.push(
      t
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/\s+([,.;:!?])/g, '$1')
        .replace(/“\s+/g, '“')
        .replace(/\s+”/g, '”')
    );
  }

  // Group lines into crisp book paragraphs (unwrapping hard mid-sentence OCR wraps)
  const paragraphs: string[] = [];
  let buf = '';
  const flush = () => {
    const s = buf.trim();
    if (s) paragraphs.push(s);
    buf = '';
  };

  for (const line of filteredLines) {
    if (!line) {
      flush();
      continue;
    }
    // Standalone chapter headings stay isolated
    if (/^(CHAPTER|BOOK|PART|SECTION|PROLOGUE|EPILOGUE|PREFACE|INTRODUCTION)\b/i.test(line) && line.length < 90) {
      flush();
      paragraphs.push(line);
      continue;
    }
    if (!buf) {
      buf = line;
    } else if (/[.!?:;"'”’\)]$/.test(buf) && /^[A-Z“"‘]/.test(line) && buf.length > 220) {
      flush();
      buf = line;
    } else {
      buf = `${buf} ${line}`;
    }
  }
  flush();

  // Drop sparse front-matter dot-leader TOC lines when inside first 25 items
  const cleaned = paragraphs.filter((p, idx) => {
    if (idx < 35 && /\.{3,}|_{3,}/.test(p)) return false;
    if (p.length <= 2) return false;
    return true;
  });

  return cleaned.join('\n\n');
}

function splitTextIntoPages(raw: string, charsPerPage = 1050): { pages: BookPage[]; chapters: BookChapterRef[] } {
  const cleaned = cleanArchiveText(raw);
  const paragraphs = cleaned.split(/\n\n+/);
  const pages: BookPage[] = [];
  const chapters: BookChapterRef[] = [];
  let buf = '';
  let currentHeading: string | undefined;
  let pageNum = 1;

  const isChapterLine = (s: string) =>
    s.length < 85 &&
    (/^(CHAPTER|BOOK|PART|SECTION)\s+([IVXLCDM]+|\d+)\b\.?$/i.test(s) ||
      /^(PROLOGUE|EPILOGUE|PREFACE|INTRODUCTION)\.?$/i.test(s));

  const commitPage = () => {
    if (!buf.trim() && !currentHeading) return;
    pages.push({
      pageNumber: pageNum++,
      heading: currentHeading,
      body: buf.trim()
    });
    buf = '';
    currentHeading = undefined;
  };

  for (const para of paragraphs) {
    const p = para.trim();
    if (!p) continue;

    if (isChapterLine(p)) {
      if (buf.trim()) commitPage();
      currentHeading = p;
      chapters.push({ title: p.slice(0, 60), pageNumber: pageNum });
      continue;
    }

    // If paragraph alone exceeds a page, split cleanly at sentence boundaries
    if (!buf && p.length > charsPerPage * 1.25) {
      const sentences = p.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) || [p];
      let chunk = '';
      for (const s of sentences) {
        if (chunk && chunk.length + s.length > charsPerPage) {
          buf = chunk.trim();
          commitPage();
          chunk = s;
        } else {
          chunk += s;
        }
        if (pages.length >= 650) break;
      }
      buf = chunk.trim();
      continue;
    }

    if (buf && buf.length + p.length > charsPerPage) {
      commitPage();
      buf = p;
    } else {
      buf = buf ? `${buf}\n\n${p}` : p;
    }
    if (pages.length >= 650) break;
  }
  commitPage();

  if (pages.length === 0) {
    return {
      pages: [{ pageNumber: 1, body: 'No readable plain text found in this volume.' }],
      chapters: []
    };
  }
  // Prefer real narrative chapters (drop sparse TOC entries preceding CHAPTER I when present)
  const firstCh1 = chapters.find(c => /^CHAPTER\s+(I|1)\b/i.test(c.title));
  const cleanChapters = firstCh1
    ? chapters.filter(c => c.pageNumber >= firstCh1.pageNumber)
    : chapters;

  return { pages, chapters: cleanChapters.slice(0, 60) };
}

/**
 * GET /api/library/discover?q=Hudson+Taylor
 * Uses SEARXNG_URL when configured (extracting real Archive.org PDF books),
 * and merges/falls back to Internet Archive's public-domain PDF catalog.
 */
router.get('/discover', async (req: Request, res: Response) => {
  const q = String(req.query.q || 'Hudson Taylor missionary').trim().slice(0, 100);
  const found: Array<{
    identifier: string;
    title: string;
    author: string;
    year: string;
    coverImage: string;
    sourceUrl: string;
    pdfStreamUrl: string;
    source: 'searxng' | 'archive.org';
  }> = [];
  const seen = new Set<string>();

  // 1. Query SearXNG first if SEARXNG_URL is configured in backend/.env
  const searxBase = process.env.SEARXNG_URL?.trim().replace(/\/+$/, '');
  if (searxBase) {
    try {
      const sUrl = `${searxBase}/search?q=${encodeURIComponent(`${q} site:archive.org/details`)}&format=json`;
      const sResp = await fetch(sUrl, {
        headers: { 'User-Agent': 'BibleMindApp/2.9' },
        signal: AbortSignal.timeout(6000)
      });
      if (sResp.ok) {
        const sJson = (await sResp.json()) as {
          results?: Array<{ url?: string; title?: string; content?: string }>;
        };
        for (const r of sJson.results || []) {
          const match = String(r.url || '').match(/archive\.org\/details\/([A-Za-z0-9._-]{3,120})/i);
          if (!match) continue;
          const id = match[1];
          if (seen.has(id)) continue;
          seen.add(id);
          found.push({
            identifier: id,
            title: String(r.title || id).replace(/\s*[:|-]\s*Free Download.*$/i, '').slice(0, 110),
            author: 'Archive.org (via SearXNG)',
            year: 'Public Domain PDF',
            coverImage: `https://archive.org/services/img/${encodeURIComponent(id)}`,
            sourceUrl: `https://archive.org/details/${encodeURIComponent(id)}`,
            pdfStreamUrl: `/api/library/pdf/${encodeURIComponent(id)}`,
            source: 'searxng'
          });
          if (found.length >= 12) break;
        }
      }
    } catch {
      // Fall through cleanly to Archive.org API
    }
  }

  // 2. Always query Internet Archive format:PDF catalog to guarantee real downloadable PDFs
  if (found.length < 12) {
    const queryExpr = `("${q.replace(/"/g, '')}") AND mediatype:texts AND format:PDF AND (subject:Christian OR subject:missionary OR subject:missionaries OR subject:missions OR subject:biography OR subject:prayer OR subject:China OR subject:Africa OR subject:India OR subject:Burma OR title:Pilgrim)`;
    const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(queryExpr)}&fl[]=identifier,title,creator,year,downloads&sort[]=downloads+desc&rows=14&output=json`;

    try {
      const resp = await fetch(url, {
        headers: { 'User-Agent': 'BibleMindApp/2.9' },
        signal: AbortSignal.timeout(9000)
      });
      if (resp.ok) {
        const json = (await resp.json()) as {
          response?: {
            docs?: Array<{
              identifier?: string;
              title?: string;
              creator?: string | string[];
              year?: string | number;
            }>;
          };
        };

        for (const d of json.response?.docs || []) {
          if (!d.identifier || !d.title) continue;
          const id = String(d.identifier);
          if (seen.has(id)) continue;
          seen.add(id);
          found.push({
            identifier: id,
            title: String(d.title).slice(0, 110),
            author: Array.isArray(d.creator) ? d.creator[0] : String(d.creator || 'Historical Author'),
            year: d.year ? String(d.year) : 'Public Domain',
            coverImage: `https://archive.org/services/img/${encodeURIComponent(id)}`,
            sourceUrl: `https://archive.org/details/${encodeURIComponent(id)}`,
            pdfStreamUrl: `/api/library/pdf/${encodeURIComponent(id)}`,
            source: 'archive.org'
          });
          if (found.length >= 12) break;
        }
      }
    } catch (err: any) {
      if (found.length === 0) {
        res.status(502).json({ success: false, error: err.message || 'Could not reach Internet Archive.' });
        return;
      }
    }
  }

  res.json({
    success: true,
    data: found,
    meta: { query: q, total: found.length, searxngActive: Boolean(searxBase) }
  });
});

// ---------------- Byte-Range Real PDF Streaming Proxy (Archive.org only — SSRF-safe) ----------------
interface CachedPdfMeta {
  fileName: string;
  size: number;
  title: string;
  author: string;
  year: string;
}

// Pre-seeded exact Archive.org PDF filenames/sizes so featured missionary books resolve in <2 ms
// with zero cold metadata round-trip. Compact _bw.pdf editions are preferred for fast loading.
const KNOWN_ARCHIVE_PDFS: Record<string, CachedPdfMeta> = {
  hudsontaylorchin00tayl: {
    fileName: 'hudsontaylorchin00tayl.pdf',
    size: 51914152,
    title: 'Hudson Taylor and the China Inland Mission : the growth of a work of God',
    author: 'Taylor, Howard, 1862-1946',
    year: '1918'
  },
  lifeofadoniramj00juds: {
    fileName: 'lifeofadoniramj00juds.pdf',
    size: 47015639,
    title: 'The life of Adoniram Judson',
    author: 'Judson, Edward, 1844-1914',
    year: '1883'
  },
  christianmission00pursiala: {
    fileName: 'christianmission00pursiala_bw.pdf',
    size: 8834568,
    title: 'Christian missions in Burma',
    author: 'Purser, W. C. B. (William Charles Bertrand)',
    year: '1911'
  },
  missionarytravel00livi: {
    fileName: 'missionarytravel00livi.pdf',
    size: 61726972,
    title: 'Missionary travels and researches in South Africa',
    author: 'Livingstone, David, 1813-1873',
    year: '1858'
  },
  georgemllerofb00pier: {
    fileName: 'georgemllerofb00pier_bw.pdf',
    size: 17905849,
    title: 'George Müller of Bristol and his witness to a prayer-hearing God',
    author: 'Pierson, Arthur T. (Arthur Tappan), 1837-1911',
    year: '1899'
  },
  lifeofgeorgeml00hard: {
    fileName: 'lifeofgeorgeml00hard.pdf',
    size: 21724966,
    title: 'The life of George Müller : a record of faith triumphant',
    author: 'Harding, William Henry',
    year: '1914'
  },
  socialchristian00clogoog: {
    fileName: 'socialchristian00clogoog.pdf',
    size: 8874909,
    title: 'Social Christianity in the Orient; the story of a man, a mission and a movement',
    author: 'Clough, J. E. (John Everett), 1836-1910',
    year: '1914'
  },
  withwithoutchris00sing: {
    fileName: 'withwithoutchris00sing_bw.pdf',
    size: 4685622,
    title: 'With and without Christ',
    author: 'Singh, Sundar, 1889-1929',
    year: '1929'
  },
  panditaramabaist00dyer: {
    fileName: 'panditaramabaist00dyer_bw.pdf',
    size: 10086405,
    title: 'Pandita Ramabai : the story of her life',
    author: 'Dyer, Helen S',
    year: '1900'
  },
  highcastehinduwo00ramaiala: {
    fileName: 'highcastehinduwo00ramaiala_bw.pdf',
    size: 4212621,
    title: 'The high-caste Hindu woman',
    author: 'Ramabai Sarasvati, Pandita, 1858-1922',
    year: '1887'
  },
  thingsastheyarem00wilsuoft: {
    fileName: 'thingsastheyarem00wilsuoft.pdf',
    size: 23103379,
    title: 'Things as they are; mission work in southern India',
    author: 'Carmichael, Amy, 1867-1951',
    year: '1905'
  },
  fromsunriseland00carmgoog: {
    fileName: 'fromsunriseland00carmgoog.pdf',
    size: 13818607,
    title: 'From Sunrise Land: Letters from Japan',
    author: 'Amy Carmichael',
    year: '1895'
  },
  lifeofwilliamcar00smit: {
    fileName: 'lifeofwilliamcar00smit_bw.pdf',
    size: 27455737,
    title: 'The life of William Carey, D.D.',
    author: 'Smith, George, 1833-1919',
    year: '1885'
  },
  pilgrimsprogress00buny: {
    fileName: 'pilgrimsprogress00buny_bw.pdf',
    size: 16107786,
    title: "The pilgrim's progress: from this world to that which is to come",
    author: 'Bunyan, John, 1628-1688',
    year: '1921'
  },
  'PrayingHyde-JohnHydesPrayerLife-ByFrancisMcgaw': {
    fileName: 'PrayingHyde.pdf',
    size: 5986442,
    title: "Praying Hyde - John Hyde's Prayer Life",
    author: 'Francis McGaw',
    year: 'Public Domain'
  }
};

const PDF_META_CACHE_PATH = path.join(__dirname, '../../data/app_store/pdf_meta_cache.json');
const PDF_META_CACHE = new Map<string, CachedPdfMeta>(Object.entries(KNOWN_ARCHIVE_PDFS));

function loadPersistedPdfMeta(): void {
  try {
    if (!fs.existsSync(PDF_META_CACHE_PATH)) return;
    const raw = JSON.parse(fs.readFileSync(PDF_META_CACHE_PATH, 'utf-8')) as Record<string, CachedPdfMeta>;
    for (const [k, v] of Object.entries(raw || {})) {
      if (v?.fileName && !PDF_META_CACHE.has(k)) {
        PDF_META_CACHE.set(k, v);
      }
    }
  } catch {}
}

function persistPdfMeta(): void {
  try {
    const dir = path.dirname(PDF_META_CACHE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const obj: Record<string, CachedPdfMeta> = {};
    for (const [k, v] of PDF_META_CACHE.entries()) {
      obj[k] = v;
    }
    const tmp = `${PDF_META_CACHE_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(obj), 'utf-8');
    fs.renameSync(tmp, PDF_META_CACHE_PATH);
  } catch {}
}

loadPersistedPdfMeta();

async function resolveArchivePdfInfo(id: string): Promise<CachedPdfMeta | null> {
  const cached = PDF_META_CACHE.get(id);
  if (cached) return cached;

  const metaResp = await fetch(`https://archive.org/metadata/${encodeURIComponent(id)}`, {
    headers: { 'User-Agent': 'BibleMindApp/2.9' },
    signal: AbortSignal.timeout(10000)
  });
  if (!metaResp.ok) return null;

  const meta = (await metaResp.json()) as {
    metadata?: { title?: string; creator?: string | string[]; year?: string | number };
    files?: Array<{ name?: string; size?: string }>;
  };

  const allPdfs = (meta.files || []).filter(f => f.name && /\.pdf$/i.test(f.name) && !/_text\.pdf$/i.test(f.name));
  // Prefer compact editions (including _bw.pdf) for much faster streaming on mobile & desktop
  allPdfs.sort((a, b) => Number(a.size || 0) - Number(b.size || 0));
  const picked = allPdfs.find(f => Number(f.size || 0) > 100000) || allPdfs[0];
  if (!picked?.name) return null;

  const creator = meta.metadata?.creator;
  const info: CachedPdfMeta = {
    fileName: picked.name,
    size: Number(picked.size || 0),
    title: String(meta.metadata?.title || id).slice(0, 140),
    author: Array.isArray(creator) ? creator[0] : String(creator || 'Historical Author'),
    year: meta.metadata?.year ? String(meta.metadata.year) : 'Public Domain'
  };
  PDF_META_CACHE.set(id, info);
  persistPdfMeta();
  return info;
}

/**
 * GET /api/library/pdf-info/:identifier
 */
router.get('/pdf-info/:identifier', async (req: Request, res: Response) => {
  const id = String(req.params.identifier || '').trim();
  if (!/^[A-Za-z0-9._-]{3,120}$/.test(id)) {
    res.status(400).json({ success: false, error: 'Invalid Archive.org identifier.' });
    return;
  }
  try {
    const info = await resolveArchivePdfInfo(id);
    if (!info) {
      res.status(404).json({ success: false, error: 'No PDF edition available for this item.' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
    res.json({
      success: true,
      data: {
        identifier: id,
        ...info,
        coverImage: `https://archive.org/services/img/${encodeURIComponent(id)}`,
        pdfUrl: `/api/library/pdf/${encodeURIComponent(id)}`
      }
    });
  } catch (err: any) {
    res.status(502).json({ success: false, error: err.message || 'Could not resolve PDF metadata.' });
  }
});

const PDF_CACHE_DIR = path.join(__dirname, '../../data/app_store/pdf_cache');
const PDF_INFLIGHT = new Map<string, Promise<string | null>>();

function ensurePdfCacheDir(): void {
  if (!fs.existsSync(PDF_CACHE_DIR)) {
    fs.mkdirSync(PDF_CACHE_DIR, { recursive: true });
  }
}

async function fetchPdfToCache(id: string, upstreamUrl: string): Promise<string | null> {
  ensurePdfCacheDir();
  const target = path.join(PDF_CACHE_DIR, `${id}.pdf`);
  if (fs.existsSync(target) && fs.statSync(target).size > 50000) {
    return target;
  }
  const existing = PDF_INFLIGHT.get(id);
  if (existing) return existing;

  const job = (async () => {
    const tmp = `${target}.${Date.now()}.tmp`;
    try {
      const resp = await fetch(upstreamUrl, {
        headers: { 'User-Agent': 'BibleMindApp/2.9' },
        redirect: 'follow',
        signal: AbortSignal.timeout(90000)
      });
      if (!resp.ok || !resp.body) return null;
      const { Readable } = await import('stream');
      const { pipeline } = await import('stream/promises');
      await pipeline(Readable.fromWeb(resp.body as any), fs.createWriteStream(tmp));
      if (fs.existsSync(tmp) && fs.statSync(tmp).size > 50000) {
        fs.renameSync(tmp, target);
        return target;
      }
      return null;
    } catch {
      try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch {}
      return null;
    } finally {
      PDF_INFLIGHT.delete(id);
    }
  })();
  PDF_INFLIGHT.set(id, job);
  return job;
}

/**
 * Non-blocking startup warm-up for the smallest featured missionary books
 * so they serve instantaneously from local disk via HTTP 206 Range.
 */
export function warmFeaturedBooksCache(): void {
  const priorityIds = [
    'highcastehinduwo00ramaiala', // 4.2 MB
    'withwithoutchris00sing',     // 4.7 MB
    'PrayingHyde-JohnHydesPrayerLife-ByFrancisMcgaw' // 6.0 MB
  ];
  setTimeout(() => {
    void (async () => {
      for (const id of priorityIds) {
        const info = KNOWN_ARCHIVE_PDFS[id];
        if (!info) continue;
        const upstreamUrl = `https://archive.org/download/${encodeURIComponent(id)}/${info.fileName.split('/').map(encodeURIComponent).join('/')}`;
        await fetchPdfToCache(id, upstreamUrl);
      }
    })();
  }, 4000);
}

/**
 * GET /api/library/pdf/:identifier
 * Instant local-disk HTTP 206 Range serving when cached; otherwise streams the
 * requested Range directly from Archive.org immediately (never blocking page 1!)
 * while warming local disk cache in the background for compact editions (<= 35 MB).
 */
router.get('/pdf/:identifier', async (req: Request, res: Response) => {
  const id = String(req.params.identifier || '').trim();
  if (!/^[A-Za-z0-9._-]{3,120}$/.test(id)) {
    res.status(400).json({ success: false, error: 'Invalid Archive.org identifier.' });
    return;
  }

  try {
    const info = await resolveArchivePdfInfo(id);
    if (!info) {
      res.status(404).json({ success: false, error: 'PDF edition not found on Archive.org.' });
      return;
    }

    const upstreamUrl = `https://archive.org/download/${encodeURIComponent(id)}/${info.fileName.split('/').map(encodeURIComponent).join('/')}`;
    ensurePdfCacheDir();
    const cachedPath = path.join(PDF_CACHE_DIR, `${id}.pdf`);

    // 1. Instant path: file already cached on disk — serve HTTP 206 Range natively
    if (fs.existsSync(cachedPath) && fs.statSync(cachedPath).size > 50000) {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
      res.sendFile(cachedPath);
      return;
    }

    // 2. Non-blocking background warm-up for compact books (<= 35 MB) so pages 2..N hit local disk
    if (info.size > 0 && info.size <= 35 * 1024 * 1024 && !PDF_INFLIGHT.has(id)) {
      void fetchPdfToCache(id, upstreamUrl);
    }

    const headers: Record<string, string> = { 'User-Agent': 'BibleMindApp/2.9' };
    if (req.headers.range) {
      headers.Range = String(req.headers.range);
    }

    // Stream immediately from Archive.org with 1 fast retry on transient 5xx
    const fetchWithRetry = async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        const controller = new AbortController();
        const connectTimer = setTimeout(() => controller.abort(), 15000);
        try {
          const r = await fetch(upstreamUrl, { headers, redirect: 'follow', signal: controller.signal });
          clearTimeout(connectTimer);
          if (r.ok || r.status === 206 || attempt === 1) return { r, controller };
        } catch (e) {
          clearTimeout(connectTimer);
          if (attempt === 1) throw e;
        }
        await new Promise(r => setTimeout(r, 250));
      }
      throw new Error('Upstream PDF unavailable');
    };

    const { r: upstream, controller } = await fetchWithRetry();

    if (!upstream.ok && upstream.status !== 206) {
      res.status(502).json({ success: false, error: `Upstream PDF fetch failed (${upstream.status}).` });
      return;
    }

    res.status(upstream.status);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=604800');
    const cr = upstream.headers.get('content-range');
    if (cr) res.setHeader('Content-Range', cr);
    const cl = upstream.headers.get('content-length');
    if (cl) res.setHeader('Content-Length', cl);

    if (!upstream.body) {
      res.end();
      return;
    }

    const { Readable } = await import('stream');
    const nodeStream = Readable.fromWeb(upstream.body as any);
    nodeStream.on('error', () => {
      if (!res.headersSent) res.status(502).end();
      else if (!res.writableEnded) res.end();
    });
    res.on('close', () => {
      try {
        nodeStream.destroy();
        controller.abort();
      } catch {}
    });
    nodeStream.pipe(res);
  } catch (err: any) {
    if (!res.headersSent) {
      res.status(502).json({ success: false, error: err.message || 'Could not stream PDF.' });
    } else {
      res.end();
    }
  }
});

/**
 * GET /api/library/import-archive/:identifier
 * Fetches and caches the full public-domain text stream from Internet Archive into paper pages.
 */
router.get('/import-archive/:identifier', async (req: Request, res: Response) => {
  const id = String(req.params.identifier || '').trim();
  if (!/^[A-Za-z0-9._-]{3,120}$/.test(id)) {
    res.status(400).json({ success: false, error: 'Invalid Archive.org identifier.' });
    return;
  }

  ensureArchiveCacheDir();
  const cachePath = path.join(ARCHIVE_CACHE_DIR, `${id}.json`);
  if (fs.existsSync(cachePath)) {
    try {
      const cached = JSON.parse(fs.readFileSync(cachePath, 'utf-8')) as LibraryBookFull;
      if (cached.cleanVersion === 3) {
        res.json({ success: true, data: cached, cached: true });
        return;
      }
    } catch {}
  }

  try {
    const metaResp = await fetch(`https://archive.org/metadata/${encodeURIComponent(id)}`, {
      headers: { 'User-Agent': 'BibleMindApp/2.9' },
      signal: AbortSignal.timeout(9000)
    });
    if (!metaResp.ok) {
      res.status(404).json({ success: false, error: 'Book metadata not found on Internet Archive.' });
      return;
    }
    const meta = (await metaResp.json()) as {
      metadata?: { title?: string; creator?: string | string[]; year?: string | number };
      files?: Array<{ name?: string; format?: string; size?: string }>;
    };

    // Pick best plain-text file (prefer DjVuTXT or clean .txt)
    const files = meta.files || [];
    const txtFile =
      files.find(f => f.name && /_djvu\.txt$/i.test(f.name)) ||
      files.find(f => f.name && /\.txt$/i.test(f.name) && !/_meta\.txt$/i.test(f.name));

    if (!txtFile?.name) {
      res.status(422).json({
        success: false,
        error: 'This Archive.org volume does not provide a plain-text edition. Try another edition from search results.'
      });
      return;
    }

    const txtUrl = `https://archive.org/download/${encodeURIComponent(id)}/${encodeURIComponent(txtFile.name)}`;
    const txtResp = await fetch(txtUrl, {
      headers: { 'User-Agent': 'BibleMindApp/2.9' },
      signal: AbortSignal.timeout(20000)
    });
    if (!txtResp.ok) {
      res.status(502).json({ success: false, error: 'Could not download book text from Archive.org.' });
      return;
    }

    const rawText = (await txtResp.text()).slice(0, 900000);
    const { pages, chapters } = splitTextIntoPages(rawText, 1020);
    const title = String(meta.metadata?.title || id).slice(0, 120);
    const creator = meta.metadata?.creator;
    const author = Array.isArray(creator) ? creator[0] : String(creator || 'Public Domain Author');
    const year = meta.metadata?.year ? String(meta.metadata.year) : 'Public Domain';

    const bookPayload: LibraryBookFull = {
      id: `archive_${id}`,
      title,
      author,
      year,
      category: 'missionaries',
      categoryLabel: 'Public Domain',
      subtitle: `Streamed directly from Internet Archive (${id}).`,
      coverTone: '#2B4C48',
      coverImage: `https://archive.org/services/img/${encodeURIComponent(id)}`,
      sourceNote: `Public domain text from archive.org/details/${id}`,
      lockedForGuests: false,
      pageCount: pages.length,
      archiveId: id,
      cleanVersion: 3,
      chapters,
      keywords: [],
      pages
    };

    fs.writeFileSync(cachePath, JSON.stringify(bookPayload), 'utf-8');
    res.json({ success: true, data: bookPayload, cached: false });
  } catch (err: any) {
    res.status(502).json({ success: false, error: err.message || 'Failed to load public-domain book.' });
  }
});

export default router;
