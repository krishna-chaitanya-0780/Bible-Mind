import { useEffect, useState } from 'react';
import { ArrowUpRight, BookOpen, Lock, NotebookPen, Image as ImageIcon, Compass } from 'lucide-react';
import { api, LibraryBookMeta, mediaUrl } from '../../lib/api';
import { useApp } from '../../contexts/AppContext';

const WEEK_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getWeekDates() {
  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate() - today.getDay());
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return {
      label: WEEK_DAYS[i],
      date: d.getDate(),
      isToday: d.toDateString() === today.toDateString()
    };
  });
}

export default function HomeView() {
  const { user, setTab, books, bookId, chapter, allNotes, language, jumpToVerse, notify } = useApp();
  const [libraryBooks, setLibraryBooks] = useState<LibraryBookMeta[]>([]);
  const currentBook = books.find(b => b.bookId === bookId) || books[0] || null;
  const week = getWeekDates();

  useEffect(() => {
    api
      .getLibraryBooks()
      .then(list => setLibraryBooks(list))
      .catch(() => {});
  }, [user?.id]);

  const featuredBooks = libraryBooks.slice(0, 4);
  const recentNotes = allNotes.slice(0, 3);
  const firstName = user ? user.name.split(' ')[0] : 'friend';

  const openBookFromHome = (book: LibraryBookMeta) => {
    if (book.isLocked) {
      notify('Sign in on Profile to unlock this book');
      setTab('profile');
      return;
    }
    try {
      sessionStorage.setItem('bm_open_book_id', book.id);
    } catch {}
    setTab('books');
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_370px] min-h-[calc(100vh-4rem)]">
      {/* Left Main Sanctuary Column (directly inspired by uploaded reference #1!) */}
      <section className="px-5 sm:px-9 lg:px-12 py-8 lg:py-11 space-y-11 min-w-0">
        {/* Hero Greeting + Open Bible Showcase */}
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_270px] gap-8 items-center">
          <div className="space-y-5">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-medium tracking-[-0.025em] leading-[1.06] text-ink">
              Happy reading,
              <br />
              <span className="italic font-normal text-muted">{firstName}</span>
            </h1>
            <p className="text-sm sm:text-[15px] text-muted leading-relaxed max-w-md">
              Continue in{' '}
              <span className="text-ink font-medium">
                {currentBook?.bookName || 'Genesis'} {chapter}
              </span>{' '}
              with original Hebrew and Greek meanings, write preaching summaries, or turn pages through real missionary biographies.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={() => setTab('bible')}
                className="btn-press h-11 px-6 rounded-full bg-primary text-primary-fg text-sm font-medium inline-flex items-center gap-2 shadow-soft"
              >
                Start reading
                <ArrowUpRight size={15} />
              </button>
              <button
                onClick={() => setTab('books')}
                className="btn-press h-11 px-5 rounded-full bg-pure border border-rule/70 text-sm font-medium text-ink hover:bg-subtle"
              >
                Browse books
              </button>
            </div>
          </div>

          {/* Open Bible Visual Spread */}
          <button
            onClick={() => setTab('bible')}
            className="btn-press group relative mx-auto md:mx-0 w-full max-w-[280px] aspect-[4/3] rounded-2xl overflow-hidden shadow-book bg-pure text-left"
          >
            <img
              src={mediaUrl('/clean_art/background-bible.jpg')}
              alt="Open study Bible"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
            <div className="absolute bottom-3.5 left-4 right-4 text-white">
              <p className="text-[11px] text-white/80">
                <span className="font-medium text-white">{chapter}</span> / {currentBook?.chapterCount || 50} chapters
              </p>
              <p className="font-display text-lg leading-tight mt-0.5">
                {currentBook?.bookName || 'Genesis'}
              </p>
            </div>
          </button>
        </div>

        {/* Popular & Missionary Books Row */}
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl text-ink">Missionaries & Books</h2>
            <button
              onClick={() => setTab('books')}
              className="text-xs font-medium text-muted hover:text-ink inline-flex items-center gap-1"
            >
              View all <ArrowUpRight size={13} />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-5">
            {featuredBooks.map(book => (
              <button
                key={book.id}
                onClick={() => openBookFromHome(book)}
                className="btn-press group text-left flex flex-col"
              >
                <div
                  className="relative w-full aspect-[3/4] rounded-r-xl rounded-l-[4px] overflow-hidden shadow-book p-3.5 flex flex-col justify-between text-white transition-transform duration-200 group-hover:-translate-y-1"
                  style={{ backgroundColor: book.coverTone }}
                >
                  <div className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/30 to-transparent" />
                  {book.coverImage && (
                    <>
                      <img
                        src={mediaUrl(book.coverImage)}
                        alt={book.title}
                        className={`absolute inset-0 w-full h-full ${
                          book.id === 'adam-and-eve-illustrated' ? 'object-contain bg-[#2A2218]' : 'object-cover'
                        }`}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/15" />
                    </>
                  )}
                  <div className="relative z-10 flex items-center justify-between">
                    <span className="text-[10px] font-medium text-white/85">{book.categoryLabel}</span>
                    {book.isLocked && <Lock size={11} className="text-white/90" />}
                  </div>
                  <p className="relative z-10 font-display text-sm sm:text-[15px] leading-snug line-clamp-3">
                    {language === 'te' && book.teluguTitle ? book.teluguTitle : book.title}
                  </p>
                </div>
                <p className="mt-2.5 text-xs font-medium text-ink line-clamp-1">{book.title}</p>
                <p className="text-[11px] text-muted truncate">{book.year}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Quiet 3-Tile Workspace Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button
            onClick={() => setTab('notes')}
            className="btn-press text-left p-5 rounded-2xl bg-pure shadow-soft hover:bg-sheet transition-colors space-y-2"
          >
            <NotebookPen size={19} className="text-accent" />
            <h3 className="font-display text-lg text-ink">Summaries & Notes</h3>
            <p className="text-xs text-muted leading-relaxed">
              {allNotes.length > 0
                ? `${allNotes.length} saved item${allNotes.length > 1 ? 's' : ''} — export PDF, Word, or TXT.`
                : 'Write preaching summaries & fix TE/EN spelling.'}
            </p>
          </button>

          <button
            onClick={() => setTab('gallery')}
            className="btn-press text-left p-5 rounded-2xl bg-pure shadow-soft hover:bg-sheet transition-colors space-y-2"
          >
            <ImageIcon size={19} className="text-pine" />
            <h3 className="font-display text-lg text-ink">Verse Gallery</h3>
            <p className="text-xs text-muted leading-relaxed">
              Create frosted glass verse photos and public share links.
            </p>
          </button>

          <button
            onClick={() => setTab('profile')}
            className="btn-press text-left p-5 rounded-2xl bg-pure shadow-soft hover:bg-sheet transition-colors space-y-2"
          >
            <Compass size={19} className="text-ink" />
            <h3 className="font-display text-lg text-ink">Verse for Today</h3>
            <p className="text-xs text-muted leading-relaxed">
              Tell Bible Mind what you carry and get a matched scripture.
            </p>
          </button>
        </div>
      </section>

      {/* Right Column (mirroring reference #1's calm schedule & recent notes sidebar) */}
      <aside className="bg-sheet/45 xl:border-l border-rule/40 px-6 sm:px-9 xl:px-8 py-8 lg:py-11 space-y-9">
        {/* Highlighted Missionary Spotlight */}
        <div className="space-y-3">
          <p className="text-xs font-medium text-accent">Featured biography</p>
          <h3 className="font-display text-2xl text-ink leading-snug">
            Brother Bakht Singh
          </h3>
          <p className="text-xs text-muted">
            <span className="text-accent font-medium">6</span> chapters · Punjab → Chennai → Hyderabad
          </p>
          <p className="text-sm text-muted leading-relaxed">
            Read the verified life journey from Winnipeg (1929) to Jehovah Shammah (1941) and Hebron (1950) with left-turning paper pages.
          </p>
          <button
            onClick={() => {
              try {
                sessionStorage.setItem('bm_open_book_id', 'bakht-singh-india');
              } catch {}
              setTab('books');
            }}
            className="btn-press h-9 px-4 rounded-full bg-pure border border-rule/70 text-xs font-medium text-ink inline-flex items-center gap-1.5 hover:bg-subtle"
          >
            <BookOpen size={13} />
            Open biography
          </button>
        </div>

        {/* Weekly Reading Schedule */}
        <div className="space-y-4">
          <h3 className="font-display text-xl text-ink">Reading week</h3>
          <div className="grid grid-cols-7 gap-1 text-center">
            {week.map(day => (
              <div
                key={day.label}
                className={`py-2.5 rounded-2xl flex flex-col items-center gap-1 ${
                  day.isToday ? 'bg-subtle text-ink' : 'text-muted'
                }`}
              >
                <span className={`text-[11px] ${day.isToday ? 'text-accent font-medium' : ''}`}>
                  {day.label}
                </span>
                <span className={`text-sm ${day.isToday ? 'font-semibold text-ink' : ''}`}>
                  {day.date}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Summaries & Notes */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl text-ink">Recent notes</h3>
            <button
              onClick={() => setTab('notes')}
              className="text-xs font-medium text-muted hover:text-ink"
            >
              Open all
            </button>
          </div>

          {recentNotes.length === 0 ? (
            <p className="text-sm text-muted leading-relaxed">
              No notes yet. Open Bible, select any verse(s), and tap Summary to begin writing.
            </p>
          ) : (
            <div className="space-y-3">
              {recentNotes.map(n => (
                <button
                  key={n.id}
                  onClick={() => jumpToVerse(n.bookId, n.chapter, n.verse)}
                  className="btn-press w-full text-left p-4 rounded-2xl bg-pure shadow-soft hover:bg-subtle/40 transition-colors"
                >
                  <p className="text-[11px] font-medium text-accent">{n.reference}</p>
                  <p className="mt-0.5 text-sm font-medium text-ink line-clamp-1">{n.title}</p>
                  {n.content && (
                    <p className="mt-1 text-xs text-muted line-clamp-2">{n.content}</p>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
