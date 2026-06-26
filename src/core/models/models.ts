import type { ModelDef } from '../types/domain';

export const MODELS: ModelDef[] = [
  {
    id: 'chatgpt',
    displayName: 'ChatGPT',
    homepageUrl: 'https://chat.openai.com',
    urlPatterns: ['https://chat.openai.com/*', 'https://chatgpt.com/*'],
  },
  {
    id: 'claude',
    displayName: 'Claude',
    homepageUrl: 'https://claude.ai',
    urlPatterns: ['https://claude.ai/*'],
  },
  {
    id: 'gemini',
    displayName: 'Gemini',
    homepageUrl: 'https://gemini.google.com',
    urlPatterns: ['https://gemini.google.com/*'],
  },
  {
    id: 'deepseek',
    displayName: 'DeepSeek',
    homepageUrl: 'https://chat.deepseek.com',
    urlPatterns: ['https://chat.deepseek.com/*'],
  },
  {
    id: 'grok',
    displayName: 'Grok',
    homepageUrl: 'https://grok.com',
    urlPatterns: ['https://grok.com/*'],
  },
];
