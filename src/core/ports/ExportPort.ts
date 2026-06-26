export interface ExportPort {
  saveMarkdown(filename: string, content: string): Promise<void>;
}
