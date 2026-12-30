import { NoteRecord } from './api';

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  } catch {
    return iso;
  }
}

export function buildNotePlainText(notes: NoteRecord[], includeCrossRefs: boolean): string {
  return notes
    .map(n => {
      const lines: string[] = [];
      lines.push('================================================================');
      lines.push(n.title.toUpperCase());
      lines.push(`Primary Reference : ${n.reference}`);
      lines.push(`Type              : ${n.kind}`);
      lines.push(`Updated           : ${formatDate(n.updatedAt)}`);
      if (n.linkedVerses && n.linkedVerses.length > 0) {
        lines.push(`Linked Verses     : ${n.linkedVerses.map(v => v.reference).join(', ')}`);
      }
      lines.push('----------------------------------------------------------------');
      if (n.linkedVerses && n.linkedVerses.length > 0) {
        lines.push('');
        for (const lv of n.linkedVerses) {
          lines.push(`  [${lv.reference}]${lv.text ? ` ${lv.text}` : ''}`);
        }
      }
      if (n.content.trim()) {
        lines.push('');
        lines.push(n.content.trim());
      }
      if (n.selectedWords.length > 0) {
        lines.push('');
        lines.push(`Highlighted Words : ${n.selectedWords.join(', ')}`);
      }
      if (n.originalWords.length > 0) {
        lines.push('');
        lines.push('Original Language Meanings:');
        for (const w of n.originalWords) {
          lines.push(
            `  - ${w.word}${w.strongsNumber ? ` (${w.strongsNumber})` : ''}: ${w.translatedMeaning || w.meaning || ''}${
              w.occurrences ? ` [${w.occurrences}x]` : ''
            }`
          );
        }
      }
      if (includeCrossRefs && n.crossRefs.length > 0) {
        lines.push('');
        lines.push('Cross-References:');
        for (const cr of n.crossRefs) {
          lines.push(`  - ${cr.reference}${cr.preview ? `: ${cr.preview}` : ''}`);
        }
      }
      lines.push('');
      return lines.join('\n');
    })
    .join('\n');
}

export function buildNoteMarkdown(notes: NoteRecord[], includeCrossRefs: boolean): string {
  return notes
    .map(n => {
      const parts: string[] = [];
      parts.push(`# ${n.title}`);
      parts.push(`**${n.reference}** · *${n.kind}* · ${formatDate(n.updatedAt)}`);
      if (n.linkedVerses && n.linkedVerses.length > 0) {
        parts.push(`### Selected Verses`);
        parts.push(
          n.linkedVerses
            .map(lv => `> **${lv.reference}**${lv.text ? ` — ${lv.text}` : ''}`)
            .join('\n>\n')
        );
      }
      if (n.content.trim()) {
        parts.push(`### Summary & Notes\n${n.content.trim()}`);
      }
      if (n.selectedWords.length > 0) {
        parts.push(`**Highlighted words:** ${n.selectedWords.join(', ')}`);
      }
      if (n.originalWords.length > 0) {
        parts.push(
          `### Original Language\n` +
            n.originalWords
              .map(
                w =>
                  `- **${w.word}** ${w.strongsNumber ? `\`${w.strongsNumber}\`` : ''} — ${w.translatedMeaning || w.meaning || ''}${
                    w.occurrences ? ` (${w.occurrences}×)` : ''
                  }`
              )
              .join('\n')
        );
      }
      if (includeCrossRefs && n.crossRefs.length > 0) {
        parts.push(
          `### Cross-References\n` +
            n.crossRefs.map(cr => `- **${cr.reference}**${cr.preview ? ` — ${cr.preview}` : ''}`).join('\n')
        );
      }
      return parts.join('\n\n');
    })
    .join('\n\n---\n\n');
}

