import { useEffect, useState, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  Download,
  Share2,
  Link2,
  Upload,
  Check,
  Copy,
  Trash2,
  Loader2,
  ExternalLink,
  RefreshCw,
  Wand2
} from 'lucide-react';
import { api, DiscoveredPhoto, GalleryItem, GalleryPreset, mediaUrl, SharedCard } from '../../lib/api';
import { useApp } from '../../contexts/AppContext';
import { EDITOR_FONTS, resolveCanvasFont } from '../../lib/fonts';

type AspectKey = '4:5' | '1:1' | '9:16' | '16:9';
type StylePreset = 'glass' | 'editorial' | 'framed';

const ASPECT_SPECS: Record<AspectKey, { label: string; w: number; h: number }> = {
  '4:5': { label: '4:5 Post', w: 1080, h: 1350 },
  '1:1': { label: '1:1 Square', w: 1080, h: 1080 },
  '9:16': { label: '9:16 Story', w: 1080, h: 1920 },
  '16:9': { label: '16:9 Wide', w: 1600, h: 900 }
};

const TEXT_COLORS = [
  { label: 'White', value: '#FFFFFF' },
  { label: 'Warm Paper', value: '#F5EFE2' },
  { label: 'Ink Charcoal', value: '#1F232B' },
  { label: 'Soft Brass', value: '#E4C37A' }
];

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const test = `${current} ${words[i]}`;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

