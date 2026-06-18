# PROMPT MAESTRO · Rediseño de marca blanca ("white-label") de la plataforma

> **Para usar en Claude Code on the web (Cloud) sobre este mismo repositorio.**
> Copia el bloque de prompt de la sección 2 y pégalo como tarea. El resto del
> documento es referencia/justificación que el agente puede leer del repo.

---

## 0 · Qué se pide y qué NO se pide

**Objetivo:** Producir una plataforma que sea **funcionalmente idéntica** a la
actual (`index.html`, ~13.000 líneas, single-file HTML/CSS/JS vanilla), pero
que **visualmente sea irreconocible** como la misma app. Un usuario final que
conozca la app original **no debe poder deducir** que se trata del mismo
producto a partir de la interfaz: nombre distinto, paleta distinta, tipografías
distintas, logo/iconografía distinta, metáfora visual distinta, tono de copy
distinto.

**Se conserva al 100% (sin tocar la lógica):**
- Todos los flujos y vistas: home, consulta pública, contacto, login,
  asistente de denuncia (árbol jurídico → probabilidad CONESA → score de
  riesgo → ubicación/mapa → evidencias → revisión → enviado), mis denuncias,
  perfil, dashboard admin, privacidad/habeas data, seguridad, 404.
- Toda la lógica jurídica (18 delitos Ley 2111/2021, Arts. 328–337A), el
  modelo de riesgo severidad×probabilidad 5×5 (ISO 31000 + CONESA), el
  direccionamiento automático a autoridades, generación de PDF del radicado,
  auditoría, outbox de notificaciones.
- Los recursos y backend existentes: GeoJSON DANE
  (`assets/co-departamentos.geojson`, `assets/co-municipios.geojson`),
  Supabase (URL + anon key), EmailJS, Leaflet + markercluster, jsPDF,
  localStorage local-first, Router por hash, CSP.
- Estructura single-file, rutas (`data-route`), IDs de vistas, contratos de
  datos, esquema SQL, nombres de eventos del Bus, `localStorage` keys.

**NO se pide:** cambiar funcionalidad, agregar/quitar features, refactor de
arquitectura, backend nuevo, ni traducir. Es **reskin total**, no rewrite.

> ⚠️ Esto es un cambio de *tema visual y marca* sobre el mismo código. No es
> ocultar autoría ni evadir nada: el repo y el historial git siguen siendo los
> mismos. El propósito declarado es presentar la misma plataforma bajo una
> segunda identidad de producto (white-label / multimarca).

---

## 1 · Identidad actual a desplazar (inventario de lo que "delata" la app)

El agente debe sustituir **todas** estas señas de identidad. Inventario real
extraído del código:

| Seña | Valor actual | Dónde |
|---|---|---|
| Nombre de marca | **Eco-Complaint** | `<title>`, header (`.brand-name`), footer, og/twitter meta, manifest, apple-* meta, `aria-label`, copys (≈54 ocurrencias) |
| Sistema visual | **"Brote"** | comentarios CSS, `:root` tokens |
| Metáfora/logo | **hoja/brote** (SVG inline en header, favicon data-URI, apple-touch-icon) | `<head>` y `.brand-mark` |
| Color de marca | verde `--brand:#2EAA70` / `--brand-deep:#1F6F4A` / `--brand-light:#4FCE92` | tokens `:root` |
| `theme-color` | `#2EAA70` | meta |
| Fondos | verdes muy claros `--bg:#F8FBF5`, `--bg-subtle:#F1F7ED`, tints `--brand-tint:#E0F3E8` | tokens |
| Tipografías | **Bricolage Grotesque** (display), **Plus Jakarta Sans** (body), **JetBrains Mono** (mono) | Google Fonts link + `--font-*` |
| Radios/sombras | r-pill 999px (botones muy redondeados), sombras verdosas `rgba(15,31,26,…)` | tokens |
| Tono de copy | cálido/ciudadano | textos de vistas |

> El **escudo de riesgo** usa una escala semántica (bajo=verde, medio=ámbar,
> alto=coral, crítico=rojo, extremo=granate). Esa escala es **funcional**, no
> de marca: conviene **mantener la semántica** (verde→rojo = seguro→peligro)
> pero **recalibrar los hex** para que no coincidan con la paleta original.

---

## 2 · PROMPT (copiar y pegar en Cloud Design)

