import fs from 'fs/promises';
import path from 'path';
import mammoth from 'mammoth';

/**
 * Extrait le texte brut d'un document (PDF/DOCX/TXT).
 * Pour les PDF, utilise pdfjs-dist. Si l'extraction échoue, retourne une chaîne vide
 * et l'appelant peut marquer le dossier comme "à vérifier".
 */
export async function extractTextFromFile(filePath, mimeType) {
  const ext = path.extname(filePath).toLowerCase();

  try {
    if (mimeType === 'application/pdf' || ext === '.pdf') {
      return await extractPdf(filePath);
    }
    if (
      mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      ext === '.docx'
    ) {
      const result = await mammoth.extractRawText({ path: filePath });
      return (result.value || '').trim();
    }
    if (mimeType === 'text/plain' || ext === '.txt') {
      return (await fs.readFile(filePath, 'utf8')).trim();
    }
    // Images / autres: pas d'OCR ici (peut être ajouté plus tard).
    return '';
  } catch (err) {
    console.error('[extractTextFromFile] error', filePath, err.message);
    return '';
  }
}

async function extractPdf(filePath) {
  // pdfjs-dist ESM build
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const data = new Uint8Array(await fs.readFile(filePath));
  const loadingTask = pdfjs.getDocument({ data, useSystemFonts: true });
  const doc = await loadingTask.promise;
  let text = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items.map((it) => it.str).filter(Boolean);
    text += strings.join(' ') + '\n';
  }
  return text.trim();
}
