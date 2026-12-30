import { jsPDF } from 'jspdf';

function safeFilename(name: string): string {
  const cleaned = name
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  return `${cleaned || 'EduPartner_Document'}.pdf`;
}

function hasNonLatin(text: string): boolean {
  return /[^\u0000-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026·×≤≥−]/.test(text);
}

/**
 * Renders Unicode text (e.g. Tamil) onto an offscreen canvas so jsPDF
 * embeds crisp readable text instead of garbled Latin-1 glyphs.
 */
function renderUnicodeTextBlock(
  text: string,
  options: { widthPx?: number; fontSizePx?: number; bold?: boolean; color?: string },
): { dataUrl: string; widthMm: number; heightMm: number } {
  const scale = 2;
  const widthPx = options.widthPx ?? 640;
  const fontSizePx = options.fontSizePx ?? 14;
  const lineHeight = Math.round(fontSizePx * 1.55);
  const weight = options.bold ? '600' : '400';
  const font = `${weight} ${fontSizePx}px "Noto Sans Tamil", "Inter", system-ui, sans-serif`;

  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) {
    return { dataUrl: '', widthMm: 0, heightMm: 0 };
  }
  mctx.font = font;

  const lines: string[] = [];
  for (const rawLine of text.split('\n')) {
    const words = rawLine.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (mctx.measureText(candidate).width <= widthPx - 8) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    lines.push(current);
  }

  const heightPx = Math.max(lineHeight, lines.length * lineHeight + 6);
  const canvas = document.createElement('canvas');
  canvas.width = widthPx * scale;
  canvas.height = heightPx * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: '', widthMm: 0, heightMm: 0 };
  }
  ctx.scale(scale, scale);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, widthPx, heightPx);
  ctx.font = font;
  ctx.fillStyle = options.color ?? '#27213D';
  ctx.textBaseline = 'top';

  lines.forEach((line, i) => {
    ctx.fillText(line, 0, i * lineHeight + 2);
  });

  const pxToMm = 178 / widthPx;
  return {
    dataUrl: canvas.toDataURL('image/png'),
    widthMm: widthPx * pxToMm,
    heightMm: heightPx * pxToMm,
  };
}

function drawHeader(doc: jsPDF, title: string, subtitle?: string): number {
  doc.setFillColor(124, 92, 214);
  doc.rect(0, 0, 210, 24, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Edu Partner', 16, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Predict. Learn. Improve. Achieve.', 16, 17);

  doc.setFontSize(8.5);
  doc.text(new Date().toLocaleDateString('en-IN'), 194, 14, { align: 'right' });

  let y = 36;
  doc.setTextColor(39, 33, 61);

  if (hasNonLatin(title)) {
    const img = renderUnicodeTextBlock(title, { fontSizePx: 20, bold: true, color: '#27213D' });
    if (img.dataUrl) {
      doc.addImage(img.dataUrl, 'PNG', 16, y - 6, img.widthMm, img.heightMm);
      y += img.heightMm + 1;
    }
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    const wrapped = doc.splitTextToSize(title, 178) as string[];
    doc.text(wrapped, 16, y);
    y += wrapped.length * 7.5;
  }

  if (subtitle) {
    if (hasNonLatin(subtitle)) {
      const img = renderUnicodeTextBlock(subtitle, { fontSizePx: 12, color: '#64748B' });
      if (img.dataUrl) {
        doc.addImage(img.dataUrl, 'PNG', 16, y - 3, img.widthMm, img.heightMm);
        y += img.heightMm + 2;
      }
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(100, 116, 139);
      const wrapped = doc.splitTextToSize(subtitle, 178) as string[];
      doc.text(wrapped, 16, y);
      y += wrapped.length * 4.8 + 2;
    }
  }

  doc.setDrawColor(229, 221, 249);
  doc.setLineWidth(0.5);
  doc.line(16, y, 194, y);
  return y + 7;
}

function addFooter(doc: jsPDF) {
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(229, 221, 249);
    doc.setLineWidth(0.3);
    doc.line(16, 282, 194, 282);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 140);
    doc.text('Edu Partner • Campus PDF Export', 16, 288);
    doc.text(`Page ${i} of ${totalPages}`, 194, 288, { align: 'right' });
  }
}

function ensureSpace(doc: jsPDF, y: number, needed: number): number {
  if (y + needed > 274) {
    doc.addPage();
    return 20;
  }
  return y;
}

