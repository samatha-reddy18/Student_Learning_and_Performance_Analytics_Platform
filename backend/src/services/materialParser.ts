import fs from 'fs';
import path from 'path';
import pdfParse from 'pdf-parse';

export async function extractTextFromFile(filePath: string, mimeType?: string): Promise<string> {
  try {
    if (!fs.existsSync(filePath)) return '';
    const ext = path.extname(filePath).toLowerCase();

    if (ext === '.pdf' || mimeType === 'application/pdf') {
      const buffer = fs.readFileSync(filePath);
      const data = await pdfParse(buffer);
      return cleanText(data.text || '');
    }

    if (['.txt', '.md', '.csv', '.json', '.html', '.xml'].includes(ext) || mimeType?.startsWith('text/')) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      return cleanText(raw);
    }

    return '';
  } catch (err) {
    console.warn('[MaterialParser] Failed to extract text:', err);
    return '';
  }
}

function cleanText(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 30000);
}
