/**
 * Escapes user-supplied or model-supplied text before inserting into innerHTML.
 * Converts newlines to <br> so multi-line responses render correctly.
 */
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br>');
}
