import type { ExportPort } from '../../core/ports/ExportPort';

export class ChromeDownloadAdapter implements ExportPort {
  async saveMarkdown(filename: string, content: string): Promise<void> {
    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    try {
      await chrome.downloads.download({ url, filename, saveAs: true });
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}
