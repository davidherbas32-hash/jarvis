# J.A.R.V.I.S.

Un asistente de IA estilo Tony Stark: un agente orquestador ("Jarvis") que delega
en varios sub-agentes especializados, con una interfaz web tipo HUD, chat de texto
y voz (entrada y salida).

## Arquitectura

- **`server/`** — backend en Node.js + TypeScript + Express.
  - `src/orchestrator.ts` — el agente Jarvis: usa la API de Google Gemini
    (`@google/genai`, modelo `gemini-flash-latest`) con *function calling* para
    decidir si responde directo o delega en un sub-agente. Gemini tiene un nivel
    gratuito sin tarjeta de crédito, a diferencia de la API de Anthropic.
  - `src/agents/` — sub-agentes especializados que el orquestador puede invocar:
    - `webSearch.ts` — búsqueda web (DuckDuckGo Instant Answer, sin API key).
    - `code.ts` — ejecución de JavaScript en una sandbox (`vm` de Node, con timeout).
    - `weatherNews.ts` — clima (wttr.in, sin API key) y noticias (requiere un
      proveedor configurado; por ahora responde honestamente que no está conectado).
    - `memory.ts` — recordar/recuperar notas, persistidas en `server/data/memory.json`.
  - `src/routes/chat.ts` — `POST /api/chat`, valida la petición y llama al orquestador.
- **`client/`** — frontend en React + Vite + TypeScript, con estética HUD (arc
  reactor animado, acentos cian sobre fondo oscuro), micrófono (Web Speech API)
  y respuestas habladas (`speechSynthesis`), con botón de silencio.

El contrato entre ambos está documentado en [`API_CONTRACT.md`](./API_CONTRACT.md).

## Requisitos

- Node.js 18+
- Una API key de Google Gemini (gratis, sin tarjeta) — https://aistudio.google.com/apikey

## Puesta en marcha

```bash
npm install
```

```bash
cp server/.env.example server/.env
```

Edita `server/.env` y coloca tu `GEMINI_API_KEY` (sacala gratis en
https://aistudio.google.com/apikey, no pide tarjeta).

En dos terminales:

```bash
npm run dev:server
```

```bash
npm run dev:client
```

Abre la URL que imprime Vite (por defecto `http://localhost:5173`). El cliente
hace proxy de `/api` hacia el backend en `http://localhost:8787`.

## Build de producción

```bash
npm run build
```

Compila `server/` (TypeScript → `server/dist`) y `client/` (Vite → `client/dist`).

## Desplegar en la nube (URL pública para la app de Android)

La app de Android no puede correr el backend en el teléfono, así que necesita
un servidor Jarvis con una dirección a la que el celular llegue. La forma más
simple de tener esa dirección desde cualquier lugar (no solo tu WiFi) es
desplegar el `Dockerfile` de este repo en [Render](https://render.com):

1. En Render: **New +** → **Blueprint**, conecta este repositorio de GitHub.
   Render detecta `render.yaml` automáticamente.
2. Al crear el servicio te va a pedir la variable `GEMINI_API_KEY` (sacala
   gratis, sin tarjeta, en https://aistudio.google.com/apikey) — pégala ahí
   (nunca la compartas en un chat ni la subas al repo).
3. Cuando termine el deploy, Render te da una URL pública tipo
   `https://jarvis-xxxx.onrender.com`.
4. En la app de Android (o en el navegador), abre el panel "⚙" y pega esa URL.

El Dockerfile empaqueta el servidor con `esbuild` (el mismo enfoque que usa el
build de Electron) y sirve el cliente ya compilado desde el mismo origen, así
que esa misma URL también funciona como la versión web/PWA de Jarvis. El plan
gratis de Render "duerme" el servicio tras inactividad — el primer mensaje
después de un rato puede tardar ~30-60s mientras despierta.

## App de Android (Capacitor)

El cliente también se empaqueta como app nativa de Android con
[Capacitor](https://capacitorjs.com/), en `client/android/`. A diferencia del
build web/PWA/Electron, la app de Android no tiene un backend same-origin: es
un cliente ligero que guarda la URL de un servidor Jarvis accesible por red
(PC, servidor en casa, VPS) usando el mismo panel de ajustes "⚙" que ya existe
en la web, que persiste la URL en `localStorage` (ver `client/src/config.ts`).

```bash
cd client
npm run build
npx cap sync android
```

Luego abre `client/android/` en Android Studio, o genera el APK de debug
directamente con Gradle (requiere el Android SDK instalado):

```bash
cd client/android
./gradlew assembleDebug
```

En el primer arranque de la app, abre el panel "⚙" e introduce la dirección
de tu servidor Jarvis (por ejemplo `http://192.168.1.10:8787`). La entrada de
voz (micrófono) puede no estar disponible en el WebView de Android aunque
funcione en Chrome de escritorio; el botón se deshabilita solo en ese caso.

## Notas de seguridad

- La ejecución de código (`run_code`) está limitada a JavaScript en una sandbox
  restringida (`vm` de Node, sin `require`/`process`/filesystem, con timeout) —
  no ejecuta código arbitrario del sistema.
- Ningún sub-agente inventa resultados cuando no tiene una fuente real: si una
  API no está disponible o no hay clave configurada, responde indicándolo.
- La app de Android permite tráfico HTTP sin cifrar (`usesCleartextTraffic`)
  porque el caso típico es un servidor Jarvis self-hosted en la LAN sin TLS
  (p. ej. `http://192.168.x.x:8787`); es un tradeoff aceptado para ese
  escenario, ya que el host lo escribe explícitamente el usuario en el panel
  de ajustes y no es descubierto automáticamente.
