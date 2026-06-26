import { startWatching } from '../shared/watchResponse';

// MAINTENANCE: verify these selectors at claude.ai after site updates.
// Streaming signal: data-is-streaming attribute or the stop button.
// Response text: the last assistant message block.

function isStreaming(): boolean {
  return (
    !!document.querySelector('[data-is-streaming="true"]') ||
    !!document.querySelector('button[aria-label="Stop generating"]') ||
    !!document.querySelector('button[aria-label="Stop"]')
  );
}

function captureResponse(): string | null {
  if (isStreaming()) return null;

  // Claude changed from .font-claude-message to .font-claude-response (the outer DIV).
  // Filtering to div excludes .font-claude-response-body paragraphs inside each message.
  const messages = document.querySelectorAll(
    '[data-testid="assistant-message"], div[class*="font-claude-response"]',
  );
  if (!messages.length) return null;

  const el = messages[messages.length - 1] as HTMLElement;
  return el.innerText?.trim() || el.textContent?.trim() || null;
}

startWatching({
  modelId: 'claude',
  captureResponse,
  observeTarget: () => document.body,
  settleMs: 2000,
});
