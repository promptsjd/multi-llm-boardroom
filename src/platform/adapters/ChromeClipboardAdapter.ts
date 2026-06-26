import type { ClipboardPort } from '../../core/ports/ClipboardPort';

export class ChromeClipboardAdapter implements ClipboardPort {
  async write(text: string): Promise<void> {
    // navigator.clipboard.writeText requires the document to be the focused
    // window, which fails when content-script messages trigger clipboard writes.
    // document.execCommand('copy') works in Chrome extension contexts (side
    // panel, popup) without requiring window focus or a user gesture.
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    if (!ok) {
      // execCommand unavailable (future Chrome removal) — fall back to modern API.
      await navigator.clipboard.writeText(text);
    }
  }
}
