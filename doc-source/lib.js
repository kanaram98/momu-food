// Shared helpers that turn simple content arrays into a styled .docx
const fs = require('fs');
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType,
  ShadingType, AlignmentType, HeadingLevel, LevelFormat, BorderStyle, Header, Footer,
  PageNumber, TableOfContents, PageBreak,
} = require('docx');

const FONT = 'Arial';
const BRAND = 'C0392B';      // Momu red
const W = 9638;              // A4 content width with 2 cm margins (DXA)

const runs = (text, base = {}) => {
  // **bold** support inside strings
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return parts.map(t => t.startsWith('**')
    ? new TextRun({ ...base, text: t.slice(2, -2), bold: true })
    : new TextRun({ ...base, text: t }));
};

const P = (text, opts = {}) => new Paragraph({ children: runs(text, opts.run), spacing: { after: 120 }, ...opts.para });
const H1 = t => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] });
const H2 = t => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const H3 = t => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(t)] });
const B = (items, level = 0) => items.map(t => new Paragraph({ numbering: { reference: 'bullets', level }, children: runs(t), spacing: { after: 60 } }));
const N = (items, ref = 'nums') => items.map(t => new Paragraph({ numbering: { reference: ref, level: 0 }, children: runs(t), spacing: { after: 60 } }));

const border = { style: BorderStyle.SINGLE, size: 4, color: 'BFBFBF' };
const borders = { top: border, bottom: border, left: border, right: border };

// T(headers, rows, relativeWidths)
const T = (headers, rows, rel) => {
  const n = headers.length;
  rel = rel || Array(n).fill(1);
  const sum = rel.reduce((a, b) => a + b, 0);
  const widths = rel.map(r => Math.floor(W * r / sum));
  widths[n - 1] += W - widths.reduce((a, b) => a + b, 0);
  const cell = (text, i, head) => new TableCell({
    borders, width: { size: widths[i], type: WidthType.DXA },
    shading: head ? { fill: 'F6DDD9', type: ShadingType.CLEAR, color: 'auto' } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: String(text).split('\n').map(line => new Paragraph({ children: runs(line, { size: 19, bold: head || undefined }) })),
  });
  return [new Table({
    width: { size: W, type: WidthType.DXA }, columnWidths: widths,
    rows: [
      new TableRow({ tableHeader: true, children: headers.map((h, i) => cell(h, i, true)) }),
      ...rows.map(r => new TableRow({ children: r.map((c, i) => cell(c, i, false)) })),
    ],
  }), new Paragraph({ spacing: { after: 120 }, children: [] })];
};

// Monospace box for diagrams
const CODE = lines => lines.map((l, i) => new Paragraph({
  shading: { fill: 'F4F4F4', type: ShadingType.CLEAR, color: 'auto' },
  spacing: { after: i === lines.length - 1 ? 160 : 0 },
  children: [new TextRun({ text: l || ' ', font: 'Consolas', size: 17 })],
}));

// Highlighted note
const NOTE = text => new Paragraph({
  shading: { fill: 'FFF6E5', type: ShadingType.CLEAR, color: 'auto' },
  border: { left: { style: BorderStyle.SINGLE, size: 18, color: 'E6A23C', space: 8 } },
  spacing: { before: 60, after: 160 }, children: runs(text),
});

function build(file, { title, subtitle, docNo, version = 'Draft 0.3', changes = 'Hostel list removed: delivery uses the customer’s own address and map pin, because riders cannot enter the universities or the hospital (11 Dec 2026). 0.2: backend PostgreSQL + NestJS approved.', changesLabel = 'Changes in 0.3' }, body) {
  const today = '11 December 2026';
  const cover = [
    new Paragraph({ spacing: { before: 2400, after: 120 }, children: [new TextRun({ text: 'MOMU FOODS', bold: true, size: 28, color: BRAND, font: FONT })] }),
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(title)] }),
    new Paragraph({ spacing: { after: 600 }, children: [new TextRun({ text: subtitle, size: 26, color: '555555', font: FONT })] }),
    ...T(['Item', 'Detail'], [
      ['Document', `${docNo} · ${title}`],
      ['Project phase', 'Phase 0: Design (on paper, before any code)'],
      ['Version', version],
      ['Date', today],
      ['Status', 'For owner review. Nothing here is built or bought yet.'],
      [changesLabel, changes],
      ['Labels used', '**[Approved]** decided by the owner · **[Proposal]** suggested, waiting for a decision · **[Open]** still to answer'],
    ], [1, 3]),
    new Paragraph({ children: [new PageBreak()] }),
    new Paragraph({ spacing: { after: 140 }, children: [new TextRun({ text: 'Contents', bold: true, size: 32, color: BRAND, font: FONT })] }),
    new TableOfContents('Contents', { hyperlink: true, headingStyleRange: '1-2' }),
    new Paragraph({ children: [new PageBreak()] }),
  ];

  const doc = new Document({
    creator: 'Momu Foods', title: `Momu Foods: ${title}`,
    styles: {
      default: { document: { run: { font: FONT, size: 21 } } },
      paragraphStyles: [
        { id: 'Title', name: 'Title', basedOn: 'Normal', run: { font: FONT, size: 52, bold: true, color: '222222' }, paragraph: { spacing: { before: 0, after: 120 } } },
        { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 32, bold: true, color: BRAND }, paragraph: { spacing: { before: 360, after: 140 }, keepNext: true, outlineLevel: 0 } },
        { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 25, bold: true, color: '333333' }, paragraph: { spacing: { before: 240, after: 100 }, keepNext: true, outlineLevel: 1 } },
        { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 22, bold: true, color: '555555' }, paragraph: { spacing: { before: 180, after: 80 }, keepNext: true, outlineLevel: 2 } },
      ],
    },
    numbering: {
      config: [
        { reference: 'bullets', levels: [
          { level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } },
          { level: 1, format: LevelFormat.BULLET, text: '–', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1080, hanging: 270 } } } },
        ] },
        { reference: 'nums', levels: [
          { level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 360 } } } },
        ] },
      ],
    },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
      headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: `Momu Foods · ${title} · ${version}`, size: 16, color: '888888' })] })] }) },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: ['Page ', PageNumber.CURRENT, ' of ', PageNumber.TOTAL_PAGES], size: 16, color: '888888' })] })] }) },
      children: [...cover, ...body.flat()],
    }],
  });
  return Packer.toBuffer(doc).then(buf => fs.writeFileSync(file, buf));
}

module.exports = { P, H1, H2, H3, B, N, T, CODE, NOTE, build };
