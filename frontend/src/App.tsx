import { lazy, Suspense, useState, useMemo, useEffect } from 'react';
import { initGlobalButtonSfx } from './lib/audioEffects';
import { AnimatePresence } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { AppProvider, useApp } from './contexts/AppContext';
import { AppShell } from './components/AppShell';
import { BrandIntro } from './components/BrandIntro';
import { SearchModal } from './components/SearchModal';
import { NoteComposerSheet } from './components/NoteComposerSheet';
import SharedCardView from './features/gallery/SharedCardView';

const HomeView = lazy(() => import('./features/home/HomeView'));
const BibleView = lazy(() => import('./features/bible/BibleView'));
const PlanView = lazy(() => import('./features/plan/PlanView'));
const BooksView = lazy(() => import('./features/books/BooksView'));
const GalleryView = lazy(() => import('./features/gallery/GalleryView'));
const NotesView = lazy(() => import('./features/notes/NotesView'));
const ProfileView = lazy(() => import('./features/profile/ProfileView'));

function TabFallback() {
  return (
    <div className="py-28 flex items-center justify-center gap-2 text-sm text-muted">
      <Loader2 size={18} className="animate-spin" />
      <span>Loading…</span>
    </div>
  );
}

function MainApp() {
  const { tab } = useApp();
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => initGlobalButtonSfx(), []);
  const [showIntro, setShowIntro] = useState(() => {
    try {
      return !sessionStorage.getItem('bm_intro_seen');
    } catch {
      return true;
    }
  });

  const finishIntro = () => {
    try {
      sessionStorage.setItem('bm_intro_seen', '1');
    } catch {}
    setShowIntro(false);
  };

  return (
    <>
      <AnimatePresence>
        {showIntro && <BrandIntro key="intro" onComplete={finishIntro} />}
      </AnimatePresence>

      <AppShell onOpenSearch={() => setSearchOpen(true)}>
        <Suspense fallback={<TabFallback />}>
          {tab === 'home' && <HomeView />}
          {tab === 'bible' && <BibleView />}
          {tab === 'plan' && <PlanView />}
          {tab === 'books' && <BooksView />}
          {tab === 'gallery' && <GalleryView />}
          {tab === 'notes' && <NotesView />}
          {tab === 'profile' && <ProfileView />}
        </Suspense>
      </AppShell>
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <NoteComposerSheet />
    </>
  );
}

export default function App() {
  const shareId = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get('share');
    } catch {
      return null;
    }
  }, []);

  if (shareId) {
    return <SharedCardView shareId={shareId} />;
  }

  return (
    <AppProvider>
      <MainApp />
    </AppProvider>
  );
}
