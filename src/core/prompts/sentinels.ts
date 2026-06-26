export type Confidence = 'low' | 'medium' | 'high';

// Searches backward through lines for the sentinel (model may write prose before it).
// Returns false for absent or malformed lines — never throws.
export function parseConcede(responseText: string): boolean {
  const lines = responseText.split('\n').map(l => l.trim()).filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = lines[i].match(/^CONCEDE:\s*(yes|no)$/i);
    if (m) return m[1].toLowerCase() === 'yes';
  }
  return false;
}

export function parseConfidence(responseText: string): Confidence | undefined {
  const lines = responseText.split('\n').map(l => l.trim()).filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = lines[i].match(/^CONFIDENCE:\s*(low|medium|high)$/i);
    if (m) {
      const v = m[1].toLowerCase();
      if (v === 'low' || v === 'medium' || v === 'high') return v;
    }
  }
  return undefined;
}
