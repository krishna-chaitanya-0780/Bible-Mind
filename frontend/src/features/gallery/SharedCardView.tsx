import { useEffect, useState } from 'react';
import { Loader2, BookOpen, Download } from 'lucide-react';
import { api, mediaUrl, SharedCard } from '../../lib/api';

export default function SharedCardView({ shareId }: { shareId: string }) {
  const [card, setCard] = useState<SharedCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api
      .getShareCard(shareId)
      .then(setCard)
      .catch(err => setError(err.message || 'Shared image not found.'))
      .finally(() => setLoading(false));
  }, [shareId]);

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg space-y-6">
        <div className="flex items-center justify-between">
          <a href="/" className="inline-flex items-center gap-2 text-sm font-medium text-ink hover:text-accent">
            <BookOpen size={18} />
            Bible Mind
          </a>
          <span className="text-xs text-muted">Shared scripture card</span>
        </div>

        {loading && (
          <div className="py-24 flex items-center justify-center gap-2 text-sm text-muted bg-pure border border-rule rounded-3xl">
            <Loader2 size={18} className="animate-spin" />
            <span>Opening shared verse…</span>
          </div>
        )}

        {!loading && error && (
          <div className="py-16 px-6 text-center bg-pure border border-rule rounded-3xl">
            <p className="font-display text-2xl text-ink mb-2">Link unavailable</p>
            <p className="text-sm text-muted mb-5">{error}</p>
            <a href="/" className="inline-flex h-10 px-5 items-center rounded-full bg-primary text-primary-fg text-sm font-medium">
              Open Bible Mind
            </a>
          </div>
        )}

        {!loading && card && (
          <div className="bg-pure border border-rule rounded-3xl p-4 shadow-book space-y-4">
            <img
              src={mediaUrl(card.imageUrl)}
              alt={card.reference}
              className="w-full h-auto rounded-2xl block"
            />
            <div className="px-2 pb-1 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-accent">{card.reference}</p>
                {card.verseText && (
                  <p className="mt-1 font-scripture text-base text-ink leading-relaxed">{card.verseText}</p>
                )}
              </div>
              <a
                href={mediaUrl(card.imageUrl)}
                download={`${card.reference.replace(/[^a-z0-9]+/gi, '_')}.png`}
                className="btn-press shrink-0 h-9 px-4 rounded-full bg-primary text-primary-fg text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Download size={13} />
                Save
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
