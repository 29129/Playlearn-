import { MAX_PDF_BYTES, MAX_PDF_PAGES, MAX_SOURCE_CHARS } from './source-limits.js';

export class PdfError extends Error {}

export function decodePdf(encoded) {
 const maxEncoded = 4 * Math.ceil(MAX_PDF_BYTES / 3);
 if (typeof encoded !== 'string' || !encoded.length) throw new PdfError('Adjunta un PDF válido.');
 if (encoded.length > maxEncoded) throw new PdfError('El PDF supera el límite de 2 MiB.');
 const data = Buffer.from(encoded, 'base64');
 if (data.length > MAX_PDF_BYTES) throw new PdfError('El PDF supera el límite de 2 MiB.');
 if (data.toString('base64') !== encoded || data.subarray(0, 5).toString('ascii') !== '%PDF-') {
  throw new PdfError('El archivo no es un PDF válido.');
 }
 return data;
}

export async function extractPdf(data) {
 const [{ getDocument, VerbosityLevel }, pdfWorker] = await Promise.all([
  import('pdfjs-dist/legacy/build/pdf.mjs'),
  import('pdfjs-dist/legacy/build/pdf.worker.mjs')
 ]);
 // Explicitly include the Node worker in the serverless function's file trace.
 globalThis.pdfjsWorker ??= pdfWorker;
 const task = getDocument({
  data: Uint8Array.from(data),
  isEvalSupported: false,
  useSystemFonts: false,
  useWasm: false,
  verbosity: VerbosityLevel.ERRORS,
  stopAtErrors: true
 });
 try {
  const document = await task.promise;
  if (document.numPages > MAX_PDF_PAGES) throw new PdfError('El PDF supera el límite de 20 páginas.');
  const pages = [];
  let remaining = MAX_SOURCE_CHARS;
  for (let number = 1; number <= document.numPages && remaining > 0; number++) {
   const page = await document.getPage(number);
   const content = await page.getTextContent();
   let text = '';
   for (const item of content.items) {
    if (typeof item.str !== 'string') continue;
    text += (item.str + (item.hasEOL ? '\n' : ' ')).slice(0, remaining - text.length);
    if (text.length >= remaining) break;
   }
   pages.push(text);
   remaining -= text.length;
   page.cleanup();
  }
  const text = pages.join('\n').trim().slice(0, MAX_SOURCE_CHARS);
  if (text.length < 10) {
   throw new PdfError('El PDF no contiene suficiente texto seleccionable. Si es un escaneo, usa OCR o adjunta TXT/Markdown.');
  }
  return text;
 } catch (error) {
  if (error instanceof PdfError) throw error;
  if (error.name === 'PasswordException') throw new PdfError('El PDF está protegido por contraseña.');
  throw new PdfError('No se pudo extraer el texto. Comprueba que el PDF se abre correctamente.');
 } finally {
  await task.destroy();
 }
}
