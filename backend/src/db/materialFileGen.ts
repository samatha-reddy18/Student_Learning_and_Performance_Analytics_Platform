import fs from 'fs';
import path from 'path';
import { env } from '../config/env';

function escapePdfText(text: string): string {
  return String(text)
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapLines(text: string, maxChars: number): string[] {
  const out: string[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trimEnd();
    if (!line.trim()) {
      out.push('');
      continue;
    }
    let remaining = line;
    while (remaining.length > maxChars) {
      let splitAt = remaining.lastIndexOf(' ', maxChars);
      if (splitAt <= 0) splitAt = maxChars;
      out.push(remaining.slice(0, splitAt).trimEnd());
      remaining = remaining.slice(splitAt).trimStart();
    }
    out.push(remaining);
  }
  return out;
}

/**
 * Generates a clean, valid single-page PDF 1.4 document using pure Node.js (zero extra deps).
 * Renders reliably inside browser PDF viewers (<iframe src="/api/materials/:id/view">).
 */
export function buildValidPdfBuffer(opts: {
  courseCode: string;
  courseTitle: string;
  moduleGroup: string;
  topic: string;
  materialTitle: string;
  materialType: string;
  instructorName: string;
  bodyText: string;
  youtubeUrl?: string;
}): Buffer {
  const cmds: string[] = [];

  // Header banner (royal blue)
  cmds.push('0.145 0.388 0.922 rg');
  cmds.push('0 718 612 74 re f');

  // Brand + Course badge in banner
  cmds.push('1 1 1 rg');
  cmds.push('BT /F2 10 Tf 40 768 Td (' + escapePdfText(`EDUPULSE ANALYTICS  |  ${opts.courseCode} - ${opts.courseTitle}`) + ') Tj ET');
  cmds.push('BT /F2 16 Tf 40 742 Td (' + escapePdfText(opts.materialTitle.slice(0, 62)) + ') Tj ET');
  cmds.push('BT /F1 9 Tf 40 726 Td (' + escapePdfText(`${opts.moduleGroup}  >  ${opts.topic}  |  Type: ${opts.materialType}  |  Faculty: ${opts.instructorName}`) + ') Tj ET');

  // Body lines
  cmds.push('0.12 0.16 0.23 rg');
  let y = 688;
  const wrapped = wrapLines(opts.bodyText, 88).slice(0, 42);
  for (const line of wrapped) {
    if (y < 76) break;
    if (!line.trim()) {
      y -= 8;
      continue;
    }
    const isHeading = /^[A-Z0-9#].{0,42}:$/.test(line.trim()) || line.startsWith('## ');
    if (isHeading) {
      cmds.push('0.145 0.388 0.922 rg');
      cmds.push(`BT /F2 11 Tf 40 ${y} Td (${escapePdfText(line.replace(/^##\s*/, ''))}) Tj ET`);
      cmds.push('0.12 0.16 0.23 rg');
      y -= 16;
    } else {
      cmds.push(`BT /F1 9.5 Tf 44 ${y} Td (${escapePdfText(line)}) Tj ET`);
      y -= 13.5;
    }
  }

  // Reference URL box near footer
  if (opts.youtubeUrl) {
    cmds.push('0.933 0.961 1 rg');
    cmds.push('40 44 532 24 re f');
    cmds.push('0.145 0.388 0.922 rg');
    cmds.push(`BT /F2 8.5 Tf 48 53 Td (${escapePdfText('Reference / Video Link: ' + opts.youtubeUrl.slice(0, 92))}) Tj ET`);
  }

  // Footer
  cmds.push('0.45 0.50 0.58 rg');
  cmds.push('BT /F1 8 Tf 40 24 Td (EduPulse Analytics Platform  -  Course Learning Material) Tj ET');

  const streamContent = cmds.join('\n') + '\n';

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}endstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefStart = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}

function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
}

export function clearUploadsDir(): void {
  fs.mkdirSync(env.uploadDir, { recursive: true });
  for (const entry of fs.readdirSync(env.uploadDir)) {
    if (entry === '.gitkeep') continue;
    const full = path.join(env.uploadDir, entry);
    try {
      fs.rmSync(full, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
}

export function writeSeededPdfFile(opts: {
  courseCode: string;
  courseTitle: string;
  moduleGroup: string;
  topic: string;
  materialTitle: string;
  materialType: string;
  instructorName: string;
  bodyText: string;
  youtubeUrl?: string;
}): { fileName: string; filePath: string; mimeType: string } {
  fs.mkdirSync(env.uploadDir, { recursive: true });
  const fileName = `${slug(opts.courseCode)}_${slug(opts.topic)}_${slug(opts.materialTitle)}.pdf`;
  const filePath = path.join(env.uploadDir, fileName);
  const buf = buildValidPdfBuffer(opts);
  fs.writeFileSync(filePath, buf);
  return { fileName, filePath, mimeType: 'application/pdf' };
}

export function writeSeededTextFile(opts: {
  courseCode: string;
  topic: string;
  materialTitle: string;
  ext: string;
  content: string;
  mimeType: string;
}): { fileName: string; filePath: string; mimeType: string } {
  fs.mkdirSync(env.uploadDir, { recursive: true });
  const cleanExt = opts.ext.startsWith('.') ? opts.ext : `.${opts.ext}`;
  const fileName = `${slug(opts.courseCode)}_${slug(opts.topic)}_${slug(opts.materialTitle)}${cleanExt}`;
  const filePath = path.join(env.uploadDir, fileName);
  fs.writeFileSync(filePath, opts.content, 'utf8');
  return { fileName, filePath, mimeType: opts.mimeType };
}