function drawSmartText(
  doc: jsPDF,
  text: string,
  y: number,
  options?: { fontSize?: number; bold?: boolean; color?: [number, number, number]; indent?: number },
): number {
  const cleaned = text.replace(/\r/g, '').trim();
  if (!cleaned) return y + 3;

  const indent = options?.indent ?? 0;
  const maxWidth = 178 - indent;
  const fontSize = options?.fontSize ?? 10;

  if (hasNonLatin(cleaned)) {
    const colorHex = options?.color
      ? `rgb(${options.color[0]},${options.color[1]},${options.color[2]})`
      : '#27213D';
    const img = renderUnicodeTextBlock(cleaned, {
      widthPx: Math.round(640 * (maxWidth / 178)),
      fontSizePx: Math.round(fontSize * 1.35),
      bold: options?.bold,
      color: colorHex,
    });
    if (img.dataUrl) {
      let curY = ensureSpace(doc, y, img.heightMm + 2);
      doc.addImage(img.dataUrl, 'PNG', 16 + indent, curY - 3.5, img.widthMm, img.heightMm);
      curY += img.heightMm + 2;
      return curY;
    }
  }

  doc.setFont('helvetica', options?.bold ? 'bold' : 'normal');
  doc.setFontSize(fontSize);
  const [r, g, b] = options?.color ?? [39, 33, 61];
  doc.setTextColor(r, g, b);

  const lines = doc.splitTextToSize(cleaned, maxWidth) as string[];
  const lineH = fontSize * 0.48 + 0.8;
  let curY = y;
  for (const line of lines) {
    curY = ensureSpace(doc, curY, lineH + 1);
    doc.text(line, 16 + indent, curY);
    curY += lineH;
  }
  return curY + 1.2;
}

function drawBlankLines(doc: jsPDF, startY: number, count = 14): number {
  let y = startY;
  doc.setDrawColor(218, 210, 238);
  doc.setLineWidth(0.35);
  for (let i = 0; i < count; i++) {
    y = ensureSpace(doc, y, 10);
    doc.line(16, y + 6, 194, y + 6);
    y += 9.5;
  }
  return y;
}

export function downloadBlankTemplatePdf(
  title: string,
  subtitle = 'Blank printable study & record template',
  filename = 'EduPartner_Template',
  fields: string[] = ['Name', 'Roll No / ID', 'Department', 'Date'],
): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = drawHeader(doc, title, subtitle);

  doc.setDrawColor(229, 221, 249);
  doc.setFillColor(248, 245, 255);
  const boxH = Math.ceil(fields.length / 2) * 11 + 6;
  doc.roundedRect(16, y, 178, boxH, 3, 3, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(90, 75, 130);
  fields.forEach((field, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const fx = 21 + col * 86;
    const fy = y + 9 + row * 11;
    doc.text(`${field}:`, fx, fy);
    doc.setDrawColor(190, 178, 224);
    doc.line(fx + 24, fy + 1, fx + 78, fy + 1);
  });

  y += boxH + 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(39, 33, 61);
  doc.text('Notes / Entries', 16, y);
  drawBlankLines(doc, y + 3, 18);

  addFooter(doc);
  doc.save(safeFilename(filename));
}

