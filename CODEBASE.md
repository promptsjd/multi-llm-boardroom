# Manifest — Codebase Overview

## What it is

A Chrome extension (Manifest V3) for multi-model idea validation. The user submits an idea and a set of constraints, and the extension manages a "boardroom" of AI advisors (each one a different LLM running in a real browser tab). The workflow is managed copy-paste — no API keys required. The extension generates the prompt, content scripts auto-capture each model's response, and a Judge synthesis layer parses and renders the final analysis.

The product is called **Multi-LLM Boardroom**.

## Tech stack

- TypeScript, no framework in the core or UI layer
- Chrome MV3 service worker + side panel
- `build.mjs` bundles everything to `dist/`
- Vitest for unit tests

## Architecture — the six layers

### 1. Core domain (`src/core/`)
Pure business logic, no Chrome APIs. Safe to unit-test in Node.

- **`types/domain.ts`** — All shared types: `ModelDef`, `SessionConfig`, `ResponseRecord`, `Turn`, `EngineSnapshot`
- **`engine/SessionEngine.ts`** — Orchestrates a session. Tracks history, delegates prompt-building and turn-ordering to the active Mode, exposes `currentTurn()`, `buildCurrentPrompt()`, `submitResponse()`, `isComplete()`, `snapshot()`, and `transcript()`
- **`transcript/Transcript.ts`** — Wraps the history array and enriches each record with parsed confidence/concession signals. Exports to Markdown via `toMarkdown()`
- **`migrations.ts`** — Handles `EngineSnapshot` version upgrades from Chrome storage
- **`config/storageKeys.ts`** — Central constants for `chrome.storage` keys

### 2. Modes (`src/core/modes/`)
A Mode defines the roles, number of rounds, how to build prompts per turn, and how to sequence turns.

- **`Mode.ts`** — Interface: `{ id, label, description, roles[], rounds, buildPrompt(), nextTurn() }`
- **`ModeRegistry.ts`** — `registerMode()`, `getMode()`, `listModes()`
- **`boardroomMode.ts`** — Current only mode. Roles are `advisor-1` through `advisor-4`. Single round (`rounds: 1`), phase = `evaluation`. Supports `revealOpponentIdentity` flag
- **`index.ts`** — Registers boardroomMode on import

### 3. Prompts (`src/core/prompts/`)

- **`PromptTemplate.ts`** — Simple `{variable}` interpolation. Throws on missing variables, ignores extras
- **`templates/boardroomSimple.v1.ts`** — The evaluation prompt. Asks the model to web-search before answering, name real competitors, and output a strict format: `VERDICT` (GO/PIVOT/KILL), `CONFIDENCE`, `SUMMARY`, `EXISTING LANDSCAPE`, `OPPORTUNITIES`, `RISKS`, `KEY ASSUMPTIONS`, `CRITICAL UNKNOWNS`, `WEAKEST POINT`, `RECOMMENDED NEXT STEP`
- **`sentinels.ts`** — Parses `CONCEDE: yes/no` and `CONFIDENCE: low/medium/high` lines from any response (for debate-style future modes)

### 4. Models (`src/core/models/`)

- **`models.ts`** — Static list: ChatGPT, Claude, Gemini, DeepSeek, Grok (with homepage URLs and `urlPatterns` for content script injection)
- **`ModelRegistry.ts`** — `registerModel()`, `getModel()`, `listModels()`
- **`index.ts`** — Registers all models on import

### 5. Platform adapters (`src/platform/`)
Thin Chrome API wrappers that implement the core ports:

- **`ChromeClipboardAdapter`** → `ClipboardPort` (`write(text)`)
- **`ChromeStorageAdapter`** → `StoragePort` (`save(key, value)` / `load(key)`)
- **`ChromeDownloadAdapter`** → `ExportPort` (`saveMarkdown(filename, content)`)
- **`ChromeResponseListenerAdapter`** → `ResponseListenerPort` (listens for `RESPONSE_READY` messages from content scripts)
- **`sidePanelHost.ts`** — Composition root. Wires all adapters, mounts the UI, injects content scripts into open LLM tabs, and drives auto-copy behaviour
- **`serviceWorker.ts`** — One line: opens the side panel on extension icon click

### 6. UI (`src/ui/`)
Vanilla TypeScript rendering, no framework. Depends on core types only.

