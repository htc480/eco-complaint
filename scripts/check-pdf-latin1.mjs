/* ============================================================
   Lint de caracteres no-Latin-1 en el PDF · Eco-Complaint
   ============================================================
   jsPDF usa fuentes built-in (Helvetica/Courier) con codificación
   Latin-1 (0-255). Un carácter fuera de ese rango (emoji, '✓', '⚠',
   flechas, em-dash, comillas tipográficas) NO solo sale como caja:
   rompe la codificación de TODA la línea y produce basura con '&'.

   Regla: toda llamada doc.text(...) cuyo argumento contenga un carácter
   con codePoint > 255 DEBE pasar por PdfGen._pdfSafe (alias pdfSafe), que
   translitera/elimina esos caracteres. Este lint falla si encuentra una
   línea doc.text con un carácter > 255 que no use pdfSafe.

   Nota: los caracteres Latin-1 (≤ 255: áéíóúñ ü ° · » etc.) son válidos y
   NO requieren pdfSafe · jsPDF los renderiza bien.
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').split('\n');

const offenders = [];
html.forEach((line, idx) => {
  if (!line.includes('doc.text(')) return;
  const bad = [];
  for (const ch of line) if (ch.codePointAt(0) > 255) bad.push(ch);
  if (bad.length && !line.includes('pdfSafe')) {
    offenders.push({ line: idx + 1, chars: Array.from(new Set(bad)).join(''), text: line.trim().slice(0, 100) });
  }
});

if (offenders.length) {
  console.log('✗ doc.text con caracteres no-Latin-1 sin pdfSafe:');
  offenders.forEach(o => console.log(`  - L${o.line} [${o.chars}] :: ${o.text}`));
  console.log('\nEnvuelve el argumento con pdfSafe(...) o usa equivalentes Latin-1.');
  process.exit(1);
}
console.log('✓ Sin caracteres no-Latin-1 sin sanitizar en doc.text del PDF.');
