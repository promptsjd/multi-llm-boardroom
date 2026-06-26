# Manifest

A Manifest V3 Chrome extension that puts your idea in front of a room of AI advisors via **clipboard relay** — no API keys, no account linking.

---

## Load unpacked

1. `npm install`
2. `npm run build` — outputs to `dist/`
3. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, select the `dist/` folder
4. Pin the extension and click it to open the side panel

---

## How to run a Boardroom session

1. Open the side panel and fill in the setup form:
   - **Idea, decision, or problem** — what the advisors should evaluate
   - **Context** — optional background, constraints, or assumptions
   - **Number of advisors** — 2–4 AI models
   - **Judge model** — which model will synthesise the final analysis
2. Click **Start Boardroom**
3. For each advisor turn: the prompt is copied automatically — just paste it into that model's tab. The extension watches for the response and captures it automatically.
4. If auto-capture misses a response, expand "Not captured? Paste manually" and submit it there.
5. When all advisors finish, the judge prompt is auto-copied — paste it into the judge model's tab. The analysis renders automatically when the response is captured.
6. Click **Export Markdown** to save the full transcript.

The session survives closing the panel — it resumes from where you left off.

---

## The Judge

After all advisor responses are collected, the Judge runs a synthesis that makes disagreement legible rather than averaging it away:

- **Verdicts** — kept separate per model, never merged
- **The Reading** — one-sentence synthesis of what the split actually means
- **Where they agree** — de-emphasised; correlated models agree cheaply
- **Where they split** — the core; each crux shows both positions and what would resolve it
- **What neither questioned** — the blind spot neither model examined
- **Resolve first** — the single question that outranks everything else

---

## Architecture boundaries

```
ui → core ← platform
```

- **`/core`** — pure TypeScript, zero Chrome/DOM imports. The engine, modes, models, and prompts. Fully unit-testable with no Chrome present.
- **`/platform`** — Chrome-specific adapters behind the core ports. Composition root (`sidePanelHost.ts`) wires everything.
- **`/ui`** — vanilla TS rendering. Depends on core types only; knows nothing about Chrome.

The engine is a pure state machine. Its entire state serializes to `EngineSnapshot` (stored in `chrome.storage`) and rehydrates exactly.

---

## How to add a model

Add one entry to [`src/core/models/models.ts`](src/core/models/models.ts) and one `registerModel` call to [`src/core/models/index.ts`](src/core/models/index.ts):

```ts
// models.ts
{ id: 'mistral', displayName: 'Mistral', homepageUrl: 'https://chat.mistral.ai' },

// index.ts
registerModel({ id: 'mistral', displayName: 'Mistral', homepageUrl: 'https://chat.mistral.ai' });
```

To also auto-capture responses from that model, add a content script at `src/content/sites/mistral.ts` following the pattern of the existing site files, and register it in `manifest.json`.

---

## How to add a mode

1. Create `src/core/modes/myMode.ts` implementing the `Mode` interface:
   ```ts
   export const myMode: Mode = {
     id: 'brainstorm',
     label: 'Brainstorm',
     roles: ['participant-a', 'participant-b'],
     buildPrompt({ config, turn, history }) { /* select template, call interpolate */ },
     nextTurn({ config, history }) { /* return next Turn or null when done */ },
   };
   ```
2. Add one line to [`src/core/modes/index.ts`](src/core/modes/index.ts):
   ```ts
   registerMode(myMode);
   ```

The engine, UI shell, and ports are untouched. The setup screen will list the new mode automatically.

---

## How to edit or version a prompt

Templates live in [`src/core/prompts/templates/`](src/core/prompts/templates/). To change wording:

1. Copy `boardroomSimple.v1.ts` → `boardroomSimple.v2.ts`
2. Edit the text in the new file
3. Update `boardroomMode.ts` to import from `boardroomSimple.v2.ts`

Never mutate an existing versioned template — it may be referenced by stored snapshots from in-progress sessions.

---

## Running tests

```
npm test
```

Tests run with no Chrome API present — the core is pure. They cover: full turn progression, concession detection, frozen-snapshot fairness, serialization/rehydration, sentinel parsing, and transcript rendering.
