# J.A.R.V.I.S.

Un asistente de IA estilo Tony Stark: un agente orquestador ("Jarvis") que delega
en varios sub-agentes especializados, con una interfaz web tipo HUD, chat de texto
y voz (entrada y salida).

## Arquitectura

- **`server/`** — backend en Node.js + TypeScript + Express.
  - `src/orchestrator.ts` — el agente Jarvis: usa la API de Claude (Anthropic SDK)
    con *tool use* para decidir si responde directo o delega en un sub-agente.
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
- Una API key de Anthropic (Claude) — https://console.anthropic.com/

## Puesta en marcha

```bash
npm install
```

```bash
cp server/.env.example server/.env
```

Edita `server/.env` y coloca tu `ANTHROPIC_API_KEY`.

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

## Notas de seguridad

- La ejecución de código (`run_code`) está limitada a JavaScript en una sandbox
  restringida (`vm` de Node, sin `require`/`process`/filesystem, con timeout) —
  no ejecuta código arbitrario del sistema.
- Ningún sub-agente inventa resultados cuando no tiene una fuente real: si una
  API no está disponible o no hay clave configurada, responde indicándolo.
