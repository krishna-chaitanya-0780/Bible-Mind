import { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bookmark,
  NotebookPen,
  Trash2,
  ArrowUpRight,
  Plus,
  Download,
  Loader2,
  Search,
  RefreshCw,
  SpellCheck,
  Eye,
  EyeOff,
  Check,
  FileText
} from 'lucide-react';
import { api, NoteKind, NoteRecord, ProofreadChange } from '../../lib/api';
import { useApp } from '../../contexts/AppContext';
import { EDITOR_FONTS, resolveCssFont } from '../../lib/fonts';
import {
  exportNotesAsMarkdown,
  exportNotesAsPdf,
  exportNotesAsTxt,
  exportNotesAsWordDoc
} from '../../lib/exporters';

const FILTERS: Array<{ id: 'all' | NoteKind; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'summary', label: 'Summaries' },
  { id: 'bookmark', label: 'Bookmarks' },
  { id: 'point', label: 'Note points' },
  { id: 'word', label: 'Word notes' },
  { id: 'crossref', label: 'Cross-refs' }
];

export default function NotesView() {
  const { user, language, readerFont, notesVersion, bumpNotesVersion, jumpToVerse, openNoteDraft, notify } = useApp();

  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | NoteKind>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [fontFamily, setFontFamily] = useState(readerFont);
  const [saving, setSaving] = useState(false);
  const [titling, setTitling] = useState(false);
  const [proofBusy, setProofBusy] = useState(false);
  const [proofChanges, setProofChanges] = useState<ProofreadChange[]>([]);
  const [showHiddenRefs, setShowHiddenRefs] = useState(false);

  // Export menu
  const [exportOpen, setExportOpen] = useState<'none' | 'all' | 'current'>('none');
  const [includeCrossRefsInExport, setIncludeCrossRefsInExport] = useState(false);

  const loadNotes = useCallback(() => {
    setLoading(true);
    api
      .getNotes(filter === 'all' ? undefined : filter, query.trim() || undefined)
      .then(list => {
        setNotes(list);
        if (list.length > 0 && !list.some(n => n.id === selectedId)) {
          setSelectedId(list[0].id);
        } else if (list.length === 0) {
          setSelectedId(null);
        }
      })
      .catch(err => notify(err.message || 'Could not load notes', 'error'))
      .finally(() => setLoading(false));
  }, [filter, query, notesVersion, selectedId, notify]);

  useEffect(() => {
    loadNotes();
  }, [filter, notesVersion]);

  const activeNote = notes.find(n => n.id === selectedId) || null;

  useEffect(() => {
    setProofChanges([]);
    setShowHiddenRefs(false);
    setExportOpen('none');
    if (!activeNote) {
      setTitle('');
      setContent('');
      setFontFamily(readerFont);
      return;
    }
    setTitle(activeNote.title);
    setContent(activeNote.content);
    setFontFamily(activeNote.fontFamily || readerFont);
  }, [activeNote?.id]);

  const handleSave = async () => {
    if (!activeNote) return;
    setSaving(true);
    try {
      const updated = await api.updateNote(activeNote.id, {
        title: title.trim() || activeNote.reference,
        content,
        fontFamily
      });
      setNotes(prev => prev.map(n => (n.id === updated.id ? updated : n)));
      bumpNotesVersion();
      notify('Note saved');
    } catch (err: any) {
      notify(err.message || 'Could not save note', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleProofread = async () => {
    if (!content.trim() && !title.trim()) return;
    setProofBusy(true);
    try {
      const res = await api.proofreadNote({ text: content, title });
      const combined = [...(res.titleChanges || []), ...(res.changes || [])];
      setProofChanges(combined);
      if (res.titleCorrected !== undefined && res.titleCorrected !== title) setTitle(res.titleCorrected);
      if (res.corrected !== content) setContent(res.corrected);
      notify(combined.length === 0 ? 'Spelling already looks clean' : `Fixed ${combined.length} issue(s)`);
    } catch {
      notify('Could not check spelling', 'error');
    } finally {
      setProofBusy(false);
    }
  };

  const handleAutoTitle = async () => {
    if (!activeNote) return;
    setTitling(true);
    try {
      const res = await api.autoTitleNote({
        kind: activeNote.kind,
        reference: activeNote.reference,
        language,
        selectedWords: activeNote.selectedWords,
        originalWords: activeNote.originalWords,
        content
      });
      setTitle(res.title);
      notify(`Updated title (${language.toUpperCase()})`);
    } catch {
      notify('Could not auto-title note', 'error');
    } finally {
      setTitling(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteNote(id);
      setNotes(prev => prev.filter(n => n.id !== id));
      if (selectedId === id) setSelectedId(null);
      bumpNotesVersion();
      notify('Deleted note');
    } catch (err: any) {
      notify(err.message || 'Could not delete note', 'error');
    }
  };

  const runExport = (format: 'pdf' | 'doc' | 'txt' | 'md', target: 'current' | 'all') => {
    const dataset = target === 'current' && activeNote ? [{ ...activeNote, title, content }] : notes;
    if (dataset.length === 0) return;
    const label = target === 'current' && activeNote ? activeNote.title : 'bible_mind_notes';
    if (format === 'pdf') exportNotesAsPdf(dataset, includeCrossRefsInExport, label);
    else if (format === 'doc') exportNotesAsWordDoc(dataset, includeCrossRefsInExport, label);
    else if (format === 'txt') exportNotesAsTxt(dataset, includeCrossRefsInExport, label);
    else exportNotesAsMarkdown(dataset, includeCrossRefsInExport, label);
    setExportOpen('none');
    notify(`Exported ${format.toUpperCase()}`);
  };

  const ExportMenu = ({ scope }: { scope: 'current' | 'all' }) => (
    <motion.div
      initial={{ opacity: 0, y: 6, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 4, scale: 0.97 }}
      transition={{ duration: 0.14 }}
      className="absolute right-0 mt-2 w-60 bg-pure border border-rule/80 rounded-2xl shadow-book p-3 z-40 space-y-2"
    >
      <p className="text-[11px] font-medium text-muted px-1">
        Download {scope === 'current' ? 'this note' : `all notes (${notes.length})`}
      </p>
      <label className="flex items-center gap-2 px-1.5 py-1 text-xs text-ink cursor-pointer">
        <input
          type="checkbox"
          checked={includeCrossRefsInExport}
          onChange={e => setIncludeCrossRefsInExport(e.target.checked)}
          className="accent-accent rounded"
        />
        Include hidden cross-references
      </label>
      <div className="pt-1 space-y-1">
        {(
          [
            ['pdf', 'PDF (Print A4 · Telugu/Hebrew)'],
            ['doc', 'Word Document (.doc)'],
            ['txt', 'Notepad Text (.txt)'],
            ['md', 'Markdown (.md)']
          ] as const
        ).map(([fmt, label]) => (
          <button
            key={fmt}
            onClick={() => runExport(fmt, scope)}
            className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium text-ink hover:bg-sheet transition-colors"
          >
            {label}
          </button>
        ))}
      </div>
    </motion.div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-rule/60">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl font-medium tracking-[-0.02em] text-ink">
            Study <span className="italic font-normal text-muted">notes</span>
          </h1>
          <p className="mt-2 text-sm text-muted">
            {user
              ? `Synced to ${user.email}. Download any summary as PDF, Word, Notepad, or Markdown.`
              : 'Saved on this device. Sign in on Profile to sync securely across sessions.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {notes.length > 0 && (
            <div className="relative">
              <button
                onClick={() => setExportOpen(o => (o === 'all' ? 'none' : 'all'))}
                className="btn-press h-10 px-4 rounded-full bg-pure border border-rule/70 text-sm font-medium text-ink inline-flex items-center gap-2 hover:bg-subtle"
              >
                <Download size={15} />
                Download all
              </button>
              <AnimatePresence>{exportOpen === 'all' && <ExportMenu scope="all" />}</AnimatePresence>
            </div>
          )}
          <button
            onClick={() =>
              openNoteDraft({
                kind: 'summary',
                bookId: 1,
                chapter: 1,
                verse: 1,
                reference: 'Genesis 1:1',
                linkedVerses: [{ bookId: 1, chapter: 1, verse: 1, reference: 'Genesis 1:1' }]
              })
            }
            className="btn-press h-10 px-5 rounded-full bg-primary text-primary-fg text-sm font-medium inline-flex items-center gap-2"
          >
            <Plus size={15} />
            New summary
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-5">
        <div className="flex items-center gap-2 overflow-x-auto hide-scrollbar">
          {FILTERS.map(f => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`btn-press shrink-0 h-9 px-4 rounded-full text-xs font-medium border ${
                filter === f.id ? 'bg-primary text-primary-fg border-primary' : 'bg-pure text-muted border-rule/70 hover:text-ink'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={e => {
            e.preventDefault();
            loadNotes();
          }}
          className="relative w-full sm:w-64"
        >
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search summaries & words…"
            className="w-full h-9 pl-9 pr-3 rounded-full bg-pure border border-rule/70 text-xs text-ink placeholder:text-muted focus:border-accent"
          />
        </form>
      </div>

      {loading && (
        <div className="py-20 flex items-center justify-center gap-2 text-sm text-muted">
          <Loader2 size={18} className="animate-spin" />
          <span>Loading notes…</span>
        </div>
      )}

      {!loading && notes.length === 0 && (
        <div className="py-20 px-6 text-center rounded-3xl bg-pure shadow-soft">
          <NotebookPen size={28} className="mx-auto text-muted mb-3" />
          <h2 className="font-display text-2xl text-ink mb-2">Your journal is quiet</h2>
          <p className="text-sm text-muted max-w-md mx-auto">
            In the Bible tab, select one or many verses across any chapters, highlight them, and click Summary to write neatly organized messages with hidden cross-references.
          </p>
        </div>
      )}

      {!loading && notes.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-[290px_minmax(0,1fr)] gap-6 items-start">
          {/* Note List */}
          <div className="bg-pure rounded-2xl p-2 space-y-1 max-h-[700px] overflow-y-auto shadow-soft">
            {notes.map(n => {
              const active = n.id === selectedId;
              return (
                <button
                  key={n.id}
                  onClick={() => setSelectedId(n.id)}
                  className={`w-full text-left p-3 rounded-xl transition-colors ${
                    active ? 'bg-sheet' : 'hover:bg-sheet/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1 font-medium text-accent truncate">
                      {n.kind === 'bookmark' && <Bookmark size={11} fill="currentColor" />}
                      {n.kind === 'summary' && <FileText size={11} />}
                      {n.reference}
                    </span>
                    <span className="uppercase shrink-0">{n.kind}</span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-ink line-clamp-1">{n.title}</p>
                  {n.content && <p className="mt-0.5 text-xs text-muted line-clamp-2">{n.content}</p>}
                </button>
              );
            })}
          </div>

          {/* Aligned Dual-Pane Journal */}
          {activeNote && (
            <div className="bg-pure rounded-3xl shadow-book overflow-hidden">
              <div className="px-5 sm:px-6 min-h-14 py-2.5 border-b border-rule/60 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-mono text-muted">
                    {new Date(activeNote.updatedAt).toLocaleDateString()}
                  </span>
                  <span className="text-muted/40">·</span>
                  <button
                    onClick={() => jumpToVerse(activeNote.bookId, activeNote.chapter, activeNote.verse)}
                    className="text-xs font-medium text-accent inline-flex items-center gap-1 hover:underline truncate"
                  >
                    {activeNote.reference}
                    <ArrowUpRight size={12} />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={handleProofread}
                    disabled={proofBusy}
                    className="btn-press h-8 px-3 rounded-full bg-pine-soft text-pine text-xs font-medium inline-flex items-center gap-1"
                  >
                    {proofBusy ? <Loader2 size={11} className="animate-spin" /> : <SpellCheck size={12} />}
                    Fix spelling
                  </button>
                  <select
                    aria-label="Note font"
                    value={fontFamily}
                    onChange={e => setFontFamily(e.target.value)}
                    className="h-8 px-2.5 rounded-full bg-sheet text-xs text-ink"
                  >
                    {EDITOR_FONTS.map(f => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                  <div className="relative">
                    <button
                      onClick={() => setExportOpen(o => (o === 'current' ? 'none' : 'current'))}
                      className="btn-press h-8 px-3 rounded-full bg-sheet text-xs font-medium text-ink inline-flex items-center gap-1"
                    >
                      <Download size={12} />
                      Download
                    </button>
                    <AnimatePresence>{exportOpen === 'current' && <ExportMenu scope="current" />}</AnimatePresence>
                  </div>
                  <button
                    onClick={handleSave}
                    disabled={saving}
                    className="btn-press h-8 px-4 rounded-full bg-primary text-primary-fg text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    {saving && <Loader2 size={12} className="animate-spin" />}
                    Save
                  </button>
                  <button
                    onClick={() => handleDelete(activeNote.id)}
                    aria-label="Delete note"
                    className="btn-press w-8 h-8 rounded-full flex items-center justify-center text-muted hover:text-danger hover:bg-subtle"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 min-h-[540px]">
                {/* Left: Clean Editor Pane */}
                <div className="p-6 sm:p-8 flex flex-col gap-4 bg-pure">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-3 py-1 rounded-full bg-sheet text-[11px] font-medium text-ink">
                      Editor
                    </span>
                    <button
                      onClick={handleAutoTitle}
                      disabled={titling}
                      className="text-[11px] font-medium text-muted hover:text-accent inline-flex items-center gap-1"
                    >
                      <RefreshCw size={11} className={titling ? 'animate-spin' : ''} />
                      Auto-title ({language.toUpperCase()})
                    </button>
                  </div>

                  <input
                    type="text"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    style={{ fontFamily: resolveCssFont(fontFamily) }}
                    className="w-full text-2xl font-medium text-ink bg-transparent focus:outline-none"
                    placeholder="Summary title…"
                  />

                  {proofChanges.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {proofChanges.slice(0, 6).map((c, idx) => (
                        <span key={`${c.from}-${idx}`} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-pine-soft text-pine text-[11px]">
                          <Check size={10} />
                          {c.from} → {c.to}
                        </span>
                      ))}
                    </div>
                  )}

                  <textarea
                    value={content}
                    onChange={e => setContent(e.target.value)}
                    style={{ fontFamily: resolveCssFont(fontFamily) }}
                    placeholder="Write your cleanly aligned summary, message outline, or reflection here…"
                    className="flex-1 min-h-[360px] w-full resize-none bg-transparent text-[16.5px] leading-[1.85] text-ink placeholder:text-muted/60 focus:outline-none"
                  />
                </div>

                {/* Right: Whisper-Tinted Companion Pane with Hidden Cross-References */}
                <div className="p-6 sm:p-8 bg-companion space-y-6">
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 rounded-full bg-pure text-[11px] font-medium text-pine shadow-soft">
                      Scripture & references
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-accent-soft text-[11px] font-medium text-accent capitalize">
                      {activeNote.kind}
                    </span>
                  </div>

                  {/* Multi-verse linked passages */}
                  {activeNote.linkedVerses && activeNote.linkedVerses.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-medium text-muted">
                        Selected verses ({activeNote.linkedVerses.length})
                      </p>
                      {activeNote.linkedVerses.map(lv => (
                        <button
                          key={`${lv.bookId}-${lv.chapter}-${lv.verse}`}
                          onClick={() => jumpToVerse(lv.bookId, lv.chapter, lv.verse)}
                          className="w-full text-left p-3 rounded-xl bg-pure hover:bg-subtle/40 transition-colors shadow-soft"
                        >
                          <div className="flex items-center justify-between text-xs font-medium text-accent">
                            <span>{lv.reference}</span>
                            <ArrowUpRight size={12} />
                          </div>
                          {lv.text && (
                            <p className="mt-1 text-xs text-muted line-clamp-3 font-scripture leading-relaxed">
                              {lv.text}
                            </p>
                          )}
                        </button>
                      ))}
                    </div>
                  )}

                  {activeNote.selectedWords.length > 0 && (
                    <div>
                      <p className="text-[11px] font-medium text-muted mb-2">Highlighted words</p>
                      <div className="flex flex-wrap gap-1.5">
                        {activeNote.selectedWords.map((w, i) => (
                          <span key={`${w}-${i}`} className="px-2.5 py-1 rounded-full bg-pure text-xs font-medium text-ink shadow-soft">
                            {w}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeNote.originalWords.length > 0 && (
                    <div className="space-y-2.5">
                      <p className="text-[11px] font-medium text-muted">Original language</p>
                      {activeNote.originalWords.map((w, i) => (
                        <div key={`${w.word}-${i}`} className="rounded-xl bg-pure p-3.5 shadow-soft">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-xl text-ink font-scripture">{w.word}</span>
                            {w.strongsNumber && <span className="font-mono text-[11px] text-accent">{w.strongsNumber}</span>}
                          </div>
                          {(w.translatedMeaning || w.meaning) && (
                            <p className="mt-1 text-sm text-ink">{w.translatedMeaning || w.meaning}</p>
                          )}
                          {w.occurrences ? (
                            <p className="mt-1 text-[11px] font-mono text-muted">{w.occurrences} occurrences in Scripture</p>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Collapsible Hidden Cross-References */}
                  {activeNote.crossRefs.length > 0 && (
                    <div className="space-y-2">
                      <button
                        onClick={() => setShowHiddenRefs(s => !s)}
                        className="btn-press h-8 px-3 rounded-full bg-pure text-xs font-medium text-pine inline-flex items-center gap-1.5 shadow-soft"
                      >
                        {showHiddenRefs ? <EyeOff size={12} /> : <Eye size={12} />}
                        {showHiddenRefs
                          ? `Hide ${activeNote.crossRefs.length} cross-references`
                          : `Show ${activeNote.crossRefs.length} hidden cross-references`}
                      </button>

                      <AnimatePresence>
                        {showHiddenRefs && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="space-y-2 overflow-hidden pt-1"
                          >
                            {activeNote.crossRefs.map(cr => (
                              <button
                                key={cr.reference}
                                onClick={() => jumpToVerse(cr.bookId, cr.chapter, cr.verse)}
                                className="w-full text-left p-3 rounded-xl bg-pure shadow-soft hover:bg-subtle/40 transition-colors"
                              >
                                <div className="flex items-center justify-between text-xs font-medium text-pine">
                                  <span>{cr.reference}</span>
                                  <ArrowUpRight size={12} />
                                </div>
                                {cr.preview && <p className="mt-1 text-xs text-muted line-clamp-2 font-scripture">{cr.preview}</p>}
                              </button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
