# Eco-Complaint · Auditoría crítica de bugs

**Versión auditada:** v0.28.1 → correcciones en **v0.29.0**
**Fecha:** 28 de mayo de 2026
**Alcance:** revisión crítica del archivo único `index.html` (~14.300 líneas) + `404.html` + schema SQL.
**Método:** lectura dirigida del código real por dominios funcionales (capa de datos/sync/outbox, lógica de riesgo, auth/router/admin, flujo de denuncia/PDF/vistas públicas), verificación manual de los hallazgos críticos contra el código y el schema.

> Esta auditoría complementa `fase-5-auditoria-preproduccion.md`. Hallazgo transversal: aquella auditoría declaró XSS como *"cubierto · helper de escape obligatorio"*, pero quedaban múltiples sinks sin escapar explotables por un denunciante anónimo. Combinado con la CSP `script-src 'unsafe-inline'` (necesaria por el ADR-01 single-file), no había red de seguridad.

---

## 1. Críticos — CORREGIDOS

### C1 · XSS almacenado anónimo → admin (varios sinks)
Un denunciante **sin cuenta** podía inyectar HTML/JS vía `reporter_description`, `location.text` (dirección libre) y nombre/descripción de evidencia. Esos datos llegaban sin `UI.escapeHtml()` a `innerHTML` en varios puntos:

| Sink | Ubicación | Severidad del vector |
|---|---|---|
| `/admin/outbox` · `<pre>${m.body}</pre>` (body con `location.text` + `reporter_description` crudos de `buildEmailBody`) | `Admin.outbox` drawer | **El peor**: cruza privilegios, persistido, se ejecuta en sesión admin |
| Detalle de denuncia · `r.location.text`, `r.location.source` | `Admin.reports.detailHtml` | alto |
| Tabla outbox · `m.to`, `m.subject`, `m.report_radicado`, `m.last_error` | `Admin.outbox` | medio |
| `Review`/`SentView` · `location.text`, `ev.name`, descripción, correo maestro | `Review.buildSummaryHtml` | alto (persistido) |
| `Modal.confirm` · `title`/`body` | `Modal.confirm` | medio |
| `/contacto` · campos de `config.contact` | `Contact.render` | medio (config admin) |
| `hbars` (municipio vía Nominatim), `tree_path` | `Admin.Charts.hbars`, `detailHtml` | bajo (defensa en profundidad) |

**Corrección:** `UI.escapeHtml()` aplicado en todos los sinks anteriores. El helper ya existía y es correcto (cubre `& < > " '`).

### C2 · Outbox "fuente de verdad en BD" rota (columna inexistente)
`Outbox.fromServer` consultaba `.select('… ts …')` / `.order('ts')` / `row.ts`, pero la tabla `audit_log` define la columna **`timestamp`** (`docs/fase-1-schema.sql:87`, índice `idx_audit_log_timestamp`). PostgREST devolvía 400 → la función **siempre** caía a `source:'local-fallback'`. La feature estrella de v0.28.0 (que el admin viera el outbox de todos los browsers) nunca funcionó.

**Corrección:** `ts` → `timestamp` en las 3 ocurrencias.

---

## 2. Altos — CORREGIDOS

- **A1 · Doble envío de notificaciones.** `Outbox.processQueue` no tenía lock; dos invocaciones solapadas (auto-envío tras `Report.send` + botón "Procesar cola ahora", o dos denuncias seguidas) capturaban el mismo snapshot y enviaban el correo dos veces (EmailJS sin idempotency key). → Lock `_processing` compartido por `processQueue` y `retry`, más re-lectura del estado del item antes de marcarlo `sending`.
- **A2 · Correos atascados en `sending`.** Si la pestaña se cerraba a mitad del `await`, el item quedaba en `sending` y nunca se reintentaba. → `processQueue` recupera huérfanos (`sending`→`pending`) al arrancar; el botón "Procesar cola ahora" reprocesa también los `failed` (antes no hacía nada si solo había fallidos).
- **A3 · CSV injection en exportaciones admin.** Celdas que empiezan con `= + - @` se ejecutaban como fórmula en Excel/Sheets; solo se entrecomillaban las que tenían coma. → Helper `csvCell` que neutraliza fórmulas (prefijo `'`) y entrecomilla/escapa todas las celdas.
- **A4 · Wizard saltable.** Deep-link a `#/denunciar/revision` saltándose el paso de probabilidad radicaba denuncias con `band`/`score` `undefined` y **sin autoridades notificadas**. → Guard de integridad en `Review.render` y al inicio de `Report.send` (antes del rate limit).
- **A5 · Cold-start expulsaba al admin.** El watchdog de 4s liberaba el router aunque `Auth.restore()` de Supabase aún no resolviera (cold start 10-30s), botando al admin legítimo a home y perdiendo la ruta. → Nuevo `Router.authTimeout()` que conserva `_pendingRoute`; `authReady()` recupera la ruta cuando restore termina; watchdog subido a 8s.
- **A6 · Evidencia perdida en silencio por cuota.** En modo localStorage, al exceder la cuota `Persist.set` devolvía `false` y la evidencia "desaparecía" al re-leer el draft. → `Evidence.addFile` verifica el retorno, revierte el push y avisa al usuario.