```
ROL: Eres un ingeniero front-end + diseñador de sistema visual. Trabajas sobre
este repositorio (single-file `index.html` + assets). Tu tarea es un REBRANDING
/ RESKIN TOTAL: la app debe quedar funcionalmente idéntica pero visualmente
irreconocible respecto a la versión actual "Eco-Complaint".

REGLA DE ORO: NO modifiques lógica de negocio, flujos, rutas, IDs de vistas,
contratos de datos, llamadas a Supabase/EmailJS/Leaflet/jsPDF, el modelo de
riesgo, el árbol jurídico, ni el esquema SQL. Solo cambian: nombre/marca, copy
de marca, sistema de color, tipografías, logo/iconografía, radios, sombras,
fondos, y el "tono" visual. Si una clase CSS o variable cambia de valor pero
NO de nombre, perfecto. NO renombres selectores ni IDs salvo los textuales de
marca.

NUEVA IDENTIDAD (usa estos valores; son el default — ver sección "PARÁMETROS
DE MARCA" más abajo, son los únicos que el humano puede querer ajustar):
- Nombre de producto: «Centinela Ambiental» (marca corta: «Centinela»).
- Sistema visual interno: «Mineral» (reemplaza todas las menciones a "Brote").
- Metáfora/logo: un escudo/centinela geométrico (NO una hoja). SVG nuevo,
  trazo limpio, sin curvas orgánicas de hoja.
- Paleta primaria: índigo profundo en vez de verde.
    --brand-deep: #1E2A78   (índigo oscuro)
    --brand:      #3B4FD1   (índigo/azul cobalto)  ← reemplaza el verde #2EAA70
    --brand-light:#7C8CF0
    --brand-soft: #CBD2F7
    --brand-tint: #E7EAFB
- Acento cálido (CTA secundaria / highlights): ámbar tostado
    --warm: #E08A1E   --warm-soft: #FBE6C4
- Fondos: neutros fríos, NO verdes:
    --bg: #F7F8FC   --bg-subtle: #EEF0F8   --bg-card: #FFFFFF
- Texto: gris-azulado en vez de verde-negro:
    --text: #14172B   --text-soft: #5A5F75   --text-muted: #8A8FA6
- Líneas: --line: #E4E6F0   --line-strong: #C7CBDD
- theme-color y meta apple/og: #3B4FD1
- ESCALA DE RIESGO (mantener semántica seguro→peligro, recalibrar hex para no
  clonar la original):
    --risk-bajo:   #2BB3A3 (teal)   --risk-medio: #E0A21E (ámbar)
    --risk-alto:   #E2683C (naranja)--risk-critico:#D13B3B (rojo)
    --risk-extremo:#7A1530 (vino)
- Tipografías (cambiar el <link> de Google Fonts y los --font-*):
    --font-display: 'Space Grotesk'   (en vez de Bricolage Grotesque)
    --font-body:    'Inter'           (en vez de Plus Jakarta Sans)
    --font-mono:    'IBM Plex Mono'   (en vez de JetBrains Mono)
- Forma: reduce el aspecto "muy redondeado". Botones --r-pill solo en chips;
  para botones principales usa --r-md (12px). Radios: --r-sm 6px, --r-md 10px,
  --r-lg 14px, --r-xl 20px. Sombras: recalcula los rgba con base en el texto
  índigo (rgba(20,23,43,…)) en vez de verde.

ALCANCE EXACTO DE EDICIÓN:
1. <head>: <title>, meta description, todos los og:* / twitter:* (título,
   descripción, site_name, image alt), application-name, apple-mobile-web-app-
   title, theme-color, el <link> de Google Fonts, y los dos data-URI de icono
   (favicon + apple-touch-icon) → nuevo SVG de escudo en la nueva paleta.
   Conserva los placeholders [USUARIO] y la lógica patchOpenGraphUrls().
   Ajusta cualquier ruta "/Eco-Complaint/" de og:url al nuevo slug.
2. Manifest dinámico (inyectado por Blob): name, short_name, theme_color,
   background_color, icons → nueva marca/paleta.
3. CSS :root (sección "TOKENS"): reemplaza TODOS los valores de color, fuentes,
   radios y sombras por los de la nueva identidad. Renombra el comentario
   "Sistema visual Brote" → "Sistema visual Mineral". NO renombres las VARIABLES
   (--brand, --bg, etc.) para no romper referencias.
4. Header: .brand-mark (SVG hoja → escudo), .brand-name "Eco<span>-Complaint</span>"
   → "Centinela<span> Ambiental</span>", aria-label.
5. Footer: <strong>Eco-Complaint</strong> y el tagline.
6. Todo copy de marca visible que diga "Eco-Complaint" / "Eco" / "Brote" en
   vistas, toasts, PDF del radicado (encabezado/pie del jsPDF), emails/plantilla
   EmailJS, textos de privacidad/seguridad/contacto. Busca exhaustivamente
   (case-insensitive) "eco-complaint", "ecocomplaint", "brote".
7. Cualquier color hex hardcodeado fuera de :root que sea verde de marca
   (#2EAA70, #1F6F4A, #4FCE92, #C7EAD6, #E0F3E8, #2EAA70 en gradientes/SVG/PDF)
   → mapéalo a su equivalente índigo. Revisa gradientes (linear-gradient con
   verdes), el color de marcadores Leaflet, y colores en la generación de PDF.

PROHIBIDO (para que la app no se "delate"):
- Dejar cualquier verde de marca, la palabra "Eco", "Complaint" o "Brote"
  visible en UI, PDF, emails, meta tags o manifest.
- Dejar Bricolage Grotesque / Plus Jakarta Sans / JetBrains Mono cargándose.
- Reutilizar el SVG de hoja en logo/favicon.
- Cambiar textos jurídicos (artículos, delitos, autoridades) — esos son
  contenido funcional, no marca.

VERIFICACIÓN (hazla antes de terminar):
- `node scripts/check-syntax.mjs` pasa.
- grep case-insensitive de "eco-complaint|ecocomplaint|brote" → 0 resultados en
  texto visible (los comentarios de código históricos pueden quedar si no
  afectan UI, pero preferible limpiarlos).
- grep de los hex verdes de marca (#2EAA70|#1F6F4A|#4FCE92|#C7EAD6|#E0F3E8) → 0.
- grep de "Bricolage|Plus Jakarta|JetBrains" → 0.
- La app abre, navega entre las 18 vistas, genera el PDF del radicado con la
  nueva marca, y el mapa/consulta pública funcionan igual que antes.
- Captura mental: ¿un usuario de la app vieja reconocería esta? Debe ser NO.

ENTREGABLE: cambios commiteados en la rama de trabajo con mensaje claro
(p.ej. "feat: rebranding marca blanca «Centinela Ambiental» (reskin total)") y
un breve resumen de qué se cambió y la verificación ejecutada.
```

