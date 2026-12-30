import { useEffect, useState } from 'react';
import {
  LogOut,
  Check,
  Loader2,
  ArrowUpRight,
  Bookmark,
  Image as ImageIcon,
  LockOpen,
  Compass,
  Eye,
  EyeOff,
  ShieldCheck
} from 'lucide-react';
import {
  AccountState,
  api,
  mediaUrl,
  ReflectionRecord,
  YearPromiseRecord
} from '../../lib/api';
import { useApp } from '../../contexts/AppContext';
import { resolveCssFont } from '../../lib/fonts';

const INTENT_OPTIONS = [
  { id: 'anxiety', label: 'Peace & calm' },
  { id: 'grief', label: 'Comfort in grief' },
  { id: 'direction', label: 'Direction & decisions' },
  { id: 'exhaustion', label: 'Rest when tired' },
  { id: 'strength', label: 'Strength & courage' },
  { id: 'temptation', label: 'Self-control' },
  { id: 'forgiveness', label: 'Forgiveness & family' },
  { id: 'gratitude', label: 'Gratitude & joy' },
  { id: 'hope', label: 'Hope & fresh start' },
  { id: 'study', label: 'Deeper study' }
];

const PROMISE_CATEGORIES = [
  { id: 'hope', label: 'Hope & future' },
  { id: 'peace', label: 'Peace' },
  { id: 'direction', label: 'Guidance' },
  { id: 'strength', label: 'Strength' },
  { id: 'courage', label: 'Courage' },
  { id: 'new-beginning', label: 'New beginning' }
];

