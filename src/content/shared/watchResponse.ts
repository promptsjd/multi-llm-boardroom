import type { ResponseReadyMessage } from '../protocol';

export interface SiteConfig {
  modelId: string;
  // Returns completed response text, or null if still streaming / nothing ready yet.
  captureResponse(): string | null;
  // Root node to observe for DOM mutations.
  observeTarget(): Element;
  // Milliseconds to wait after the last mutation before attempting capture.
  // Gives the site time to finish rendering before we read the text.
  settleMs?: number;
}

export function startWatching(config: SiteConfig): void {
  // Prevent double-execution when the tab was already open (declarative injection)
  // and the extension also injects programmatically via chrome.scripting.executeScript.
  const guardKey = `__manifest_watching_${config.modelId}`;
  const doc = document as unknown as Record<string, unknown>;
  if (doc[guardKey]) return;
  doc[guardKey] = true;

  const settleMs = config.settleMs ?? 800;
  // Snapshot existing page content so injecting into an already-open tab
  // doesn't immediately fire on the last response from a different conversation.
  let lastSentText = config.captureResponse() ?? '';
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  function attemptCapture(): void {
    const text = config.captureResponse();
    if (!text || text === lastSentText) return;

    lastSentText = text;
    const msg: ResponseReadyMessage = {
      type: 'RESPONSE_READY',
      modelId: config.modelId,
      text,
    };
    try {
      // sendMessage throws synchronously when the extension context is
      // invalidated (e.g. after a reload during development). Catch both
      // that and any async rejection, and stop observing if context is gone.
      chrome.runtime.sendMessage(msg).catch(() => undefined);
    } catch {
      observer.disconnect();
    }
  }

  function schedule(): void {
    if (debounceTimer !== null) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(attemptCapture, settleMs);
  }

  const observer = new MutationObserver(schedule);
  observer.observe(config.observeTarget(), {
    childList: true,
    subtree: true,
    characterData: true,
  });
}
