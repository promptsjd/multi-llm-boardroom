import { startWatching } from '../shared/watchResponse';

// MAINTENANCE: verify these selectors at grok.com after site updates.
// Streaming signal: stop button present during generation.
// Message layout: all bubbles share class "message-bubble". User messages have
// a parent with "items-end"; assistant messages have a parent with "items-start".

function isStreaming(): boolean {
  return (
    !!document.querySelector('button[aria-label="Stop generating"]') ||
    !!document.querySelector('[class*="stopButton"]') ||
    !!document.querySelector('[data-testid="stop-button"]')
  );
}

function captureResponse(): string | null {
  if (isStreaming()) return null;

  const allBubbles = Array.from(document.querySelectorAll('[class*="message-bubble"]'));
  const assistantBubbles = allBubbles.filter(
    el => el.parentElement?.className?.includes('items-start'),
  );
  if (!assistantBubbles.length) return null;

  const el = assistantBubbles[assistantBubbles.length - 1] as HTMLElement;
  return el.innerText?.trim() || el.textContent?.trim() || null;
}

startWatching({
  modelId: 'grok',
  captureResponse,
  observeTarget: () => document.body,
  settleMs: 2000,
});
