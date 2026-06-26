export interface ResponseListenerPort {
  onResponse(callback: (modelId: string, text: string) => void): void;
}
