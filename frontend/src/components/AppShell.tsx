import { ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Home,
  BookOpen,
  Trees,
  Library,
  Image as ImageIcon,
  NotebookPen,
  User,
  Moon,
  Sun,
  Search,
  Volume2,
  VolumeX,
  Play,
  Square
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { AppTab, useApp } from '../contexts/AppContext';
import {
  BGM_TRACKS,
  getAudioState,
  playTabSfx,
  setBgmVolume,
  setSfxEnabled,
  stopBgm,
  subscribeAudioState,
  toggleBgm
} from '../lib/audioEffects';

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof BookOpen }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'bible', label: 'Bible', icon: BookOpen },
  { id: 'plan', label: 'Plan', icon: Trees },
  { id: 'books', label: 'Books', icon: Library },
  { id: 'gallery', label: 'Gallery', icon: ImageIcon },
  { id: 'notes', label: 'Notes', icon: NotebookPen },
  { id: 'profile', label: 'Profile', icon: User }
];

export function AppShell({
  children,
  onOpenSearch
}: {
  children: ReactNode;
  onOpenSearch?: () => void;
}) {
  const { tab, setTab, theme, toggleTheme, user, globalSearchQuery, setGlobalSearchQuery, toast } = useApp();
  const [audioOpen, setAudioOpen] = useState(false);
  const [audioState, setAudioState] = useState(() => getAudioState());
  const audioPopoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => subscribeAudioState(() => setAudioState(getAudioState())), []);

  useEffect(() => {
    if (!audioOpen) return;
    const onDown = (e: MouseEvent) => {
      if (audioPopoverRef.current && !audioPopoverRef.current.contains(e.target as Node)) {
        setAudioOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [audioOpen]);

  const handleSelectTab = (id: AppTab) => {
    if (id !== tab) playTabSfx();
    setTab(id);
  };

  return (
    <div className="min-h-screen flex bg-paper text-ink">
      {/* Minimal Left Icon Rail (Desktop — inspired by uploaded reading workspace) */}
      <aside
        aria-label="Primary navigation"
        className="hidden md:flex flex-col items-center justify-between w-[74px] shrink-0 bg-rail border-r border-rule/40 py-6 sticky top-0 h-screen z-30"
      >
        {/* Minimal brand mark */}
        <button
          onClick={() => setTab('home')}
          title="Bible Mind Home"
          className="btn-press w-11 h-11 rounded-full flex items-center justify-center text-ink hover:bg-subtle"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
            <path d="M12 6.5v6" />
            <path d="M9.5 9h5" />
          </svg>
        </button>

        {/* Strictly 5 navigation tabs */}
        <nav className="flex flex-col items-center gap-2.5" aria-label="Main sections">
          {NAV_ITEMS.map(item => {
            const active = tab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => handleSelectTab(item.id)}
                data-no-sfx
                title={item.label}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className={`btn-press relative group w-11 h-11 rounded-full flex items-center justify-center ${
                  active ? 'text-white' : 'text-muted hover:text-ink hover:bg-subtle'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="railActiveCircle"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-accent shadow-sm"
                  />
                )}
                <Icon size={20} strokeWidth={1.75} className="relative z-10" />
                <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-[58px] px-2.5 py-1 rounded-md bg-primary text-primary-fg text-xs font-medium whitespace-nowrap shadow-soft z-50">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Calm theme switch */}
        <button
          onClick={toggleTheme}
          title={theme === 'light' ? 'Switch to candlelight mode' : 'Switch to paper mode'}
          aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
          className="btn-press w-11 h-11 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-subtle"
        >
          {theme === 'light' ? <Moon size={18} strokeWidth={1.75} /> : <Sun size={18} strokeWidth={1.75} />}
        </button>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Minimal Top Bar (mirrors reference layout: search left, profile right) */}
        <header className="sticky top-0 z-20 h-16 px-4 md:px-8 flex items-center justify-between gap-4 bg-paper/90 backdrop-blur-md border-b border-rule/40">
          <div className="flex items-center gap-3 flex-1 max-w-md min-w-0">
            <button
              onClick={() => setTab('home')}
              className="md:hidden shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-ink"
              aria-label="Bible Mind Home"
            >
              <Home size={19} strokeWidth={1.75} />
            </button>
            <form
              onSubmit={e => {
                e.preventDefault();
                if (onOpenSearch) onOpenSearch();
              }}
              className="relative flex-1 min-w-0"
            >
              <Search
                size={16}
                strokeWidth={1.8}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none"
              />
              <input
                type="search"
                value={globalSearchQuery}
                onChange={e => setGlobalSearchQuery(e.target.value)}
                onFocus={() => {
                  if (onOpenSearch) onOpenSearch();
                }}
                placeholder="Search Bible…"
                aria-label="Search Bible"
                className="w-full h-10 pl-10 pr-4 rounded-full bg-pure/70 border border-rule text-sm text-ink placeholder:text-muted/80 transition-colors focus:bg-pure focus:border-accent"
              />
            </form>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Minimal Ambient BGM & Button SFX Popover */}
            <div ref={audioPopoverRef} className="relative">
              <button
                onClick={() => setAudioOpen(o => !o)}
                title="Peaceful BGM & sound effects"
                aria-label="Audio settings"
                className={`btn-press h-10 w-10 rounded-full flex items-center justify-center transition-colors ${
                  audioState.bgmPlaying
                    ? 'bg-accent-soft text-accent'
                    : 'text-muted hover:text-ink hover:bg-subtle'
                }`}
              >
                {audioState.sfxEnabled || audioState.bgmPlaying ? (
                  <Volume2 size={18} strokeWidth={1.75} />
                ) : (
                  <VolumeX size={18} strokeWidth={1.75} />
                )}
              </button>

              <AnimatePresence>
                {audioOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.97 }}
                    transition={{ duration: 0.16 }}
                    className="absolute right-0 mt-2 w-72 rounded-2xl bg-pure shadow-book border border-rule/50 p-4 space-y-3 z-50"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-ink">Sanctuary audio</span>
                      <button
                        onClick={() => setSfxEnabled(!audioState.sfxEnabled)}
                        className={`btn-press h-6 px-2.5 rounded-full text-[10.5px] font-medium ${
                          audioState.sfxEnabled ? 'bg-pine-soft text-pine' : 'bg-sheet text-muted'
                        }`}
                      >
                        SFX {audioState.sfxEnabled ? 'On' : 'Off'}
                      </button>
                    </div>

                    <div className="space-y-1">
                      {BGM_TRACKS.map(track => {
                        const active = audioState.bgmPlaying && audioState.bgmTrackId === track.id;
                        return (
                          <button
                            key={track.id}
                            onClick={() => toggleBgm(track.id)}
                            className={`btn-press w-full px-3 py-2 rounded-xl flex items-center justify-between text-left transition-colors ${
                              active ? 'bg-accent-soft text-ink' : 'hover:bg-sheet text-ink'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-medium truncate">{track.title}</p>
                              <p className="text-[10px] text-muted truncate">{track.mood}</p>
                            </div>
                            <span className="w-7 h-7 rounded-full bg-pure flex items-center justify-center shrink-0 text-ink shadow-soft">
                              {active ? <Square size={10} /> : <Play size={11} className="ml-0.5" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <Volume2 size={13} className="text-muted shrink-0" />
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={audioState.bgmVolume}
                        onChange={e => setBgmVolume(Number(e.target.value))}
                        aria-label="BGM volume"
                        className="flex-1 accent-[var(--color-accent)] h-1.5"
                      />
                      {audioState.bgmPlaying && (
                        <button
                          onClick={stopBgm}
                          className="btn-press text-[10.5px] font-medium text-muted hover:text-ink"
                        >
                          Stop
                        </button>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="md:hidden btn-press w-10 h-10 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-subtle"
            >
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            <button
              onClick={() => setTab('profile')}
              className="btn-press flex items-center gap-2.5 h-10 pl-1.5 pr-3.5 rounded-full hover:bg-subtle transition-colors"
            >
              <span className="w-7 h-7 rounded-full bg-primary text-primary-fg flex items-center justify-center text-xs font-medium">
                {user ? user.name.slice(0, 1).toUpperCase() : <User size={14} />}
              </span>
              <span className="hidden sm:inline text-sm font-medium text-ink max-w-[140px] truncate">
                {user ? user.name : 'Sign in'}
              </span>
            </button>
          </div>
        </header>

        {/* Active Page Canvas */}
        <main className={`flex-1 min-w-0 ${tab === 'bible' ? 'pb-0' : 'pb-24 md:pb-8'}`}>
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className={tab === 'bible' ? 'h-[calc(100dvh-4rem-3.8rem)] md:h-[calc(100dvh-4rem)] overflow-hidden' : 'min-h-[calc(100vh-4rem)]'}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Bottom Navigation — sized cleanly for all 7 tabs at 375px width */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-pure/95 backdrop-blur-md border-t border-rule/50 flex items-stretch justify-between px-0.5 pt-1 pb-[max(env(safe-area-inset-bottom),6px)]"
      >
        {NAV_ITEMS.map(item => {
          const active = tab === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => handleSelectTab(item.id)}
              data-no-sfx
              aria-current={active ? 'page' : undefined}
              className={`btn-press flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 min-h-[48px] rounded-xl ${
                active ? 'text-accent' : 'text-muted'
              }`}
            >
              <Icon size={18} strokeWidth={active ? 2.1 : 1.7} />
              <span className="text-[9.5px] font-medium leading-tight truncate max-w-full px-0.5">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Quiet Toast Notification (no blinking dots, subtle slide) */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            role="status"
            className={`fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 px-4 py-2.5 rounded-full text-sm font-medium shadow-book border ${
              toast.tone === 'error'
                ? 'bg-danger text-white border-transparent'
                : 'bg-primary text-primary-fg border-transparent'
            }`}
          >
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