function buildRichHtmlDocument(notes: NoteRecord[], includeCrossRefs: boolean, headingTitle: string): string {
  const sections = notes
    .map(n => {
      const linkedHtml =
        n.linkedVerses && n.linkedVerses.length > 0
          ? `<div class="verses">${n.linkedVerses
              .map(
                lv =>
                  `<div class="verse-box"><strong>${escapeHtml(lv.reference)}</strong>${
                    lv.text ? ` — ${escapeHtml(lv.text)}` : ''
                  }</div>`
              )
              .join('')}</div>`
          : '';

      const origHtml =
        n.originalWords.length > 0
          ? `<div class="section"><h3>Original Language Meanings</h3><ul>${n.originalWords
              .map(
                w =>
                  `<li><span class="orig">${escapeHtml(w.word)}</span> ${
                    w.strongsNumber ? `<code>${escapeHtml(w.strongsNumber)}</code>` : ''
                  } — ${escapeHtml(w.translatedMeaning || w.meaning || '')}${
                    w.occurrences ? ` <span class="muted">(${w.occurrences} occurrences)</span>` : ''
                  }</li>`
              )
              .join('')}</ul></div>`
          : '';

      const xrefHtml =
        includeCrossRefs && n.crossRefs.length > 0
          ? `<div class="section"><h3>Cross-References</h3><ul>${n.crossRefs
              .map(
                cr =>
                  `<li><strong>${escapeHtml(cr.reference)}</strong>${
                    cr.preview ? ` — ${escapeHtml(cr.preview)}` : ''
                  }</li>`
              )
              .join('')}</ul></div>`
          : '';

      return `<article class="note">
        <div class="meta">${escapeHtml(n.reference)} &middot; ${escapeHtml(n.kind.toUpperCase())} &middot; ${escapeHtml(
          formatDate(n.updatedAt)
        )}</div>
        <h1>${escapeHtml(n.title)}</h1>
        ${linkedHtml}
        ${
          n.content.trim()
            ? `<div class="body">${escapeHtml(n.content).replace(/\n/g, '<br/>')}</div>`
            : ''
        }
        ${
          n.selectedWords.length > 0
            ? `<p class="words"><strong>Highlighted words:</strong> ${escapeHtml(n.selectedWords.join(', '))}</p>`
            : ''
        }
        ${origHtml}
        ${xrefHtml}
      </article>`;
    })
    .join('<hr class="divider"/>');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(headingTitle)}</title>
<style>
  @page { size: A4; margin: 22mm 18mm; }
  body { font-family: "Newsreader", "Noto Serif Telugu", Georgia, serif; color: #1F232B; line-height: 1.7; font-size: 11.5pt; }
  .note { margin-bottom: 24pt; page-break-inside: avoid; }
  .meta { font-family: "Instrument Sans", Arial, sans-serif; font-size: 8.5pt; color: #C25E55; letter-spacing: 0.06em; text-transform: uppercase; margin-bottom: 4pt; }
  h1 { font-size: 19pt; margin: 0 0 12pt 0; line-height: 1.25; }
  h3 { font-family: "Instrument Sans", Arial, sans-serif; font-size: 9.5pt; text-transform: uppercase; letter-spacing: 0.08em; color: #625E56; margin: 14pt 0 6pt 0; }
  .verses { margin: 10pt 0 14pt 0; padding: 10pt 14pt; background: #F7F4EE; border-left: 3pt solid #C25E55; border-radius: 4pt; }
  .verse-box { margin-bottom: 6pt; }
  .verse-box:last-child { margin-bottom: 0; }
  .body { font-size: 11.5pt; margin: 12pt 0; }
  .words { font-size: 10pt; color: #2C5E54; margin-top: 10pt; }
  ul { margin: 4pt 0 0 18pt; padding: 0; }
  li { margin-bottom: 4pt; }
  code { font-family: Consolas, monospace; font-size: 9pt; color: #625E56; }
  .muted { color: #625E56; font-size: 9.5pt; }
  .divider { border: none; border-top: 1pt solid #E2DCD2; margin: 22pt 0; }
</style>
</head>
<body>${sections}</body>
</html>`;
}

function triggerBlobDownload(content: string, mime: string, filename: string): void {
  const blob = new Blob(['\uFEFF', content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeFilename(base: string, ext: string): string {
  const cleaned = base.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 48);
  return `${cleaned || 'bible_mind_notes'}.${ext}`;
}

export function exportNotesAsTxt(notes: NoteRecord[], includeCrossRefs: boolean, label = 'bible_mind_notes'): void {
  triggerBlobDownload(buildNotePlainText(notes, includeCrossRefs), 'text/plain;charset=utf-8', safeFilename(label, 'txt'));
}

export function exportNotesAsMarkdown(notes: NoteRecord[], includeCrossRefs: boolean, label = 'bible_mind_notes'): void {
  triggerBlobDownload(buildNoteMarkdown(notes, includeCrossRefs), 'text/markdown;charset=utf-8', safeFilename(label, 'md'));
}

export function exportNotesAsWordDoc(notes: NoteRecord[], includeCrossRefs: boolean, label = 'bible_mind_notes'): void {
  const html = buildRichHtmlDocument(notes, includeCrossRefs, label);
  triggerBlobDownload(html, 'application/msword;charset=utf-8', safeFilename(label, 'doc'));
}

export function exportNotesAsPdf(notes: NoteRecord[], includeCrossRefs: boolean, label = 'Bible Mind Notes'): void {
  const html = buildRichHtmlDocument(notes, includeCrossRefs, label);
  const win = window.open('', '_blank', 'width=860,height=920');
  if (!win) {
    // Fallback: download print-ready HTML if popup blocker intercepted
    triggerBlobDownload(html, 'text/html;charset=utf-8', safeFilename(label, 'html'));
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  window.setTimeout(() => {
    win.print();
  }, 450);
}