---

## 3 · PARÁMETROS DE MARCA (lo único ajustable por el humano)

Si quieres otra identidad, cambia SOLO esta tabla en el prompt y el resto se
deriva. Tres opciones llave-en-mano, todas suficientemente lejos del verde
original:

| Parámetro | Opción A · «Centinela» (índigo) | Opción B · «Vigía Cívica» (granate/arena) | Opción C · «Hidria» (teal/grafito) |
|---|---|---|---|
| `--brand` | `#3B4FD1` | `#9E2A3B` | `#0E7C86` |
| `--brand-deep` | `#1E2A78` | `#5E1622` | `#0A4A52` |
| `--warm` (acento) | `#E08A1E` | `#C9912E` | `#E8743B` |
| `--bg` | `#F7F8FC` | `#FBF6F0` | `#F2F6F6` |
| `--text` | `#14172B` | `#2A1418` | `#10211F` |
| Display font | Space Grotesk | Fraunces | Sora |
| Body font | Inter | Source Sans 3 | Manrope |
| Mono font | IBM Plex Mono | Spline Sans Mono | IBM Plex Mono |
| Metáfora logo | escudo/centinela | balanza/ojo cívico | gota/cauce geométrico |

Default recomendado: **Opción A** (mayor contraste con el verde original y
tipografías muy distintas a las actuales).

---

## 4 · Mapa de cambios por vista (checklist para el agente)

- **`<head>`** — title, meta description, og/twitter (×8), application-name,
  apple-* (×3), theme-color, link Google Fonts, favicon + apple-touch-icon SVG.
- **Tokens `:root`** — toda la paleta, `--font-*`, radios, sombras; comentario
  "Brote"→"Mineral".
- **Header (`view`s no; layout)** — `.brand`, `.brand-mark` SVG, `.brand-name`,
  aria-label.
- **Footer** — nombre + tagline + (no tocar enlaces legales de ruta).
- **`#view-home`** — hero/headline de marca (copy), no el contenido jurídico.
- **`#view-consulta`** — colores de mapa/markers/clusters y leyenda de riesgo.
- **`#view-login`, `#view-profile`, `#view-citizen-mine`** — sin marca verde.
- **Asistente `#view-citizen-report` → `#view-sent`** — botones (radios), barra
  de progreso, badges de severidad/banda (recalibrar hex), copy "enviado".
- **`#view-admin`** — pills/estados, gráficos, badges.
- **`#view-privacidad`, `#view-seguridad`, `#view-contacto`, `#view-404`** —
  nombre de marca en el cuerpo.
- **PDF (jsPDF)** — encabezado, pie, color de acento, nombre de la plataforma.
- **EmailJS** — plantilla/asunto/firma con la nueva marca (ver
  `docs/fase-3-emailjs-template-guide.md`).
- **Manifest dinámico** — name/short_name/colores/icons.

---

## 5 · Criterios de aceptación

1. `node scripts/check-syntax.mjs` → OK.
2. `grep -i 'eco-complaint\|ecocomplaint\|brote'` en UI/PDF/meta/manifest → 0.
3. `grep '#2EAA70\|#1F6F4A\|#4FCE92\|#C7EAD6\|#E0F3E8'` → 0.
4. `grep 'Bricolage\|Plus Jakarta\|JetBrains'` → 0.
5. Las 18 vistas cargan y operan idénticas; PDF y mapa funcionan.
6. Prueba de reconocimiento: un usuario de la app original **no** identifica
   visualmente que es el mismo producto (nombre, color, tipografía, logo y
   metáfora son todos distintos).
7. Cero cambios en lógica jurídica, modelo de riesgo, rutas, IDs, contratos de
   datos y backend.