export default function ProfileView() {
  const {
    user,
    setAuthSession,
    signOut,
    language,
    jumpToVerse,
    openGalleryEditor,
    bumpNotesVersion,
    notify
  } = useApp();

  // Auth form state
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const pwChecks = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /[0-9]/.test(password)
  };
  const pwScore = Object.values(pwChecks).filter(Boolean).length;

  // Profile / Behavioral Verse Engine state
  const [profile, setProfile] = useState<AccountState | null>(null);
  const [selectedIntents, setSelectedIntents] = useState<string[]>([]);
  const [reflectionText, setReflectionText] = useState('');
  const [reflectBusy, setReflectBusy] = useState(false);
  const [latestReflection, setLatestReflection] = useState<ReflectionRecord | null>(null);

  // Year promise
  const currentYear = new Date().getFullYear();
  const [promiseCategory, setPromiseCategory] = useState('hope');
  const [promiseBusy, setPromiseBusy] = useState(false);
  const [yearPromise, setYearPromise] = useState<YearPromiseRecord | null>(null);

  useEffect(() => {
    api
      .getProfileState()
      .then(data => {
        setProfile(data);
        setSelectedIntents(data.intents || []);
        setReflectionText(data.recentNote || '');
        setYearPromise(data.yearPromise || null);
        if (data.reflectionHistory && data.reflectionHistory.length > 0) {
          setLatestReflection(data.reflectionHistory[0]);
        }
      })
      .catch(() => {});
  }, [user?.id]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError(null);
    try {
      const res =
        authMode === 'register'
          ? await api.register({ name, email, password, preferredLanguage: language })
          : await api.login({ email, password });
      setAuthSession(res.user, res.token);
      notify(authMode === 'register' ? 'Account created — all books unlocked' : `Welcome back, ${res.user.name}`);
      setPassword('');
    } catch (err: any) {
      setAuthError(err.message || 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const toggleIntent = (id: string) => {
    setSelectedIntents(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const handleReflect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIntents.length === 0 && !reflectionText.trim()) {
      notify('Choose at least one area or share what is on your mind', 'error');
      return;
    }
    setReflectBusy(true);
    try {
      const rec = await api.reflectOnIntent({
        intents: selectedIntents,
        message: reflectionText.trim(),
        language
      });
      setLatestReflection(rec);
      setProfile(prev =>
        prev
          ? {
              ...prev,
              intents: selectedIntents,
              recentNote: reflectionText.trim(),
              reflectionHistory: [rec, ...prev.reflectionHistory.filter(h => h.id !== rec.id)].slice(0, 20)
            }
          : prev
      );
      notify(`Matched ${rec.reference}`);
    } catch (err: any) {
      notify(err.message || 'Could not analyze reflection', 'error');
    } finally {
      setReflectBusy(false);
    }
  };

  const handleGeneratePromise = async () => {
    setPromiseBusy(true);
    try {
      const p = await api.saveYearPromise({
        category: promiseCategory,
        year: currentYear,
        language
      });
      setYearPromise(p);
      notify(`${currentYear} promise saved`);
    } catch (err: any) {
      notify(err.message || 'Could not generate promise', 'error');
    } finally {
      setPromiseBusy(false);
    }
  };

  const saveVerseToNotes = async (item: {
    bookId: number;
    chapter: number;
    verse: number;
    reference: string;
    verseText: string;
    reason: string;
    keyOriginalWord?: ReflectionRecord['keyOriginalWord'];
  }) => {
    try {
      await api.createNote({
        kind: 'point',
        bookId: item.bookId,
        chapter: item.chapter,
        verse: item.verse,
        reference: item.reference,
        language,
        title: '',
        content: `${item.verseText}\n\n${item.reason}`,
        selectedWords: [],
        originalWords: item.keyOriginalWord ? [item.keyOriginalWord] : [],
        crossRefs: [],
        fontFamily: 'Newsreader',
        accentColor: '#C25E55',
        tags: ['reflection']
      });
      bumpNotesVersion();
      notify(`Saved ${item.reference} to Notes`);
    } catch (err: any) {
      notify(err.message || 'Could not save to Notes', 'error');
    }
  };

  const sendCardToGallery = (item: {
    bookId: number;
    chapter: number;
    verse: number;
    reference: string;
    verseText: string;
    imageUrl: string;
  }) => {
    openGalleryEditor({
      id: `prof_${Date.now()}`,
      userId: user?.id || 'guest',
      bookId: item.bookId,
      chapter: item.chapter,
      verse: item.verse,
      reference: item.reference,
      verseText: item.verseText,
      language,
      prompt: item.reference,
      imageUrl: item.imageUrl,
      source: 'library-artwork',
      createdAt: new Date().toISOString()
    });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 lg:px-10 py-8 lg:py-10 space-y-10">
      {/* Editorial Header (inspired by uploaded image #7) */}
      <div className="pb-6 border-b border-rule/80">
        <h1 className="font-display text-4xl sm:text-5xl font-medium tracking-[-0.02em] text-ink">
          Your <span className="italic font-normal text-muted">profile</span>
        </h1>
        <p className="mt-2 text-sm text-muted max-w-xl">
          Sign in to sync notes and unlock every book, choose your year promise, and receive verses matched thoughtfully to what you are carrying right now.
        </p>
      </div>

      {/* Top Row: Account + Year Promise */}
      <div className="grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] gap-7 items-start">
        {/* Account / Sign-in Card */}
        <section className="rounded-3xl bg-pure border border-rule p-6 shadow-soft">
          {user ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3.5">
                <span className="w-12 h-12 rounded-full bg-primary text-primary-fg font-display text-xl flex items-center justify-center">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-xl text-ink truncate">{user.name}</h2>
                  <p className="text-xs text-muted truncate">{user.email}</p>
                </div>
              </div>

              <div className="rounded-2xl bg-sheet p-4 space-y-2 text-xs text-ink">
                <p className="font-medium text-pine inline-flex items-center gap-1.5">
                  <ShieldCheck size={14} />
                  Secured session · Unlocked
                </p>
                <div className="flex items-center gap-2 text-muted"><Check size={13} className="text-pine" /> Bcrypt-hashed login & revocable JWT session</div>
                <div className="flex items-center gap-2 text-muted"><Check size={13} className="text-pine" /> Synced notes, summaries & highlights</div>
                <div className="flex items-center gap-2 text-muted"><Check size={13} className="text-pine" /> Full Books shelf (History & Missionaries)</div>
                {user.lastLoginAt && (
                  <p className="pt-1 text-[11px] font-mono text-muted">
                    Last sign-in: {new Date(user.lastLoginAt).toLocaleString()}
                  </p>
                )}
              </div>

              <button
                onClick={signOut}
                className="btn-press w-full h-10 rounded-full border border-rule text-sm font-medium text-muted hover:text-ink hover:bg-sheet inline-flex items-center justify-center gap-2"
              >
                <LogOut size={15} />
                Sign out
              </button>
            </div>
          ) : (
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div className="flex gap-1 p-1 rounded-full bg-sheet border border-rule">
                {(['login', 'register'] as const).map(m => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setAuthMode(m);
                      setAuthError(null);
                    }}
                    className={`flex-1 h-8 rounded-full text-xs font-medium transition-colors ${
                      authMode === m ? 'bg-pure text-ink shadow-sm' : 'text-muted'
                    }`}
                  >
                    {m === 'login' ? 'Sign in' : 'Create account'}
                  </button>
                ))}
              </div>

              {authMode === 'register' && (
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full h-10 px-3.5 rounded-xl bg-sheet border border-rule text-sm text-ink focus:border-accent"
                />
              )}
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="Email address"
                className="w-full h-10 px-3.5 rounded-xl bg-sheet border border-rule text-sm text-ink focus:border-accent"
              />
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={authMode === 'register' ? 8 : 1}
                  autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder={authMode === 'register' ? 'Password (8+ chars, A-z, 0-9)' : 'Password'}
                  className="w-full h-10 pl-3.5 pr-10 rounded-xl bg-sheet border border-rule/70 text-sm text-ink focus:border-accent"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(s => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>

              {authMode === 'register' && password.length > 0 && (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-4 gap-1">
                    {[1, 2, 3, 4].map(n => (
                      <span
                        key={n}
                        className={`h-1 rounded-full transition-colors ${
                          pwScore >= n
                            ? pwScore >= 4
                              ? 'bg-pine'
                              : pwScore >= 2
                              ? 'bg-accent'
                              : 'bg-danger'
                            : 'bg-subtle'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-[11px] text-muted">
                    Use 8+ characters with uppercase, lowercase, and a number.
                  </p>
                </div>
              )}

              {authError && <p className="text-xs text-danger">{authError}</p>}

              <button
                type="submit"
                disabled={authBusy}
                className="btn-press w-full h-10 rounded-full bg-primary text-primary-fg text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {authBusy && <Loader2 size={14} className="animate-spin" />}
                {authMode === 'login' ? 'Sign in securely' : 'Create account & unlock'}
              </button>

              <p className="text-[11px] text-muted leading-relaxed inline-flex items-start gap-1.5">
                <LockOpen size={12} className="shrink-0 mt-0.5 text-pine" />
                Protected with bcrypt hashing, 5-attempt lockout, and revocable JWT sessions.
              </p>
            </form>
          )}
        </section>

        {/* Year Promise Card (sunlit photo card inspired by uploaded image #5) */}
        <section className="rounded-3xl bg-pure border border-rule overflow-hidden shadow-soft">
          <div className="p-6 pb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-accent">{currentYear} Year Promise</p>
              <h2 className="font-display text-2xl text-ink mt-0.5">An anchor verse for your year</h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={promiseCategory}
                onChange={e => setPromiseCategory(e.target.value)}
                aria-label="Promise focus"
                className="h-9 px-3 py-0 leading-normal rounded-full bg-sheet border border-rule/70 text-xs font-medium text-ink"
              >
                {PROMISE_CATEGORIES.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <button
                onClick={handleGeneratePromise}
                disabled={promiseBusy}
                className="btn-press h-9 px-4 rounded-full bg-primary text-primary-fg text-xs font-medium inline-flex items-center gap-1.5"
              >
                {promiseBusy && <Loader2 size={12} className="animate-spin" />}
                {yearPromise ? 'Update promise' : 'Receive promise'}
              </button>
            </div>
          </div>

          {yearPromise ? (
            <div className="relative min-h-[260px] flex flex-col justify-end p-6 sm:p-8 text-white">
              <img
                src={mediaUrl(yearPromise.imageUrl)}
                alt={yearPromise.reference}
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/45 to-black/20" />
              <div className="relative z-10 max-w-xl space-y-3">
                <p className="text-xs font-medium tracking-wide text-white/80">
                  {yearPromise.year} · {yearPromise.reference}
                </p>
                <p
                  style={{ fontFamily: resolveCssFont(language === 'te' ? 'Noto Serif Telugu' : 'Newsreader') }}
                  className="text-2xl sm:text-[26px] leading-snug"
                >
                  “{yearPromise.verseText}”
                </p>
                <p className="text-sm text-white/85 leading-relaxed">{yearPromise.reflection}</p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    onClick={() => jumpToVerse(yearPromise.bookId, yearPromise.chapter, yearPromise.verse)}
                    className="btn-press h-8 px-3.5 rounded-full bg-white/90 text-[#1F232B] text-xs font-medium inline-flex items-center gap-1"
                  >
                    Open in Bible <ArrowUpRight size={12} />
                  </button>
                  <button
                    onClick={() =>
                      saveVerseToNotes({
                        bookId: yearPromise.bookId,
                        chapter: yearPromise.chapter,
                        verse: yearPromise.verse,
                        reference: yearPromise.reference,
                        verseText: yearPromise.verseText,
                        reason: yearPromise.reflection
                      })
                    }
                    className="btn-press h-8 px-3.5 rounded-full bg-white/15 border border-white/30 text-white text-xs font-medium inline-flex items-center gap-1"
                  >
                    <Bookmark size={12} /> Save note
                  </button>
                  <button
                    onClick={() => sendCardToGallery(yearPromise)}
                    className="btn-press h-8 px-3.5 rounded-full bg-white/15 border border-white/30 text-white text-xs font-medium inline-flex items-center gap-1"
                  >
                    <ImageIcon size={12} /> Gallery card
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="px-6 pb-8 pt-2 text-sm text-muted">
              Choose the theme you want God to shape this year and tap “Receive promise”.
            </div>
          )}
        </section>
      </div>

      {/* Human-Mind Behavioral Verse Analyzer */}
      <section className="rounded-3xl bg-pure border border-rule p-6 sm:p-8 shadow-soft space-y-6">
        <div className="flex items-start gap-3">
          <Compass size={22} className="text-accent mt-1 shrink-0" />
          <div>
            <h2 className="font-display text-2xl sm:text-3xl text-ink">
              What do you need from Bible Mind right now?
            </h2>
            <p className="mt-1 text-sm text-muted max-w-2xl">
              Not a random daily verse. Share what is on your mind or the season you are walking through, and we match the scripture, original word, and background visual meant for that moment.
            </p>
          </div>
        </div>

        <form onSubmit={handleReflect} className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {INTENT_OPTIONS.map(opt => {
              const active = selectedIntents.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => toggleIntent(opt.id)}
                  className={`btn-press h-9 px-4 rounded-full text-xs font-medium border ${
                    active
                      ? 'bg-primary text-primary-fg border-primary'
                      : 'bg-sheet text-muted border-rule hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <textarea
            rows={3}
            value={reflectionText}
            onChange={e => setReflectionText(e.target.value)}
            placeholder="Write freely in English or Telugu — e.g. I feel overwhelmed by decisions about work and miss having peace…"
            className="w-full p-4 rounded-2xl bg-sheet border border-rule text-sm sm:text-base text-ink placeholder:text-muted/75 focus:border-accent"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-muted">
              Uses weighted semantic matching across emotion, intent, and non-repeating history.
            </span>
            <button
              type="submit"
              disabled={reflectBusy}
              className="btn-press h-11 px-6 rounded-full bg-primary text-primary-fg text-sm font-medium inline-flex items-center gap-2 disabled:opacity-60"
            >
              {reflectBusy && <Loader2 size={15} className="animate-spin" />}
              Find the verse I need
            </button>
          </div>
        </form>

        {/* Matched Verse Display with Real Backend Image & Thoughtful Font */}
        {latestReflection && (
          <div className="relative rounded-3xl overflow-hidden shadow-book min-h-[340px] flex flex-col justify-end p-7 sm:p-10 text-white">
            <img
              src={mediaUrl(latestReflection.imageUrl)}
              alt={latestReflection.reference}
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/50 to-black/20" />

            <div className="relative z-10 max-w-2xl space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-white/85">
                <span className="px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-sm font-medium">
                  {latestReflection.reference}
                </span>
                {latestReflection.keyOriginalWord && (
                  <span className="px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-sm">
                    {latestReflection.keyOriginalWord.word}
                    {latestReflection.keyOriginalWord.translatedMeaning
                      ? ` · ${latestReflection.keyOriginalWord.translatedMeaning}`
                      : ''}
                  </span>
                )}
              </div>

              <p
                style={{
                  fontFamily: resolveCssFont(
                    language === 'te' ? 'Noto Serif Telugu' : latestReflection.fontSuggestion
                  )
                }}
                className="text-2xl sm:text-3xl leading-[1.45]"
              >
                “{latestReflection.verseText}”
              </p>

              <p className="text-sm sm:text-[15px] text-white/90 leading-relaxed">
                {latestReflection.reason}
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  onClick={() =>
                    jumpToVerse(latestReflection.bookId, latestReflection.chapter, latestReflection.verse)
                  }
                  className="btn-press h-9 px-4 rounded-full bg-white text-[#1F232B] text-xs font-medium inline-flex items-center gap-1.5"
                >
                  Open in Bible <ArrowUpRight size={13} />
                </button>
                <button
                  onClick={() => saveVerseToNotes(latestReflection)}
                  className="btn-press h-9 px-4 rounded-full bg-white/15 border border-white/30 text-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Bookmark size={13} /> Save to Notes
                </button>
                <button
                  onClick={() => sendCardToGallery(latestReflection)}
                  className="btn-press h-9 px-4 rounded-full bg-white/15 border border-white/30 text-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <ImageIcon size={13} /> Edit & share photo
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Recent reflections */}
        {profile && profile.reflectionHistory.length > 1 && (
          <div className="pt-4 border-t border-rule/80">
            <p className="text-xs font-medium text-muted mb-3">Previous matched verses</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {profile.reflectionHistory.slice(1, 4).map(rec => (
                <button
                  key={rec.id}
                  onClick={() => setLatestReflection(rec)}
                  className="btn-press text-left p-4 rounded-2xl bg-sheet border border-rule hover:border-accent/50"
                >
                  <p className="text-xs font-medium text-accent">{rec.reference}</p>
                  <p className="mt-1 text-sm text-ink font-scripture line-clamp-2">{rec.verseText}</p>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