export function downloadDocumentPdf(options: {
  title: string;
  subtitle?: string;
  meta?: string[];
  content: string;
  filename: string;
}): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = drawHeader(doc, options.title, options.subtitle);

  if (options.meta && options.meta.length > 0) {
    y = drawSmartText(doc, options.meta.join('  •  '), y, {
      fontSize: 9,
      color: [100, 116, 139],
    });
    y += 2;
  }

  const trimmed = options.content.trim();
  if (!trimmed) {
    y = drawSmartText(doc, 'Notes / Fill-In Sheet', y, { fontSize: 10.5, bold: true });
    drawBlankLines(doc, y + 2, 18);
  } else {
    const blocks = trimmed.split(/\n\s*\n+/);
    for (const block of blocks) {
      if (block.startsWith('# ')) {
        y = drawSmartText(doc, block.slice(2), y + 1, { fontSize: 13, bold: true });
      } else if (block.startsWith('## ')) {
        y = drawSmartText(doc, block.slice(3), y + 1, { fontSize: 11.5, bold: true, color: [92, 66, 180] });
      } else {
        y = drawSmartText(doc, block.replace(/^#+\s*/gm, ''), y, { fontSize: 10 });
      }
      y += 2;
    }
  }

  addFooter(doc);
  doc.save(safeFilename(options.filename));
}

export function downloadResumePdf(resume: {
  fullName: string;
  headline: string;
  targetRole: string;
  email: string;
  phone: string;
  githubUrl?: string;
  linkedinUrl?: string;
  summary: string;
  skills: string[];
  projects: Array<{ title: string; stack: string; impact: string }>;
  atsScore: number;
}): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const contact = [resume.email, resume.phone, resume.githubUrl, resume.linkedinUrl]
    .filter(Boolean)
    .join('  |  ');
  let y = drawHeader(
    doc,
    resume.fullName || 'Student Resume',
    `${resume.headline || resume.targetRole || 'Candidate'}  •  ATS Score: ${resume.atsScore}%`,
  );

  if (contact) {
    y = drawSmartText(doc, contact, y, { fontSize: 8.8, color: [100, 116, 139] });
    y += 3;
  }

  if (resume.summary.trim()) {
    y = drawSmartText(doc, 'SUMMARY', y, { fontSize: 10.5, bold: true, color: [124, 92, 214] });
    y = drawSmartText(doc, resume.summary, y, { fontSize: 10 });
    y += 4;
  }

  y = drawSmartText(doc, 'TARGET ROLE', y, { fontSize: 10.5, bold: true, color: [124, 92, 214] });
  y = drawSmartText(doc, resume.targetRole || '—', y, { fontSize: 10 });
  y += 4;

  y = drawSmartText(doc, 'SKILLS', y, { fontSize: 10.5, bold: true, color: [124, 92, 214] });
  y = drawSmartText(doc, resume.skills.length > 0 ? resume.skills.join('  •  ') : '—', y, {
    fontSize: 10,
  });
  y += 4;

  y = drawSmartText(doc, 'PROJECTS', y, { fontSize: 10.5, bold: true, color: [124, 92, 214] });
  if (resume.projects.length === 0) {
    drawBlankLines(doc, y + 1, 6);
  } else {
    for (const p of resume.projects) {
      if (!p.title.trim()) continue;
      y = drawSmartText(doc, `${p.title}${p.stack ? `  (${p.stack})` : ''}`, y, {
        fontSize: 10.2,
        bold: true,
      });
      if (p.impact.trim()) {
        y = drawSmartText(doc, p.impact, y, { fontSize: 9.5, indent: 3, color: [71, 85, 105] });
      }
      y += 2;
    }
  }

  addFooter(doc);
  doc.save(safeFilename(`${resume.fullName || 'EduPartner'}_Resume`));
}

export function downloadPagePdf(options: {
  title: string;
  subtitle?: string;
  filename: string;
  mainEl?: HTMLElement | null;
}): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = drawHeader(doc, options.title, options.subtitle ?? 'Edu Partner Page Export');

  const lines: Array<{ text: string; kind: 'heading' | 'row' | 'body' }> = [];
  if (options.mainEl) {
    const nodes = options.mainEl.querySelectorAll('h1, h2, h3, tr, p, li');
    const seen = new Set<string>();
    nodes.forEach((node) => {
      if (node.closest('button') || node.closest('nav') || node.closest('[aria-hidden="true"]')) {
        return;
      }
      let txt = '';
      if (node.tagName === 'TR') {
        const cells = Array.from(node.querySelectorAll('th, td'))
          .map((c) => (c.textContent || '').replace(/\s+/g, ' ').trim())
          .filter(Boolean);
        txt = cells.join('  |  ');
      } else {
        txt = (node.textContent || '').replace(/\s+/g, ' ').trim();
      }
      if (!txt || txt.length < 2 || txt.length > 500) return;
      if (txt === options.title) return;
      if (seen.has(txt)) return;
      seen.add(txt);

      const kind =
        node.tagName === 'H1' || node.tagName === 'H2' || node.tagName === 'H3'
          ? 'heading'
          : node.tagName === 'TR'
            ? 'row'
            : 'body';
      lines.push({ text: txt, kind });
    });
  }

  if (lines.length === 0) {
    y = drawSmartText(doc, 'Printable Blank Sheet', y, { fontSize: 10.5, bold: true });
    drawBlankLines(doc, y + 2, 18);
  } else {
    for (const item of lines.slice(0, 120)) {
      if (item.kind === 'heading') {
        y += 2;
        y = drawSmartText(doc, item.text, y, { fontSize: 11.5, bold: true, color: [92, 66, 180] });
      } else if (item.kind === 'row') {
        y = drawSmartText(doc, item.text, y, { fontSize: 9, color: [51, 65, 85] });
      } else {
        y = drawSmartText(doc, item.text, y, { fontSize: 9.5 });
      }
    }
    if (lines.length < 6) {
      y += 4;
      y = drawSmartText(doc, 'Additional Notes', y, { fontSize: 10, bold: true });
      drawBlankLines(doc, y + 1, 10);
    }
  }

  addFooter(doc);
  doc.save(safeFilename(options.filename));
}