export default function GalleryView() {
  const { galleryEditorItem, clearGalleryEditor, language, notify } = useApp();

  const [savedItems, setSavedItems] = useState<GalleryItem[]>([]);
  const [libraryItems, setLibraryItems] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState<'all' | 'saved' | 'library'>('all');
  const [uploading, setUploading] = useState(false);

  // Verse-to-Reality Scene Presets & Online Minimal Discovery (SearXNG / Wikimedia)
  const [scenePresets, setScenePresets] = useState<GalleryPreset[]>([]);
  const [selectedPresetId, setSelectedPresetId] = useState('golden-shore');
  const [aiRef, setAiRef] = useState('Psalm 23:2');
  const [aiVerseText, setAiVerseText] = useState('He leadeth me beside the still waters.');
  const [aiMood, setAiMood] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [discoverQ, setDiscoverQ] = useState('sunrise mountain mist');
  const [discovered, setDiscovered] = useState<DiscoveredPhoto[]>([]);
  const [discoverLoading, setDiscoverLoading] = useState(false);
  const [autoIntervalMin, setAutoIntervalMin] = useState<0 | 5 | 10>(0);

  // Studio Editor state
  const [activeItem, setActiveItem] = useState<GalleryItem | null>(null);
  const [verseText, setVerseText] = useState('');
  const [reference, setReference] = useState('');
  const [caption, setCaption] = useState('');
  const [preset, setPreset] = useState<StylePreset>('glass');
  const [aspect, setAspect] = useState<AspectKey>('4:5');
  const [fontId, setFontId] = useState(language === 'te' ? 'Noto Serif Telugu' : 'Newsreader');
  const [fontSize, setFontSize] = useState(50);
  const [lineHeight, setLineHeight] = useState(1.42);
  const [textAlign, setTextAlign] = useState<'center' | 'left'>('center');
  const [textColor, setTextColor] = useState('#FFFFFF');
  const [scrimOpacity, setScrimOpacity] = useState(0.42);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(105);
  const [saturation, setSaturation] = useState(100);
  const [blurPx, setBlurPx] = useState(0);
  const [posX, setPosX] = useState(0.5);
  const [posY, setPosY] = useState(0.52);

  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null);
  const [imgError, setImgError] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [sharedResult, setSharedResult] = useState<SharedCard | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const draggingRef = useRef(false);

  const loadGallery = useCallback(() => {
    setLoading(true);
    api
      .getGalleryItems()
      .then(res => {
        setSavedItems(res.saved || []);
        setLibraryItems(res.library || []);
      })
      .catch(err => notify(err.message || 'Could not load gallery', 'error'))
      .finally(() => setLoading(false));
  }, [notify]);

  const fetchMinimalOnline = useCallback(async (qOverride?: string) => {
    setDiscoverLoading(true);
    try {
      const q = (qOverride ?? discoverQ).trim();
      const list = await api.discoverGalleryPhotos(q);
      setDiscovered(list);
    } catch {}
    finally {
      setDiscoverLoading(false);
    }
  }, [discoverQ]);

  useEffect(() => {
    loadGallery();
    api.getGalleryPresets().then(list => {
      setScenePresets(list);
      if (list[0]) setSelectedPresetId(list[0].id);
    }).catch(() => {});
    fetchMinimalOnline('sunrise mountain mist');
  }, [loadGallery]);

  useEffect(() => {
    if (autoIntervalMin === 0) return;
    const ms = autoIntervalMin * 60 * 1000;
    const t = window.setInterval(() => {
      fetchMinimalOnline('');
    }, ms);
    return () => window.clearInterval(t);
  }, [autoIntervalMin, fetchMinimalOnline]);

  const handleGenerateScene = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiRef.trim() || !aiVerseText.trim()) return;
    setAiBusy(true);
    try {
      const created = await api.visualizeVerse({
        bookId: 19,
        chapter: 23,
        verse: 2,
        reference: aiRef.trim(),
        verseText: aiVerseText.trim(),
        language,
        moodPrompt: aiMood.trim() || undefined,
        presetId: selectedPresetId
      });
      setSavedItems(prev => [created, ...prev]);
      openEditor(created);
      notify(
        created.engine === 'pollinations-flux'
          ? 'Generated with free FLUX cloud model'
          : 'Matched clean photo (FLUX busy — tap retry if needed)'
      );
    } catch (err: any) {
      notify(err.message || 'Could not generate scene', 'error');
    } finally {
      setAiBusy(false);
    }
  };

  const openEditor = useCallback(
    (item: GalleryItem) => {
      setActiveItem(item);
      setVerseText(
        item.verseText ||
          (item.reference === 'Philippians 4:13'
            ? 'I can do all things through Christ which strengtheneth me.'
            : item.reference === 'Psalm 23:1' || item.reference === 'Psalm 23:4'
            ? 'The LORD is my shepherd; I shall not want.'
            : 'Be still, and know that I am God.')
      );
      setReference(item.reference || 'Scripture');
      setCaption(`${item.reference}`);
      setFontId(item.language === 'te' || /[\u0C00-\u0C7F]/.test(item.verseText) ? 'Noto Serif Telugu' : 'Newsreader');
      setPosX(0.5);
      setPosY(0.52);
      setSharedResult(null);
      setCopiedLink(false);
    },
    []
  );

  // Respect handoff from Bible tab's "Turn into image"
  useEffect(() => {
    if (galleryEditorItem) {
      openEditor(galleryEditorItem);
      clearGalleryEditor();
    }
  }, [galleryEditorItem, openEditor, clearGalleryEditor]);

  // Load CORS-clean HTMLImageElement for canvas rendering
  useEffect(() => {
    if (!activeItem) {
      setLoadedImg(null);
      return;
    }
    setImgError(false);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => setLoadedImg(img);
    img.onerror = () => setImgError(true);
    img.src = mediaUrl(activeItem.imageUrl);
  }, [activeItem]);

  // Render high-DPI realistic canvas preview
  const drawCanvas = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || !loadedImg) return;
    const spec = ASPECT_SPECS[aspect];
    canvas.width = spec.w;
    canvas.height = spec.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    await document.fonts?.ready?.catch(() => {});

    // Fill background
    ctx.clearRect(0, 0, spec.w, spec.h);
    ctx.fillStyle = '#F3F0EA';
    ctx.fillRect(0, 0, spec.w, spec.h);

    const isFramed = preset === 'framed';
    const pad = isFramed ? Math.round(spec.w * 0.065) : 0;
    const imgAreaX = pad;
    const imgAreaY = pad;
    const imgAreaW = spec.w - pad * 2;
    const imgAreaH = isFramed ? spec.h - pad * 2 - Math.round(spec.h * 0.16) : spec.h;

    // Draw photo with object-cover + realism filters
    ctx.save();
    ctx.beginPath();
    ctx.rect(imgAreaX, imgAreaY, imgAreaW, imgAreaH);
    ctx.clip();

    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) blur(${blurPx}px)`;
    const scale = Math.max(imgAreaW / loadedImg.naturalWidth, imgAreaH / loadedImg.naturalHeight);
    const dw = loadedImg.naturalWidth * scale;
    const dh = loadedImg.naturalHeight * scale;
    const dx = imgAreaX + (imgAreaW - dw) / 2;
    const dy = imgAreaY + (imgAreaH - dh) / 2;
    ctx.drawImage(loadedImg, dx, dy, dw, dh);
    ctx.filter = 'none';

    // Scrim / vignette
    if (preset !== 'framed') {
      const vg = ctx.createRadialGradient(
        spec.w / 2,
        spec.h / 2,
        spec.w * 0.22,
        spec.w / 2,
        spec.h / 2,
        Math.max(spec.w, spec.h) * 0.72
      );
      vg.addColorStop(0, `rgba(16, 15, 13, ${scrimOpacity * 0.35})`);
      vg.addColorStop(1, `rgba(16, 15, 13, ${Math.min(scrimOpacity * 1.15, 0.85)})`);
      ctx.fillStyle = vg;
      ctx.fillRect(imgAreaX, imgAreaY, imgAreaW, imgAreaH);
    }
    ctx.restore();

    const fontFam = resolveCanvasFont(fontId);

    if (preset === 'framed') {
      // Fine gallery matte typography below photo
      ctx.fillStyle = '#1F232B';
      ctx.textAlign = 'center';
      ctx.font = `500 ${Math.round(fontSize * 0.68)}px ${fontFam}`;
      const lines = wrapLines(ctx, verseText.trim() || 'Scripture', spec.w - pad * 3).slice(0, 4);
      const startY = imgAreaY + imgAreaH + Math.round(spec.h * 0.055);
      lines.forEach((line, i) => {
        ctx.fillText(line, spec.w / 2, startY + i * Math.round(fontSize * 0.68 * lineHeight));
      });
      ctx.fillStyle = '#C25E55';
      ctx.font = `500 ${Math.round(fontSize * 0.4)}px "Instrument Sans", sans-serif`;
      ctx.fillText(reference.toUpperCase(), spec.w / 2, spec.h - pad * 0.7);
      return;
    }

    const boxMaxW = Math.round(spec.w * 0.78);
    ctx.font = `500 ${fontSize}px ${fontFam}`;
    const lines = wrapLines(ctx, verseText.trim() || 'Scripture', boxMaxW - (preset === 'glass' ? 88 : 0));
    const linePx = Math.round(fontSize * lineHeight);
    const refPx = Math.max(Math.round(fontSize * 0.56), 24);
    const contentH = lines.length * linePx + refPx + 42;
    const cx = posX * spec.w;
    const cy = posY * spec.h;

    if (preset === 'glass') {
      // Frosted glass card preset (inspired directly by uploaded image #6 Matthew 6:33 card!)
      const cardW = boxMaxW;
      const cardH = Math.max(contentH + 88, 260);
      const rx = Math.min(Math.max(cx - cardW / 2, 32), spec.w - cardW - 32);
      const ry = Math.min(Math.max(cy - cardH / 2, 32), spec.h - cardH - 32);

      // Draw translucent blurred copy underneath card
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(rx, ry, cardW, cardH, 36);
      ctx.clip();
      ctx.filter = `blur(24px) brightness(${Math.max(brightness - 18, 55)}%) saturate(120%)`;
      ctx.drawImage(loadedImg, dx, dy, dw, dh);
      ctx.filter = 'none';
      ctx.fillStyle = `rgba(28, 30, 38, ${Math.min(scrimOpacity + 0.08, 0.72)})`;
      ctx.fillRect(rx, ry, cardW, cardH);
      ctx.restore();

      // Subtle hairline frosted border
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(rx, ry, cardW, cardH, 36);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      const innerX = textAlign === 'center' ? rx + cardW / 2 : rx + 48;
      ctx.textAlign = textAlign;
      ctx.fillStyle = textColor;
      ctx.font = `600 ${refPx}px "Instrument Sans", "Noto Sans Telugu", sans-serif`;
      ctx.fillText(reference, innerX, ry + 66);

      ctx.font = `400 ${fontSize}px ${fontFam}`;
      const textTop = ry + 66 + refPx + 24;
      lines.forEach((line, i) => {
        ctx.fillText(line, innerX, textTop + i * linePx);
      });
    } else {
      // Editorial classic floating serif typography
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = textColor;
      ctx.textAlign = textAlign;
      const anchorX = textAlign === 'center' ? cx : Math.max(cx - boxMaxW / 2, 72);
      const topY = cy - contentH / 2 + fontSize;
      ctx.font = `500 ${fontSize}px ${fontFam}`;
      lines.forEach((line, i) => {
        ctx.fillText(line, anchorX, topY + i * linePx);
      });
      ctx.font = `500 ${refPx}px "Instrument Sans", "Noto Sans Telugu", sans-serif`;
      ctx.fillText(`— ${reference}`, anchorX, topY + lines.length * linePx + 26);
      ctx.restore();
    }
  }, [loadedImg, aspect, preset, fontId, fontSize, lineHeight, textAlign, textColor, scrimOpacity, brightness, contrast, saturation, blurPx, posX, posY, verseText, reference]);

  useEffect(() => {
    drawCanvas();
  }, [drawCanvas]);

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>, start: boolean) => {
    if (preset === 'framed') return;
    if (start) {
      draggingRef.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (!draggingRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0.15), 0.85);
    const ny = Math.min(Math.max((e.clientY - rect.top) / rect.height, 0.15), 0.85);
    setPosX(nx);
    setPosY(ny);
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.download = `${reference.replace(/[^a-z0-9]+/gi, '_') || 'verse'}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
    notify('Downloaded PNG');
  };

  const handleCreateShareLink = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setSharing(true);
    try {
      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      const card = await api.createShareCard({
        imageDataUrl: dataUrl,
        reference,
        verseText,
        language,
        caption: caption || reference,
        fontFamily: fontId,
        aspectRatio: aspect
      });
      setSharedResult(card);
      notify('Public share link created');
    } catch (err: any) {
      notify(err.message || 'Could not create share link', 'error');
    } finally {
      setSharing(false);
    }
  };

  const fullShareUrl = sharedResult
    ? `${window.location.origin}${sharedResult.sharePath || `/?share=${sharedResult.id}`}`
    : '';

  const handleNativeShare = async () => {
    const urlToShare = fullShareUrl || window.location.origin;
    const shareText = `"${verseText}" — ${reference}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: reference, text: shareText, url: urlToShare });
        return;
      } catch {}
    }
    navigator.clipboard?.writeText(`${shareText}\n${urlToShare}`);
    notify('Copied verse & link');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      notify('Please pick an image smaller than 6 MB', 'error');
      return;
    }
    setUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const uploaded = await api.uploadGalleryPhoto({
          imageDataUrl: String(reader.result),
          reference: file.name.replace(/\.[^.]+$/, ''),
          verseText: '',
          language
        });
        setSavedItems(prev => [uploaded, ...prev]);
        openEditor(uploaded);
        notify('Photo uploaded to Gallery');
      } catch (err: any) {
        notify(err.message || 'Upload failed', 'error');
      } finally {
        setUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteSaved = async (id: string) => {
    try {
      await api.deleteGalleryItem(id);
      setSavedItems(prev => prev.filter(i => i.id !== id));
      notify('Removed from Gallery');
    } catch (err: any) {
      notify(err.message || 'Could not remove item', 'error');
    }
  };

  // ---------- Realistic Verse Photo Studio ----------
  if (activeItem) {
    const shareMsg = encodeURIComponent(`"${verseText}" — ${reference}${fullShareUrl ? `\n${fullShareUrl}` : ''}`);
    return (
      <div className="min-h-[calc(100vh-4rem)] px-4 sm:px-8 py-6 max-w-7xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <button
            onClick={() => setActiveItem(null)}
            className="btn-press h-10 px-4 rounded-full bg-pure border border-rule text-sm font-medium text-ink inline-flex items-center gap-2 hover:bg-subtle"
          >
            <ArrowLeft size={16} />
            Back to gallery
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleDownload}
              className="btn-press h-10 px-4 rounded-full bg-pure border border-rule text-sm font-medium text-ink inline-flex items-center gap-2 hover:bg-subtle"
            >
              <Download size={15} />
              Download PNG
            </button>
            <button
              onClick={handleCreateShareLink}
              disabled={sharing || !loadedImg}
              className="btn-press h-10 px-5 rounded-full bg-primary text-primary-fg text-sm font-medium inline-flex items-center gap-2 disabled:opacity-60"
            >
              {sharing ? <Loader2 size={15} className="animate-spin" /> : <Link2 size={15} />}
              Create share link
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-8 items-start">
          {/* Live Canvas Preview */}
          <div className="flex flex-col items-center">
            <div className="w-full max-w-[560px] rounded-2xl overflow-hidden border border-rule bg-pure shadow-book p-3">
              {imgError ? (
                <div className="aspect-[4/5] flex items-center justify-center text-sm text-danger">
                  Image could not be loaded.
                </div>
              ) : !loadedImg ? (
                <div className="aspect-[4/5] flex items-center justify-center gap-2 text-sm text-muted">
                  <Loader2 size={18} className="animate-spin" />
                  <span>Loading canvas…</span>
                </div>
              ) : (
                <canvas
                  ref={canvasRef}
                  onPointerDown={e => handleCanvasPointer(e, true)}
                  onPointerMove={e => handleCanvasPointer(e, false)}
                  onPointerUp={() => {
                    draggingRef.current = false;
                  }}
                  className={`w-full h-auto rounded-xl block ${preset === 'framed' ? '' : 'cursor-move touch-none'}`}
                />
              )}
            </div>
            {preset !== 'framed' && (
              <p className="mt-3 text-xs text-muted">Drag directly on the image to reposition the verse card.</p>
            )}

            {/* Generated Public Share Link & Social Buttons */}
            {sharedResult && (
              <div className="mt-5 w-full max-w-[560px] rounded-2xl bg-pure border border-rule p-4 space-y-3 shadow-soft">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-pine">Public link ready — anyone can view</span>
                  <a
                    href={fullShareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium text-accent inline-flex items-center gap-1 hover:underline"
                  >
                    Open preview <ExternalLink size={12} />
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={fullShareUrl}
                    className="flex-1 h-9 px-3 rounded-lg bg-sheet border border-rule text-xs font-mono text-ink"
                  />
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText(fullShareUrl);
                      setCopiedLink(true);
                      notify('Share link copied');
                      window.setTimeout(() => setCopiedLink(false), 2000);
                    }}
                    className="btn-press h-9 px-3 rounded-lg bg-primary text-primary-fg text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    {copiedLink ? <Check size={13} /> : <Copy size={13} />}
                    {copiedLink ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    onClick={handleNativeShare}
                    className="btn-press h-8 px-3 rounded-full bg-sheet border border-rule text-xs font-medium inline-flex items-center gap-1.5 hover:bg-subtle"
                  >
                    <Share2 size={12} /> Share
                  </button>
                  <a
                    href={`https://wa.me/?text=${shareMsg}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-press h-8 px-3 rounded-full bg-sheet border border-rule text-xs font-medium inline-flex items-center hover:bg-subtle"
                  >
                    WhatsApp
                  </a>
                  <a
                    href={`https://twitter.com/intent/tweet?text=${shareMsg}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-press h-8 px-3 rounded-full bg-sheet border border-rule text-xs font-medium inline-flex items-center hover:bg-subtle"
                  >
                    X / Twitter
                  </a>
                  <a
                    href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(fullShareUrl)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-press h-8 px-3 rounded-full bg-sheet border border-rule text-xs font-medium inline-flex items-center hover:bg-subtle"
                  >
                    Facebook
                  </a>
                  <a
                    href={`https://t.me/share/url?url=${encodeURIComponent(fullShareUrl)}&text=${encodeURIComponent(verseText)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-press h-8 px-3 rounded-full bg-sheet border border-rule text-xs font-medium inline-flex items-center hover:bg-subtle"
                  >
                    Telegram
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Minimal Editor Controls Panel */}
          <div className="rounded-2xl bg-pure border border-rule p-5 space-y-5 shadow-soft">
            {/* Style Preset */}
            <div>
              <p className="text-xs font-medium text-muted mb-2">Style preset</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['glass', 'Frosted glass'],
                    ['editorial', 'Editorial'],
                    ['framed', 'Framed print']
                  ] as Array<[StylePreset, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setPreset(id)}
                    className={`btn-press py-2 rounded-xl text-xs font-medium border ${
                      preset === id
                        ? 'bg-primary text-primary-fg border-primary'
                        : 'bg-sheet text-muted border-rule hover:text-ink'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Aspect Ratio */}
            <div>
              <p className="text-xs font-medium text-muted mb-2">Canvas size</p>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(ASPECT_SPECS) as AspectKey[]).map(key => (
                  <button
                    key={key}
                    onClick={() => setAspect(key)}
                    className={`btn-press py-2 rounded-xl text-xs font-medium border ${
                      aspect === key
                        ? 'bg-accent-soft text-accent border-accent/40'
                        : 'bg-sheet text-muted border-rule hover:text-ink'
                    }`}
                  >
                    {ASPECT_SPECS[key].label}
                  </button>
                ))}
              </div>
            </div>

            {/* Verse & Reference text */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Verse text</label>
                <textarea
                  rows={3}
                  value={verseText}
                  onChange={e => setVerseText(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-sheet border border-rule text-sm text-ink focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Reference</label>
                <input
                  type="text"
                  value={reference}
                  onChange={e => setReference(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl bg-sheet border border-rule text-sm text-ink focus:border-accent"
                />
              </div>
            </div>

            {/* Typography */}
            <div className="space-y-3 pt-4 border-t border-rule/80">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Font</label>
                <select
                  value={fontId}
                  onChange={e => setFontId(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl bg-sheet border border-rule text-sm text-ink truncate"
                >
                  {EDITOR_FONTS.map(f => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs text-muted">
                  Size ({fontSize}px)
                  <input
                    type="range"
                    min={26}
                    max={88}
                    value={fontSize}
                    onChange={e => setFontSize(Number(e.target.value))}
                    className="w-full mt-1 accent-accent"
                  />
                </label>
                <label className="text-xs text-muted">
                  Line spacing ({lineHeight.toFixed(2)})
                  <input
                    type="range"
                    min={1.15}
                    max={2}
                    step={0.05}
                    value={lineHeight}
                    onChange={e => setLineHeight(Number(e.target.value))}
                    className="w-full mt-1 accent-accent"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {TEXT_COLORS.map(c => (
                    <button
                      key={c.value}
                      title={c.label}
                      onClick={() => setTextColor(c.value)}
                      className={`w-7 h-7 rounded-full border-2 ${
                        textColor === c.value ? 'border-accent scale-110' : 'border-rule'
                      }`}
                      style={{ backgroundColor: c.value }}
                    />
                  ))}
                </div>
                <div className="flex gap-1">
                  {(['left', 'center'] as const).map(al => (
                    <button
                      key={al}
                      onClick={() => setTextAlign(al)}
                      className={`px-3 py-1 rounded-lg text-xs font-medium border ${
                        textAlign === al ? 'bg-primary text-primary-fg border-primary' : 'bg-sheet text-muted border-rule'
                      }`}
                    >
                      {al === 'left' ? 'Left' : 'Center'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Photo Realism Controls */}
            <div className="space-y-2.5 pt-4 border-t border-rule/80">
              <p className="text-xs font-medium text-muted">Image finish</p>
              <label className="block text-xs text-muted">
                Card / scrim shade ({Math.round(scrimOpacity * 100)}%)
                <input type="range" min={0} max={0.8} step={0.02} value={scrimOpacity} onChange={e => setScrimOpacity(Number(e.target.value))} className="w-full accent-accent" />
              </label>
              <label className="block text-xs text-muted">
                Brightness ({brightness}%)
                <input type="range" min={60} max={140} value={brightness} onChange={e => setBrightness(Number(e.target.value))} className="w-full accent-accent" />
              </label>
              <label className="block text-xs text-muted">
                Contrast ({contrast}%)
                <input type="range" min={75} max={150} value={contrast} onChange={e => setContrast(Number(e.target.value))} className="w-full accent-accent" />
              </label>
              <label className="block text-xs text-muted">
                Saturation ({saturation}%)
                <input type="range" min={0} max={160} value={saturation} onChange={e => setSaturation(Number(e.target.value))} className="w-full accent-accent" />
              </label>
              <label className="block text-xs text-muted">
                Background blur ({blurPx}px)
                <input type="range" min={0} max={14} value={blurPx} onChange={e => setBlurPx(Number(e.target.value))} className="w-full accent-accent" />
              </label>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------- Gallery Grid View ----------
  const visibleItems =
    section === 'saved' ? savedItems : section === 'library' ? libraryItems : [...savedItems, ...libraryItems];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 lg:px-10 py-8 lg:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-rule/80">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl font-medium tracking-[-0.02em] text-ink">
            Verse <span className="italic font-normal text-muted">gallery</span>
          </h1>
          <p className="mt-2 text-sm text-muted max-w-xl">
            Every verse you turn into an image lives here — customize fonts, realism, and share with a public link.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFileUpload} className="hidden" />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="btn-press h-10 px-5 rounded-full bg-primary text-primary-fg text-sm font-medium inline-flex items-center gap-2 disabled:opacity-60"
          >
            {uploading ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
            Upload photo
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 py-5">
        {(
          [
            ['all', `All (${savedItems.length + libraryItems.length})`],
            ['saved', `My verse art (${savedItems.length})`],
            ['library', `Curated artworks (${libraryItems.length})`]
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setSection(id)}
            className={`btn-press h-9 px-4 rounded-full text-xs font-medium border ${
              section === id ? 'bg-primary text-primary-fg border-primary' : 'bg-pure text-muted border-rule hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* AI Verse-to-Reality Scene Studio */}
      <section className="rounded-3xl bg-pure shadow-soft p-6 mb-7 space-y-4">
        <div className="flex items-start gap-3">
          <Wand2 size={19} className="text-accent mt-1 shrink-0" />
          <div>
            <h2 className="font-display text-2xl text-ink">Verse to Reality (Free FLUX)</h2>
            <p className="text-xs text-muted mt-0.5">
              Generates real cloud imagery for any verse via Pollinations FLUX (free, no key) with automatic clean photo fallback if busy.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {scenePresets.map(p => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedPresetId(p.id)}
              className={`btn-press text-left px-3.5 py-2.5 rounded-xl border text-xs ${
                selectedPresetId === p.id
                  ? 'bg-primary text-primary-fg border-primary'
                  : 'bg-sheet text-ink border-rule/60 hover:bg-subtle'
              }`}
            >
              <div className="font-medium leading-snug">{p.label}</div>
              <div className={`text-[11px] mt-0.5 leading-snug ${selectedPresetId === p.id ? 'text-primary-fg/80' : 'text-muted'}`}>
                {p.timeOfDay}
              </div>
            </button>
          ))}
        </div>

        <form onSubmit={handleGenerateScene} className="grid grid-cols-1 md:grid-cols-[180px_minmax(0,1fr)_200px_auto] gap-2.5">
          <input
            type="text"
            value={aiRef}
            onChange={e => setAiRef(e.target.value)}
            placeholder="Verse reference"
            className="h-10 px-3.5 rounded-full bg-sheet border border-rule/70 text-xs text-ink"
          />
          <input
            type="text"
            value={aiVerseText}
            onChange={e => setAiVerseText(e.target.value)}
            placeholder="Verse text for the scene…"
            className="h-10 px-3.5 rounded-full bg-sheet border border-rule/70 text-xs text-ink"
          />
          <input
            type="text"
            value={aiMood}
            onChange={e => setAiMood(e.target.value)}
            placeholder="Optional detail (rain, mist…)"
            className="h-10 px-3.5 rounded-full bg-sheet border border-rule/70 text-xs text-ink"
          />
          <button
            type="submit"
            disabled={aiBusy}
            className="btn-press h-10 px-5 rounded-full bg-primary text-primary-fg text-xs font-medium inline-flex items-center justify-center gap-1.5"
          >
            {aiBusy ? <Loader2 size={13} className="animate-spin" /> : <Wand2 size={13} />}
            {aiBusy ? 'Generating…' : 'Generate (Free FLUX)'}
          </button>
        </form>
      </section>

      {/* Online Minimal Photos (SearXNG / Wikimedia Commons) with 5 / 10 min auto-refresh */}
      <section className="rounded-3xl bg-pure shadow-soft p-6 mb-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl text-ink">Minimal online feed</h2>
            <p className="text-xs text-muted mt-0.5">
              Zero-text landscape photography (uses SearXNG if configured, else Wikimedia Commons).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Auto-refresh interval"
              value={autoIntervalMin}
              onChange={e => setAutoIntervalMin(Number(e.target.value) as 0 | 5 | 10)}
              className="h-9 px-3 rounded-full bg-sheet border border-rule/70 text-xs font-medium text-ink"
            >
              <option value={0}>Auto-refresh: Off</option>
              <option value={5}>Refresh every 5 min</option>
              <option value={10}>Refresh every 10 min</option>
            </select>
            <button
              onClick={() => fetchMinimalOnline()}
              disabled={discoverLoading}
              className="btn-press h-9 px-3.5 rounded-full bg-sheet text-xs font-medium text-ink inline-flex items-center gap-1.5 hover:bg-subtle"
            >
              <RefreshCw size={12} className={discoverLoading ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>
        </div>

        <form
          onSubmit={e => {
            e.preventDefault();
            fetchMinimalOnline();
          }}
          className="flex flex-wrap gap-2"
        >
          <input
            type="text"
            value={discoverQ}
            onChange={e => setDiscoverQ(e.target.value)}
            placeholder="e.g. calm sea dawn, olive grove sunlight, misty hills…"
            className="flex-1 min-w-[200px] h-9 px-4 rounded-full bg-sheet border border-rule/70 text-xs text-ink"
          />
          <button type="submit" className="btn-press h-9 px-4 rounded-full bg-primary text-primary-fg text-xs font-medium">
            Search photos
          </button>
        </form>

        {discovered.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 pt-1">
            {discovered.slice(0, 8).map(photo => (
              <div key={photo.id} className="rounded-xl bg-sheet overflow-hidden flex flex-col">
                <img src={mediaUrl(photo.imageUrl)} alt={photo.title} className="w-full h-32 object-cover" loading="lazy" />
                <div className="p-2.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-ink truncate">{photo.title}</span>
                  <button
                    onClick={async () => {
                      try {
                        const saved = await api.saveExternalPhoto({
                          imageUrl: photo.imageUrl,
                          reference: photo.title,
                          prompt: `${photo.source}: ${discoverQ}`,
                          language
                        });
                        setSavedItems(prev => [saved, ...prev]);
                        notify('Saved to Gallery');
                      } catch (err: any) {
                        notify(err.message || 'Could not save photo', 'error');
                      }
                    }}
                    className="btn-press shrink-0 h-7 px-2.5 rounded-full bg-primary text-primary-fg text-[10px] font-medium"
                  >
                    Save
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {loading && (
        <div className="py-24 flex items-center justify-center gap-2 text-sm text-muted">
          <Loader2 size={18} className="animate-spin" />
          <span>Loading artworks…</span>
        </div>
      )}

      {!loading && visibleItems.length === 0 && (
        <div className="py-20 text-center bg-pure border border-rule rounded-2xl">
          <p className="font-scripture text-xl text-ink mb-2">No saved verse art yet</p>
          <p className="text-sm text-muted">Open any verse in Bible and tap “Turn into image” to begin creating.</p>
        </div>
      )}

      {!loading && visibleItems.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleItems.map(item => (
            <div key={item.id} className="group relative rounded-2xl bg-pure border border-rule overflow-hidden shadow-soft">
              <button onClick={() => openEditor(item)} className="block w-full text-left">
                <div className="aspect-[4/3] overflow-hidden bg-sheet">
                  <img
                    src={mediaUrl(item.imageUrl)}
                    alt={item.reference}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    loading="lazy"
                  />
                </div>
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-ink truncate">{item.reference}</span>
                    <span className="text-[11px] text-muted shrink-0">
                      {item.source === 'upload' ? 'Uploaded' : item.source === 'ai-generated' ? 'AI' : 'Artwork'}
                    </span>
                  </div>
                  {item.verseText && (
                    <p className="mt-1 text-xs text-muted line-clamp-2 font-scripture">{item.verseText}</p>
                  )}
                </div>
              </button>

              {!item.id.startsWith('lib_') && (
                <button
                  onClick={() => handleDeleteSaved(item.id)}
                  aria-label="Delete image"
                  className="btn-press absolute top-3 right-3 w-8 h-8 rounded-full bg-pure/90 border border-rule flex items-center justify-center text-muted hover:text-danger opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
