import { startWatching } from '../shared/watchResponse';

// MAINTENANCE: verify these selectors at chat.deepseek.com after site updates.
// Streaming signal: a stop button or a loading class on the send button.
// Response text: the last assistant message div.

function isStreaming(): boolean {
  return (
    !!document.querySelector('[class*="stopButton"]') ||
    !!document.querySelector('button[aria-label="Stop"]') ||
    !!document.querySelector('[class*="loading"][class*="send"]')
  );
}

function captureResponse(): string | null {
  if (isStreaming()) return null;

  // Target only the final response container, not the thinking/reasoning blocks
  // (which have class ds-think-content and appear inside ds-markdown).
  const messages = document.querySelectorAll('[class*="ds-assistant-message-main-content"]');
  if (!messages.length) return null;

  const el = messages[messages.length - 1] as HTMLElement;
  return el.innerText?.trim() || el.textContent?.trim() || null;
}

startWatching({
  modelId: 'deepseek',
  captureResponse,
  observeTarget: () => document.body,
  settleMs: 2000,
});
