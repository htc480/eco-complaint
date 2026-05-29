/* ============================================================
   Verificación del flujo de evidencias · Eco-Complaint
   ============================================================
   Corre headless (Node, sin navegador) cargando el JS real de
   index.html en un sandbox vm con stubs mínimos del DOM, en modo
   localStorage (sin red). Verifica, sobre el código de producción:

     1. _dataUrlToBlob convierte un data URL a Blob SIN usar fetch()
        (regresión del bug de CSP que rompía la subida de evidencias).
     2. La evidencia se carga en el radicado (Report.send → reports).
     3. La evidencia llega al correo (buildEmailBody / outbox la incluye).
     4. El radicado es consultable (publicLookup lo encuentra) y la
        proyección pública NO filtra la evidencia (privacy by design).

   No depende de Supabase, EmailJS, Leaflet ni red. Pensado para CI.
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

let passed = 0;
const failures = [];
function check(name, cond, detail) {
  if (cond) { passed++; console.log('  ✓ ' + name); }
  else { failures.push(name + (detail ? ' · ' + detail : '')); console.log('  ✗ ' + name + (detail ? ' · ' + detail : '')); }
}

/* ---- 1 · Extraer el bloque <script> principal (el que define Persist) ---- */
function extractMainScript(html) {
  const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
  let m, best = null;
  while ((m = re.exec(html)) !== null) {
    if (m[1].includes('const Persist')) { best = m[1]; break; }
  }
  if (!best) throw new Error('No se encontró el bloque <script> principal (const Persist)');
  return best;
}

/* ---- 2 · Sandbox mínimo de navegador ---- */
function makeElementStub() {
  const handler = {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === 'style' || prop === 'dataset') return (target[prop] = {});
      if (prop === 'classList') return { add(){}, remove(){}, toggle(){}, contains(){ return false; } };
      if (prop === 'querySelector') return () => null;
      if (prop === 'querySelectorAll') return () => [];
      if (prop === 'appendChild' || prop === 'removeChild' || prop === 'insertBefore') return (x) => x;
      if (prop === 'addEventListener' || prop === 'removeEventListener' || prop === 'setAttribute'
          || prop === 'removeAttribute' || prop === 'focus' || prop === 'blur' || prop === 'remove'
          || prop === 'click' || prop === 'scrollIntoView') return () => {};
      if (prop === 'getAttribute') return () => null;
      if (prop === 'innerHTML' || prop === 'textContent' || prop === 'value' || prop === 'className') return '';
      if (prop === 'children' || prop === 'childNodes') return [];
      if (prop === 'closest') return () => null;
      return () => {};   /* método desconocido → no-op chainable */
    },
    set(target, prop, val) { target[prop] = val; return true; }
  };
  return new Proxy({}, handler);
}

function makeStore() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    clear: () => map.clear(),
    key: (i) => Array.from(map.keys())[i] || null,
    get length() { return map.size; }
  };
}

function buildSandbox() {
  const el = makeElementStub();
  const documentStub = {
    getElementById: () => makeElementStub(),
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: () => makeElementStub(),
    createElementNS: () => makeElementStub(),
    addEventListener: () => {},
    removeEventListener: () => {},
    body: el, head: el, documentElement: el,
    cookie: ''
  };
  const sandbox = {
    console,
    Date, Math, JSON, Promise, RegExp, Array, Object, String, Number, Boolean, Error,
    Map, Set, WeakMap, WeakSet, Symbol, Intl,
    Uint8Array, Uint16Array, Float64Array, ArrayBuffer, Blob, URL, URLSearchParams,
    TextEncoder, TextDecoder,
    atob, btoa,
    setTimeout, clearTimeout, setInterval, clearInterval,
    parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
    crypto: globalThis.crypto,
    performance: { now: () => Date.now(), timing: { navigationStart: Date.now() } },
    navigator: { userAgent: 'eco-verify/node', geolocation: { getCurrentPosition: () => {} }, onLine: true },
    location: { hash: '#/', search: '', pathname: '/', origin: 'http://localhost', protocol: 'http:', href: 'http://localhost/', replace(){}, assign(){}, reload(){} },
    document: documentStub,
    /* fetch INTENCIONALMENTE lanza · si algún código intenta fetch('data:...')
       (el bug de CSP) o cualquier red en modo local, el test lo detecta. */
    fetch: () => { throw new Error('fetch() no permitido en el harness (posible regresión de CSP / red en modo local)'); },
    Image: class { set src(_v) { if (this.onload) setTimeout(() => this.onload(), 0); } },
    requestAnimationFrame: (cb) => setTimeout(() => cb(Date.now()), 0),
    cancelAnimationFrame: () => {},
    matchMedia: () => ({ matches: false, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} }),
    localStorage: makeStore(),
    sessionStorage: makeStore(),
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
    /* Placeholders · fuerzan modo localStorage (sin Supabase real) */
    __SUPABASE_URL: 'https://TU-PROYECTO.supabase.co',
    __SUPABASE_ANON_KEY: 'PLACEHOLDER',
    __ECO_HAS_MUNICIPIOS: false
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  return sandbox;
}