---

## 3. Medios — CORREGIDOS

- **M1 · Autoridades duplicadas** en el resultado y el comprobante (el modelo acumulativo + `config.authorities` pre-incluido mostraba `car-regional` 2-3 veces). → Dedup de correos entre tarjetas vía `Set` compartido; cada banda muestra solo sus correos nuevos. La entrega por email ya estaba deduplicada.
- **M2 · Latitud 0** (ecuador · Putumayo/Amazonas, territorio válido) se reemplazaba por Bogotá al rehidratar el mapa por uso de `||`. → Validación con `typeof === 'number'`.
- **M4 · Dashboard crasheaba con `created_at` null** (`Stats.today`/`byDay`). → Guards `(r.created_at || '')`.
- **M5 · Dashboard/nav crasheaba con `session.name` undefined.** → Guards y fallback a email.
- **M6 · `delitos[art]` sin guard** en `PdfGen` y `Report.send` (TypeError abortaba PDF/envío). → `delitos[art] || {}` con valores por defecto.
- **M8 · PDF corrompía emoji/no-Latin1.** → Helper `pdfSafe` translitera (conserva acentos del español, degrada el resto). Embeber una fuente Unicode completa se descartó por el peso en single-file.
- **M7 · Cambio de estado "resuelta"** ahora pide confirmación (`Modal.confirm`).
- **M9 · Logout** en Supabase ya no vacía todos los reports: conserva los `_pending_supabase_sync` (no sincronizados) para no perder denuncias del ciudadano.
- **M10 · Config stale.** `auth:login` ahora re-ejecuta `ConfigRepo.refresh()` para no seguir encolando a autoridades viejas tras un cambio de otro admin.

---

## 4. Bajos — CORREGIDOS

- `Probability.compute` valida que las 5 respuestas sean enteros 1-5; un `NaN` ya no se clasifica silenciosamente como banda **BAJA**.
- `audit_log` ya no fabrica `ip: '127.0.0.1'` para usuarios logueados (queda `null`; el cliente no puede conocer su IP real — dato relevante para la trazabilidad de la tesis).
- `404.html` maneja la raíz del repo sin slash final (`/repo` → `#/`).
- Fuga de listener Esc al reabrir el drawer admin sin cerrar el anterior → cleanup previo en `openDrawer`.
- `Math.max([])` = `-Infinity` con `delitos` vacío en `buildSummaryHtml` → guard.
- `byBand` ya no crea claves para bandas desconocidas (consistencia de totales).
- `Report.send` ya loguea los errores del auto-procesado del outbox (antes `.catch(()=>{})` mudo).
- `_friendlyError` (Reports/Config) ya no accede a `.message` sobre un posible `undefined`.

---

## 5. Pendientes — DOCUMENTADOS (requieren decisión / arquitectura)

Estos hallazgos no se corrigieron mecánicamente porque implican decisiones de diseño o cambios estructurales que conviene acordar:

- **Control de acceso admin solo client-side.** `Auth.isAdmin()` confía en el `role` de la sesión persistida en `localStorage`, manipulable en modo local. Mitigación real: garantizar que **toda** mutación admin en Supabase esté cubierta por RLS server-side (defensa en profundidad) y recomputar el rol desde el backend en `restore()`. En modo local puro es un prototipo demo, asumido como tal.
- **Race de escrituras concurrentes a `localStorage`.** Patrón read-modify-write no atómico en `Outbox.update`/`Audit.log`/`Report.send` combinado con el handler Realtime que reescribe el array `reports` completo. Mitigado parcialmente (lock de outbox, logout preserva pendientes), pero una solución robusta requiere serializar las mutaciones por clave o que el handler Realtime haga merge en vez de sobrescribir.
- **Fallback geográfico por bounding-box** (`GeoLookup.lookupDepartment`, Fase 2): asigna departamento a puntos en océano/frontera si caen en un único bbox rectangular. Quitarlo mejora precisión pero puede reducir cobertura de islas (San Andrés). Decisión de producto.
- **Municipios homónimos** (varias "La Unión", "Albania"…) se agregan bajo una sola fila en el dashboard por usar el nombre como clave en vez de `departamento|municipio`.
- **`audit_log` inflado** por replicar cada estado transitorio del outbox; conviene replicar solo `enqueue` y el estado terminal, o usar `upsert` por `entity_id`.

---

## 6. Verificado y SIN bug

- Privacidad de `/consulta`: la proyección pública (`ReportsRepo.publicLookup` local y view `reports_public`) limita a 5 campos seguros; NO filtra `user_id`/email/IP/ubicación exacta/evidencias/descripción.
- Severidades por artículo (17) y umbrales de banda coinciden con RDMAP §2; pesos CONESA suman 1.00.
- `Backend.client()` resuelve correctamente el lock anti-doble-GoTrue.
- `Persist.get` parsea JSON dentro de try/catch con fallback (datos corruptos no rompen el arranque).
- Orden lat/lng en GeoJSON/Nominatim correcto.
- Object URLs (export Habeas Data, descargas) se revocan.
