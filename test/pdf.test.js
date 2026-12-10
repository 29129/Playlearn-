import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/generate.js';
import { decodePdf, extractPdf } from '../lib/pdf.js';

// A tiny PDF with real byte offsets, one shared content stream and selectable text.
function pdfFixture(content = 'La friccion reduce el recorrido del carro.', pageCount = 1) {
 const pages = Array.from({ length: pageCount }, (_, i) => i + 5);
 const stream = content ? 'BT /F1 18 Tf 50 700 Td (' + content + ') Tj ET' : '0 0 m 10 10 l S';
 const objects = [
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [' + pages.map(i => i + ' 0 R').join(' ') + '] /Count ' + pageCount + ' >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  '<< /Length ' + Buffer.byteLength(stream) + ' >>\nstream\n' + stream + '\nendstream',
  ...pages.map(() => '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents 4 0 R >>')
 ];
 let pdf = '%PDF-1.4\n';
 const offsets = objects.map((object, index) => {
  const offset = Buffer.byteLength(pdf);
  pdf += index + 1 + ' 0 obj\n' + object + '\nendobj\n';
  return offset;
 });
 const xref = Buffer.byteLength(pdf);
 pdf += 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n'
  + offsets.map(offset => String(offset).padStart(10, '0') + ' 00000 n \n').join('')
  + 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
 return Buffer.from(pdf);
}

test('extracts selectable text and rejects invalid encoding, corrupt PDFs, scans and excessive input', async () => {
 const buffer = pdfFixture();
 assert.deepEqual(decodePdf(buffer.toString('base64')), buffer);
 assert.match(await extractPdf(buffer), /friccion reduce/);
 assert.throws(() => decodePdf('data:application/pdf;base64,abc'), /PDF válido/);
 assert.throws(() => decodePdf('A'.repeat(3_000_000)), /2 MiB/);
 await assert.rejects(extractPdf(Buffer.from('%PDF-1.4\ninvalid')), /No se pudo extraer/);
 await assert.rejects(extractPdf(pdfFixture('')), /texto seleccionable/);
 await assert.rejects(extractPdf(pdfFixture('Texto', 21)), /20 páginas/);
});

test('PDF generation sends extracted text to OpenAI and stores the original or a private text fallback', async t => {
 const previous = { ...Object.fromEntries(['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'OPENAI_API_KEY'].map(name => [name, process.env[name]])) };
 t.after(() => {
  for (const [key, value] of Object.entries(previous)) {
   if (value === undefined) delete process.env[key];
   else process.env[key] = value;
  }
 });
 Object.assign(process.env, {
  SUPABASE_URL: 'https://storage.example.test', SUPABASE_SERVICE_ROLE_KEY: 'test', OPENAI_API_KEY: 'test'
 });
 const buffer = pdfFixture();
 const game = { title: 'Rampa', mission: 'Detén el carro.', lesson: 'Una superficie rugosa disipa energía.', theme: 'lab', turns: 3, mechanic: { type: 'experiment', min: 9, max: 11 } };
 for (const allowPdf of [true, false]) {
  const uploaded = [];
  let sourcePath;
  const fetchMock = t.mock.method(globalThis, 'fetch', async (input, options) => {
   const request = new Request(input, options);
   const { hostname, pathname } = new URL(request.url);
   if (hostname === 'api.openai.com') {
    const body = await request.json();
    assert.match(body.messages[1].content, /friccion reduce/);
    assert.ok(!body.messages[1].content.includes(buffer.toString('base64')));
    return Response.json({ choices: [{ message: { content: JSON.stringify(game) } }] });
   }
   if (pathname.endsWith('/rpc/reserve_generation')) return Response.json(true);
   if (pathname.includes('/object/playlearn-sources/')) {
    const type = request.headers.get('content-type');
    uploaded.push(type);
    if (type === 'application/pdf') {
     assert.deepEqual(Buffer.from(await request.arrayBuffer()), buffer);
     if (!allowPdf) return Response.json({ statusCode: '400', error: 'InvalidMimeType', message: 'mime type application/pdf is not supported' }, { status: 400 });
    } else assert.match(await request.text(), /friccion reduce/);
    return Response.json({ Key: pathname });
   }
   if (pathname.endsWith('/rest/v1/learning_games')) {
    sourcePath = (await request.json()).source_path;
    return new Response(null, { status: 201 });
   }
   assert.fail(pathname);
  });
  try {
   const res = { status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
   await handler({ method: 'POST', body: { pdf: buffer.toString('base64') } }, res);
   assert.equal(res.code, 200);
   assert.deepEqual(res.body.game, game);
   assert.equal(res.body.sourceFormat, allowPdf ? 'pdf' : 'text');
   assert.equal(sourcePath, res.body.id + (allowPdf ? '.pdf' : '.txt'));
   assert.deepEqual(uploaded, allowPdf ? ['application/pdf'] : ['application/pdf', 'text/plain']);
  } finally {
   fetchMock.mock.restore();
  }
 }
});
