import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Loader2, SpellCheck, Check, EyeOff, Eye } from 'lucide-react';
import { api, HighlightColor, LinkedVerseRef, NoteKind, ProofreadChange } from '../lib/api';
import { useApp } from '../contexts/AppContext';
import { EDITOR_FONTS, resolveCssFont } from '../lib/fonts';

const HIGHLIGHT_SWATCHES: Array<{ id: HighlightColor; label: string; dot: string }> = [
  { id: 'amber', label: 'Amber', dot: '#C88A1E' },
  { id: 'sage', label: 'Sage', dot: '#3A7A5D' },
  { id: 'sky', label: 'Sky', dot: '#3870A6' },
  { id: 'rose', label: 'Rose', dot: '#B9554F' },
  { id: 'lavender', label: 'Lavender', dot: '#7254A8' }
];

export function NoteComposerSheet() {
  const {
    noteDraft,
    clearNoteDraft,
    language,
    readerFont,
    bumpNotesVersion,
    clearSelectedVerses,
    applyHighlight,
    notify
  } = useApp();

  const [kind, setKind] = useState<NoteKind>('summary');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [fontFamily, setFontFamily] = useState(readerFont);
  const [linkedVerses, setLinkedVerses] = useState<LinkedVerseRef[]>([]);
  const [selectedWordsText, setSelectedWordsText] = useState('');
  const [highlightColor, setHighlightColor] = useState<HighlightColor | undefined>(undefined);
  const [hideCrossRefs, setHideCrossRefs] = useState(true);

  const [autoTitling, setAutoTitling] = useState(false);
  const [proofBusy, setProofBusy] = useState(false);
  const [proofChanges, setProofChanges] = useState<ProofreadChange[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!noteDraft) return;
    setKind(noteDraft.kind);
    setContent(noteDraft.content || '');
    setFontFamily(readerFont);
    setLinkedVerses(noteDraft.linkedVerses || []);
    setSelectedWordsText((noteDraft.selectedWords || []).join(', '));
    setHighlightColor(noteDraft.highlightColor);
    setHideCrossRefs(true);
    setProofChanges([]);
    setTitle('');

    setAutoTitling(true);
    api
      .autoTitleNote({
        kind: noteDraft.kind,
        reference: noteDraft.reference,
        language,
        selectedWords: noteDraft.selectedWords,
        originalWords: noteDraft.originalWords,
        content: noteDraft.content
      })
      .then(res => setTitle(res.title))
      .catch(() => setTitle(noteDraft.reference))
      .finally(() => setAutoTitling(false));
  }, [noteDraft, language, readerFont]);

  const regenerateTitle = async () => {
    if (!noteDraft) return;
    setAutoTitling(true);
    try {
      const words = selectedWordsText.split(',').map(w => w.trim()).filter(Boolean);
      const res = await api.autoTitleNote({
        kind,
        reference: noteDraft.reference,
        language,
        selectedWords: words,
        originalWords: noteDraft.originalWords,
        content
      });
      setTitle(res.title);
    } catch {
      notify('Could not generate title', 'error');
    } finally {
      setAutoTitling(false);
    }
  };

  const handleProofread = async () => {
    if (!content.trim() && !title.trim()) return;
    setProofBusy(true);
    try {
      const res = await api.proofreadNote({ text: content, title });
      const combined = [...(res.titleChanges || []), ...(res.changes || [])];
      setProofChanges(combined);
      if (res.titleCorrected !== undefined && res.titleCorrected !== title) {
        setTitle(res.titleCorrected);
      }
      if (res.corrected !== content) {
        setContent(res.corrected);
      }
      if (combined.length === 0) {
        notify('Spelling & spacing already look clean');
      } else {
        notify(`Fixed ${combined.length} spelling/formatting item${combined.length > 1 ? 's' : ''}`);
      }
    } catch {
      notify('Could not check spelling', 'error');
    } finally {
      setProofBusy(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteDraft) return;
    setSaving(true);
    try {
      const selectedWords = selectedWordsText.split(',').map(w => w.trim()).filter(Boolean);
      const crossRefs = (noteDraft.crossRefs || []).map(cr => ({
        ...cr,
        hidden: hideCrossRefs
      }));

      await api.createNote({
        kind,
        bookId: noteDraft.bookId,
        chapter: noteDraft.chapter,
        verse: noteDraft.verse,
        reference: linkedVerses.length > 1 ? `${linkedVerses[0].reference} (+${linkedVerses.length - 1})` : noteDraft.reference,
        language,
        title: title.trim(),
        content: content.trim(),
        linkedVerses,
        selectedWords,
        originalWords: noteDraft.originalWords || [],
        crossRefs,
        highlightColor,
        fontFamily,
        accentColor: kind === 'bookmark' ? '#C25E55' : kind === 'word' ? '#2C5E54' : '#23262F',
        tags: [kind]
      });

      if (highlightColor && linkedVerses.length > 0) {
        await applyHighlight(linkedVerses, highlightColor);
      }
      if (linkedVerses.length > 1) {
        clearSelectedVerses();
      }
      bumpNotesVersion();
      notify(kind === 'summary' ? 'Message summary saved' : 'Saved to Notes');
      clearNoteDraft();
    } catch (err: any) {
      notify(err.message || 'Could not save summary', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {noteDraft && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={clearNoteDraft}
          className="fixed inset-0 z-50 bg-ink/30 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-6"
        >
          <motion.form
            onSubmit={handleSave}
            onClick={e => e.stopPropagation()}
            initial={{ opacity: 0, y: 24, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.985 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-2xl bg-pure border border-rule/80 rounded-t-3xl md:rounded-2xl shadow-book overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-rule/60">
              <div className="min-w-0">
                <p className="text-xs font-medium text-accent truncate">
                  {linkedVerses.length > 1
                    ? `${linkedVerses.length} selected verses across books/chapters`
                    : noteDraft.reference}
                </p>
                <h2 className="font-display text-xl text-ink mt-0.5">
                  {kind === 'summary' ? 'Write Summary / Preaching Message' : 'Save to Notes'}
                </h2>
              </div>
              <button
                type="button"
                onClick={clearNoteDraft}
                aria-label="Close composer"
                className="btn-press w-9 h-9 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-subtle"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[74vh] overflow-y-auto">
              {/* Kind selector */}
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['summary', 'Summary / Message'],
                    ['point', 'Note point'],
                    ['bookmark', 'Bookmark'],
                    ['word', 'Word study'],
                    ['crossref', 'Cross-reference']
                  ] as Array<[NoteKind, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setKind(id)}
                    className={`btn-press px-3.5 py-1.5 rounded-full text-xs font-medium border ${
                      kind === id
                        ? 'bg-primary text-primary-fg border-primary'
                        : 'bg-sheet text-muted border-rule/70 hover:text-ink'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Linked multi-verse chips */}
              {linkedVerses.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-muted">Linked verses ({linkedVerses.length})</p>
                  <div className="flex flex-wrap gap-1.5">
                    {linkedVerses.map(lv => (
                      <span
                        key={`${lv.bookId}-${lv.chapter}-${lv.verse}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-accent-soft text-accent text-xs font-medium"
                      >
                        {lv.reference}
                        {linkedVerses.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setLinkedVerses(prev =>
                                prev.filter(x => !(x.bookId === lv.bookId && x.chapter === lv.chapter && x.verse === lv.verse))
                              )
                            }
                            aria-label={`Remove ${lv.reference}`}
                            className="hover:text-ink"
                          >
                            <X size={11} />
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Title in user language */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-muted">
                    Title ({language.toUpperCase()} auto-generated)
                  </label>
                  <button
                    type="button"
                    onClick={regenerateTitle}
                    disabled={autoTitling}
                    className="text-xs font-medium text-accent hover:underline"
                  >
                    {autoTitling ? 'Updating…' : 'Refresh title'}
                  </button>
                </div>
                <input
                  type="text"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  style={{ fontFamily: resolveCssFont(fontFamily) }}
                  className="w-full h-11 px-3.5 rounded-xl bg-sheet border border-rule/70 text-base text-ink focus:border-accent"
                />
              </div>

              {/* Message / Summary Body with Fix Spelling (TE / EN) */}
              <div>
                <div className="flex items-center justify-between mb-1.5 gap-2">
                  <label className="text-xs font-medium text-muted">
                    Summary, main point, or preaching outline
                  </label>
                  <button
                    type="button"
                    onClick={handleProofread}
                    disabled={proofBusy}
                    className="btn-press h-7 px-3 rounded-full bg-pine-soft text-pine text-[11px] font-medium inline-flex items-center gap-1.5"
                  >
                    {proofBusy ? <Loader2 size={11} className="animate-spin" /> : <SpellCheck size={12} />}
                    Fix spelling (TE / EN)
                  </button>
                </div>
                <textarea
                  rows={6}
                  value={content}
                  onChange={e => setContent(e.target.value)}
                  placeholder="Write your summary, key lesson, sermon points, or prayer here…"
                  style={{ fontFamily: resolveCssFont(fontFamily) }}
                  className="w-full p-3.5 rounded-xl bg-sheet border border-rule/70 text-base text-ink placeholder:text-muted/70 focus:border-accent resize-y leading-relaxed"
                />
                {proofChanges.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {proofChanges.slice(0, 6).map((c, idx) => (
                      <span
                        key={`${c.from}-${idx}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-pine-soft text-pine text-[11px]"
                      >
                        <Check size={10} />
                        {c.from} → {c.to}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Highlight color & Hidden Cross-refs toggle */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted">Highlight</span>
                  {HIGHLIGHT_SWATCHES.map(sw => (
                    <button
                      key={sw.id}
                      type="button"
                      title={sw.label}
                      onClick={() => setHighlightColor(prev => (prev === sw.id ? undefined : sw.id))}
                      className={`w-6 h-6 rounded-full transition-transform ${
                        highlightColor === sw.id ? 'scale-110 ring-2 ring-ink/40 ring-offset-2 ring-offset-pure' : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: sw.dot }}
                    />
                  ))}
                </div>

                {noteDraft.crossRefs && noteDraft.crossRefs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setHideCrossRefs(h => !h)}
                    className="btn-press h-8 px-3 rounded-full bg-sheet border border-rule/70 text-xs font-medium text-muted hover:text-ink inline-flex items-center gap-1.5"
                  >
                    {hideCrossRefs ? <EyeOff size={12} /> : <Eye size={12} />}
                    {hideCrossRefs ? `Hide ${noteDraft.crossRefs.length} cross-refs` : `Show ${noteDraft.crossRefs.length} cross-refs`}
                  </button>
                )}
              </div>

              {/* Highlighted words + Font */}
              <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_170px] gap-3">
                <input
                  type="text"
                  value={selectedWordsText}
                  onChange={e => setSelectedWordsText(e.target.value)}
                  placeholder="Optional key words (comma-separated)"
                  className="h-9 px-3 rounded-xl bg-sheet border border-rule/70 text-xs text-ink placeholder:text-muted/70"
                />
                <select
                  value={fontFamily}
                  onChange={e => setFontFamily(e.target.value)}
                  aria-label="Note font"
                  className="h-9 px-3 rounded-xl bg-sheet border border-rule/70 text-xs text-ink"
                >
                  {EDITOR_FONTS.map(f => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-6 py-4 bg-sheet/50 border-t border-rule/60">
              <button
                type="button"
                onClick={clearNoteDraft}
                className="btn-press h-10 px-4 rounded-full text-sm font-medium text-muted hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-press h-10 px-6 rounded-full bg-primary text-primary-fg text-sm font-medium inline-flex items-center gap-2 disabled:opacity-60"
              >
                {saving && <Loader2 size={14} className="animate-spin" />}
                Save {kind === 'summary' ? 'summary' : 'note'}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
