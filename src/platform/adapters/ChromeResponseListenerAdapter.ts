import type { ResponseListenerPort } from '../../core/ports/ResponseListenerPort';
import { isResponseReadyMessage } from '../../content/protocol';

export class ChromeResponseListenerAdapter implements ResponseListenerPort {
  onResponse(callback: (modelId: string, text: string) => void): void {
    chrome.runtime.onMessage.addListener((message: unknown) => {
      if (isResponseReadyMessage(message)) {
        callback(message.modelId, message.text);
      }
    });
  }
}
