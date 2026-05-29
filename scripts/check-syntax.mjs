/* ============================================================
   Verificación de sintaxis de los scripts inline · Eco-Complaint
   ============================================================
   index.html es un único archivo con todo el JS inline. Sin build
   step ni linter, un error de sintaxis solo se descubre al abrir la
   app. Este script compila (sin ejecutar) cada bloque <script> no-src
   y no-module de index.html y 404.html con vm.Script y falla si hay
   error de sintaxis. Pensado para CI.
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const FILES = ['index.html', '404.html'];

/* Devuelve [{ attrs, code, line }] de cada <script> del HTML.
   Neutraliza los comentarios HTML (que pueden contener la palabra
   <script> como texto) reemplazándolos por espacios y conservando los
   saltos de línea, para que el regex no capture falsos bloques ni se
   desplacen los números de línea. */
function inlineScripts(rawHtml) {
  const html = rawHtml.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '));
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  const out = [];
  let m;
  while ((m = re.exec(html)) !== null) {
    const attrs = m[1] || '';
    const code = m[2] || '';
    const line = html.slice(0, m.index).split('\n').length;
    out.push({ attrs, code, line });
  }
  return out;
}

let total = 0;
const failures = [];

for (const file of FILES) {
  const full = path.join(ROOT, file);
  if (!fs.existsSync(full)) continue;
  const html = fs.readFileSync(full, 'utf8');
  const blocks = inlineScripts(html);
  blocks.forEach((b, i) => {
    /* Saltar scripts externos (src=) y módulos ESM (pueden tener
       top-level await / import, que vm.Script no compila). */
    if (/\bsrc\s*=/.test(b.attrs)) return;
    if (/\btype\s*=\s*["']?module/.test(b.attrs)) return;
    if (!b.code.trim()) return;
    total++;
    try {
      new vm.Script(b.code, { filename: `${file}#script@L${b.line}` });
      console.log(`  ✓ ${file} · script @L${b.line} (${b.code.length} chars)`);
    } catch (e) {
      failures.push(`${file} @L${b.line}: ${e.message}`);
      console.log(`  ✗ ${file} · script @L${b.line}: ${e.message}`);
    }
  });
}

console.log('\n──────────────────────────────────────');
console.log(`Sintaxis: ${total - failures.length}/${total} bloques OK`);
if (failures.length) {
  failures.forEach(f => console.log('  - ' + f));
  process.exit(1);
}
console.log('✓ Todos los bloques <script> inline compilan.');
