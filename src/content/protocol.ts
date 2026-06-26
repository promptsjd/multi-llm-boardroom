// Message types sent from content scripts to the extension.
// Imported by both content scripts (sender) and the platform adapter (receiver).

export interface ResponseReadyMessage {
  type: 'RESPONSE_READY';
  modelId: string;
  text: string;
}

export type ContentScriptMessage = ResponseReadyMessage;

export function isResponseReadyMessage(msg: unknown): msg is ResponseReadyMessage {
  return (
    typeof msg === 'object' &&
    msg !== null &&
    (msg as Record<string, unknown>)['type'] === 'RESPONSE_READY' &&
    typeof (msg as Record<string, unknown>)['modelId'] === 'string' &&
    typeof (msg as Record<string, unknown>)['text'] === 'string'
  );
}