/* ---- 3 · Cargar el script y exponer los módulos ---- */
const TRAILER = `
;globalThis.__M = { Persist, Store, Bus, Audit, Backend, ReportsRepo, EvidenceRepo,
  ConfigRepo, Metrics, Authorities, Risk, Report, Outbox, EmailService, GeoLookup, I18n, PdfGen };
`;

async function run() {
  const sandbox = buildSandbox();
  vm.createContext(sandbox);
  const code = extractMainScript(HTML) + TRAILER;
  vm.runInContext(code, sandbox, { filename: 'index.html#main', timeout: 15000 });
  const M = sandbox.__M;
  if (!M || !M.Report) throw new Error('Los módulos no se expusieron tras evaluar el script');

  /* Forzar modo localStorage y neutralizar dependencias de GeoJSON/red */
  M.Backend._isPlaceholder = () => true;
  M.GeoLookup.lookupDepartment = () => null;
  M.GeoLookup.lookupMunicipioSync = () => null;
  M.Persist.bootstrap();

  /* ===== TEST 1 · _dataUrlToBlob sin fetch (bug de CSP) ===== */
  console.log('\n[1] EvidenceRepo._dataUrlToBlob (regresión CSP)');
  const sampleBytes = 'hola-evidencia';
  const dataUrl = 'data:image/jpeg;base64,' + btoa(sampleBytes);
  let blob = null, blobErr = null;
  try { blob = await M.EvidenceRepo._dataUrlToBlob(dataUrl); }
  catch (e) { blobErr = e; }
  check('convierte data URL a Blob sin lanzar', !blobErr, blobErr && blobErr.message);
  check('el Blob conserva el mime type', blob && blob.type === 'image/jpeg', blob && blob.type);
  check('el Blob tiene el tamaño correcto', blob && blob.size === sampleBytes.length, blob && ('size=' + blob.size));
  /* Garantía dura: el código fuente ya no usa fetch( en _dataUrlToBlob */
  const fnSrc = M.EvidenceRepo._dataUrlToBlob.toString();
  check('_dataUrlToBlob no usa fetch() en su cuerpo', !/\bfetch\s*\(/.test(fnSrc));

  /* ===== TEST 2-4 · flujo de denuncia con evidencia ===== */
  console.log('\n[2-4] Report.send → reports / correo / consulta por radicado');
  const EV_NAME = 'foto-evidencia-rio.jpg';
  const draft = {
    delitos: ['334'],
    severity: 4, probability: 3, score: 12, band: 'alto',
    probabilityAnswers: [3, 3, 3, 3, 3],
    location: { lat: 4.61, lng: -74.08, source: 'manual_map', text: 'Vertimiento junto al río' },
    evidence: [{ id: 'ev_test1', type: 'image', name: EV_NAME, mime: 'image/jpeg', size: 20480, description: 'humo y vertido', dataUrl: dataUrl }],
    reporter_description: 'Empresa vierte residuos al cauce',
    isAnonymous: true,
    history: [{ node: 'q1', label: 'Contaminación del agua' }]
  };
  M.Persist.set('draft', draft);

  const report = await M.Report.send();
  check('Report.send devuelve un radicado', typeof report.radicado === 'string' && /^ECO-/.test(report.radicado), report.radicado);

  /* (2) evidencia cargada en el radicado persistido */
  const reports = M.Persist.get('reports', []);
  const saved = reports.find(r => r.radicado === report.radicado);
  check('el radicado queda persistido en reports', !!saved);
  check('la evidencia se cargó en el radicado', !!saved && (saved.evidence || []).length === 1, saved && ('n=' + (saved.evidence || []).length));
  check('el nombre de la evidencia se conserva', !!saved && saved.evidence[0].name === EV_NAME, saved && saved.evidence[0] && saved.evidence[0].name);

  /* (3) la evidencia llega al correo (outbox) */
  const outbox = M.Persist.get('outbox', []);
  const mails = outbox.filter(m => m.report_radicado === report.radicado);
  check('se encolaron correos para el radicado', mails.length >= 1, 'n=' + mails.length);
  const anyBodyHasEvidence = mails.some(m => (m.body || '').includes(EV_NAME) || /EVIDENCIA/i.test(m.body || ''));
  check('el correo incluye la evidencia (nombre o sección)', anyBodyHasEvidence);
  const bodyHasRadicado = mails.every(m => (m.body || '').includes(report.radicado));
  check('el correo cita el radicado', bodyHasRadicado);

  /* (4) consultable por radicado + privacidad */
  let lookup = M.ReportsRepo.publicLookup(report.radicado);
  if (lookup && typeof lookup.then === 'function') lookup = await lookup;
  const found = lookup && (lookup.report || lookup.match || lookup.data || lookup);
  const foundRad = found && (found.radicado || (found.report && found.report.radicado));
  check('publicLookup encuentra el radicado', !!found && (foundRad === report.radicado || JSON.stringify(found).includes(report.radicado)), foundRad);
  /* La proyección pública NO debe exponer la evidencia ni la descripción */
  const projJson = JSON.stringify(found || {});
  check('la consulta pública NO filtra el dataUrl de la evidencia', !projJson.includes('base64'));
  check('la consulta pública NO filtra la descripción del denunciante', !projJson.includes('vierte residuos'));

  /* ===== TEST 5 · bucket inexistente NO bloquea (fallback inline) ===== */
  console.log('\n[5] Subida con "Bucket not found" → no bloquea (fallback)');
  /* Simular modo Supabase con un cliente cuyo Storage responde
     "Bucket not found" (el error reportado). EvidenceRepo.upload debe
     devolver { ok:false } SIN lanzar, para que addFile caiga al fallback
     inline y la denuncia siga su curso. */
  M.Backend._isPlaceholder = () => false;
  M.Backend.client = async () => ({
    storage: { from: () => ({ upload: async () => ({ error: { message: 'Bucket not found' } }) }) }
  });
  let up = null, upErr = null;
  try { up = await M.EvidenceRepo.upload(new Blob(['x']), { group: 'draft', mime: 'image/png', ext: 'png' }); }
  catch (e) { upErr = e; }
  check('upload no lanza ante bucket inexistente', !upErr, upErr && (upErr.message || String(upErr)));
  check('upload devuelve ok:false con el error del bucket', !!up && up.ok === false && /bucket not found/i.test(up.error || ''), up && up.error);
  /* Restaurar modo local por si se añaden más tests después */
  M.Backend._isPlaceholder = () => true;

  /* ===== TEST 6 · PdfGen._pdfSafe sanea no-Latin-1 (correos/PDF) ===== */
  console.log('\n[6] PdfGen._pdfSafe (texto del PDF sin basura no-Latin-1)');
  const dirty = '✓ xenzu1001@gmail.com  ·  MAESTRO ⚠ — “x” …';
  const clean = M.PdfGen._pdfSafe(dirty);
  let over255 = false;
  for (const ch of clean) if (ch.codePointAt(0) > 255) over255 = true;
  check('_pdfSafe elimina todo char > Latin-1 (✓, ⚠, …)', !over255, JSON.stringify(clean));
  check('_pdfSafe conserva el correo intacto', clean.includes('xenzu1001@gmail.com') && clean.includes('MAESTRO'));
  check('_pdfSafe conserva acentos del español', M.PdfGen._pdfSafe('Prisión áéíóúñ') === 'Prisión áéíóúñ');
  check('_pdfSafe convierte em-dash a guion', M.PdfGen._pdfSafe('a — b') === 'a - b');

  /* ===== Resumen ===== */
  console.log('\n──────────────────────────────────────');
  console.log(`Resultado: ${passed} OK · ${failures.length} fallos`);
  if (failures.length) {
    console.log('Fallos:');
    failures.forEach(f => console.log('  - ' + f));
    process.exit(1);
  }
  console.log('✓ Flujo de evidencias verificado end-to-end (modo local).');
}

run().catch(e => { console.error('\n✗ Harness falló:', e && e.stack || e); process.exit(1); });