- **`panel.html`** — Shell: a single `<div id="app">` wired to `panel.js`
- **`viewmodel/SessionViewModel.ts`** — The only stateful object in the UI layer. Holds `judgeState`, `judgeResult`, `judgeCapturedText`, and session engine reference. Exposes methods (`startSession`, `submitResponse`, `submitJudgeResponse`, `copyJudgePrompt`, `exportTranscript`, `resetSession`) and an `onChange` subscription. Drives the auto-copy and auto-analysis logic.
- **`components/setupScreen.ts`** — Setup form: topic, context, advisor count, model selectors, judge model selector
- **`components/runScreen.ts`** — Running and complete screens. Shows per-advisor capture status, manual fallback textareas, judge section, and transcript history. All event wiring (submit, export, reset, copy) happens here after each `innerHTML` render.
- **`components/judgeView.ts`** — `renderJudgeResult(result)`: turns a `JudgeResult` into styled HTML. Falls back to `renderRawFormatted` if section parsing found nothing structured.
- **`utils/escape.ts`** — `escapeHtml(s)`: escapes `&`, `<`, `>`, and converts `\n` → `<br>` for rendering in div elements. **Do not use inside `<textarea>` innerHTML** — use `.value` assignment instead, since textarea content is RCDATA and `<br>` becomes literal text.

## Data flow

1. User fills in topic + constraints → `SessionConfig` created
2. `SessionEngine.start(config, boardroomMode)` initialises session
3. Loop: `engine.currentTurn()` → prompt copied to clipboard automatically
4. User pastes the prompt into the model's tab; content script watches for the response
5. Content script fires `RESPONSE_READY` → `ChromeResponseListenerAdapter` → `SessionViewModel.submitResponse()`
6. Repeat until `engine.isComplete()`
7. Judge prompt auto-copied to clipboard; user pastes into any model
8. Content script captures the judge's response → `receiveJudgeResponse()` → `submitJudgeResponse()` → analysis rendered automatically
9. `engine.transcript()` → `Transcript` → `.toMarkdown()` for export

## The Judge feature (`src/core/judge/`)

A synthesis layer that runs after all advisor responses are collected. The judge prompt is auto-copied to clipboard; the user pastes it into any model. The content script for that model captures the response automatically and the extension parses and renders it as a designed view — no manual button click required.

The judge does not summarise or average — it makes disagreement legible. Output sections:
- **VERDICTS** — kept separate per model, never merged
- **THE READING** — one-sentence synthesis
- **WHERE THEY AGREE** — deliberately de-emphasised (correlated models agree cheaply)
- **WHERE THEY SPLIT** — the core; numbered cruxes with both positions and a "to resolve" action
- **WHAT NEITHER QUESTIONED** — the blind spot; shared assumption no model examined
- **RESOLVE FIRST** — single highest-priority question before deciding

### Judge files

- **`src/core/judge/judgeTypes.ts`** — `JudgeResult`, `JudgeSplit`, `JudgeModelVerdict`, `JudgeSplitPosition`
- **`src/core/judge/buildJudgePrompt.ts`** — `buildJudgePrompt(history)`: formats each response with its model label and interpolates into the judge template; result goes straight to clipboard
- **`src/core/judge/parseJudgeResponse.ts`** — `parseJudgeResponse(text)`: normalises `<br>` → `\n` first, then section-splits the judge's output and sub-parses each block (verdict lines, bullet lists, nested SPLIT blocks) into a typed `JudgeResult`
- **`src/core/prompts/templates/judgeSimple.v1.ts`** — the judge prompt template; `{RESPONSES}` is the only variable

### Design reference

`files/the-judge-demo.html` is a fully-styled static render showing the intended visual for this feature. Useful as a reference for styles and component structure.

## Content scripts — automated response capture (`src/content/`)

Eliminates the manual copy-response-paste step. Content scripts watch each LLM page for the response to finish streaming and send it back to the extension automatically.

- **`src/content/protocol.ts`** — `ResponseReadyMessage` type and `isResponseReadyMessage()` guard
- **`src/content/shared/watchResponse.ts`** — `startWatching(SiteConfig)`: sets up a `MutationObserver` with a settle debounce, calls `captureResponse()` when mutations stop, sends `RESPONSE_READY` to the extension
- **`src/content/sites/{chatgpt,claude,gemini,deepseek,grok}.ts`** — One file per site. Each defines `isStreaming()` and `captureResponse()` using site-specific DOM selectors, then calls `startWatching`. Each has a `MAINTENANCE:` comment listing selectors to verify after site updates.

**Capture method:** All sites use `el.innerText?.trim()` which converts `<br>` DOM elements to `\n`. The fallback `el.textContent` is used only if `innerText` returns empty.

## Key files to read first in a new session

1. `src/core/types/domain.ts` — shared types
2. `src/core/engine/SessionEngine.ts` — session orchestration
3. `src/ui/viewmodel/SessionViewModel.ts` — UI state, judge flow, auto-capture wiring
4. `src/core/modes/boardroomMode.ts` — the only active mode
5. `src/core/prompts/templates/boardroomSimple.v1.ts` — the advisor prompt
6. `src/core/judge/` — the Judge synthesis feature (types, prompt builder, parser)
7. `src/ui/components/runScreen.ts` — complete screen rendering and event wiring
