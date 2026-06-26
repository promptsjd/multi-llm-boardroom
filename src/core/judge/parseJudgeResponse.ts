import type { JudgeResult, JudgeModelVerdict, JudgeSplit, JudgeSplitPosition, JudgeVerdict } from './judgeTypes';

const TOP_HEADERS = [
  'VERDICTS',
  'THE READING',
  'WHERE THEY AGREE',
  'WHERE THEY SPLIT',
  'WHAT NEITHER QUESTIONED',
  'RESOLVE FIRST',
] as const;

type TopHeader = typeof TOP_HEADERS[number];

// Aliases: models sometimes use these instead of the exact header text.
const HEADER_ALIASES: Partial<Record<string, TopHeader>> = {
  'VERDICT':            'VERDICTS',
  'READING':            'THE READING',
  'WHERE THEY AGREED':  'WHERE THEY AGREE',
  'AGREEMENTS':         'WHERE THEY AGREE',
  'AGREEMENT':          'WHERE THEY AGREE',
  'SPLITS':             'WHERE THEY SPLIT',
  'WHERE THEY DIFFER':  'WHERE THEY SPLIT',
  'DISAGREEMENTS':      'WHERE THEY SPLIT',
  'BLIND SPOT':         'WHAT NEITHER QUESTIONED',
  'SHARED ASSUMPTION':  'WHAT NEITHER QUESTIONED',
  'WHAT NEITHER EXAMINED': 'WHAT NEITHER QUESTIONED',
  'KEY QUESTION':       'RESOLVE FIRST',
  'PRIORITY QUESTION':  'RESOLVE FIRST',
};

// Strip markdown formatting, numbered list markers, blockquotes, and trim.
function clean(line: string): string {
  return line
    .replace(/^#+\s*/, '')         // ## heading markers
    .replace(/^>\s*/, '')          // > blockquote
    .replace(/^\d+[.)]\s*/, '')    // 1. or 1) list markers
    .replace(/\*\*/g, '')          // bold **
    .replace(/__/g, '')            // bold __
    .replace(/[*_]/g, '')          // stray * _
    .trim();
}

// A line is a section header if, after cleaning, it starts with a known
// header phrase followed by nothing, a colon, a parenthetical, or a dash.
function matchTopHeader(line: string): TopHeader | null {
  const upper = clean(line).toUpperCase();
  if (!upper) return null;

  // Check canonical headers first
  for (const h of TOP_HEADERS) {
    if (!upper.startsWith(h)) continue;
    const rest = upper.slice(h.length).trim();
    // Nothing follows, or what follows is a non-word separator
    if (!rest || /^[^A-Z0-9]/.test(rest)) return h;
  }

  // Check aliases
  for (const [alias, canonical] of Object.entries(HEADER_ALIASES)) {
    if (!upper.startsWith(alias)) continue;
    const rest = upper.slice(alias.length).trim();
    if (!rest || /^[^A-Z0-9]/.test(rest)) return canonical!;
  }

  return null;
}

function splitIntoSections(text: string): Partial<Record<TopHeader, string>> {
  const sections: Partial<Record<TopHeader, string>> = {};
  let current: TopHeader | null = null;
  const buffer: string[] = [];

  const flush = () => {
    if (current !== null) sections[current] = buffer.join('\n').trim();
    buffer.length = 0;
  };

  for (const line of text.split('\n')) {
    const header = matchTopHeader(line);
    if (header) { flush(); current = header; }
    else if (current !== null) { buffer.push(line); }
  }
  flush();
  return sections;
}

// VERDICTS block: "ChatGPT: PIVOT 88%", "- [Claude]: KILL — confidence 92%"
function parseVerdicts(text: string): JudgeModelVerdict[] {
  const results: JudgeModelVerdict[] = [];
  for (const raw of text.split('\n')) {
    const t = clean(raw).replace(/^[-*•]\s*/, '').trim();
    if (!t) continue;
    // With confidence %
    const full = t.match(/^\[?([^\]:]+?)\]?\s*:\s*(GO|PIVOT|KILL)\b.*?(\d{1,3})%/i);
    if (full) {
      results.push({ modelName: full[1].trim(), verdict: full[2].toUpperCase() as JudgeVerdict, confidence: parseInt(full[3], 10) });
      continue;
    }
    // Without confidence
    const bare = t.match(/^\[?([^\]:]+?)\]?\s*:\s*(GO|PIVOT|KILL)\b/i);
    if (bare) {
      results.push({ modelName: bare[1].trim(), verdict: bare[2].toUpperCase() as JudgeVerdict });
    }
  }
  return results;
}

function parseBullets(text: string): string[] {
  return text
    .split('\n')
    .map(l => clean(l).replace(/^[-*•]\s*/, '').trim())
    .filter(l => l && !l.startsWith('('));
}

// WHERE THEY SPLIT block — each crux starts with "SPLIT: title" (cleaned).
function parseSplits(text: string): JudgeSplit[] {
  const splits: JudgeSplit[] = [];

  // Clean all lines first so "**SPLIT:**" becomes "SPLIT:"
  const cleaned = text.split('\n').map(l => clean(l)).join('\n');

  // Split on lines beginning with a SPLIT label (handles SPLIT 1:, SPLIT:, etc.)
  const chunks = cleaned.split(/\n(?=SPLIT\s*\d*\s*:)/i);

  for (const chunk of chunks) {
    const lines = chunk.split('\n').filter(l => l.trim());
    if (!lines.length) continue;

    const titleMatch = lines[0].match(/^SPLIT\s*\d*\s*:\s*(.+)/i);
    if (!titleMatch) continue;

    const title = titleMatch[1].trim();
    const positions: JudgeSplitPosition[] = [];
    let toResolve = '';

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line || line.startsWith('(')) continue;

      // TO RESOLVE line
      const resolveMatch = line.match(/^[-*]?\s*TO RESOLVE:\s*(.+)/i);
      if (resolveMatch) { toResolve = resolveMatch[1].trim(); continue; }

      // "[Model]'s position: text" or "Model's position: text" or "Model's view: text"
      const posMatch = line.match(/^[-*]?\s*\[?([^\]']+?)\]?(?:'s (?:position|view|take|analysis)):\s*(.+)/i);
      if (posMatch) {
        positions.push({ modelName: posMatch[1].trim(), position: posMatch[2].trim() });
        continue;
      }

      // Fallback: "- Model: long enough text to be a position, not a label"
      const simpleMatch = line.match(/^[-*]\s*\[?([^\]':]{2,30})\]?\s*:\s*(.{15,})/i);
      if (simpleMatch && !/^(to resolve|split)/i.test(simpleMatch[1])) {
        positions.push({ modelName: simpleMatch[1].trim(), position: simpleMatch[2].trim() });
        continue;
      }

      // Continuation of whatever was last
      if (toResolve) toResolve += ' ' + line;
      else if (positions.length) positions[positions.length - 1].position += ' ' + line;
    }

    splits.push({ title, positions, toResolve });
  }

  return splits;
}

function cleanField(text: string): string {
  return text.split('\n').map(l => clean(l)).join(' ').replace(/\s+/g, ' ').trim();
}

export function parseJudgeResponse(text: string): JudgeResult {
  // Normalize <br> tags to newlines — these appear when the textarea was populated
  // via innerHTML with escapeHtml (which converts \n → <br>), and inside a textarea
  // (RCDATA) those tags become literal text rather than line breaks.
  const normalized = text.replace(/<br\s*\/?>/gi, '\n');
  const s = splitIntoSections(normalized);
  return {
    verdicts:     parseVerdicts(s['VERDICTS'] ?? ''),
    reading:      cleanField(s['THE READING'] ?? ''),
    agreements:   parseBullets(s['WHERE THEY AGREE'] ?? ''),
    splits:       parseSplits(s['WHERE THEY SPLIT'] ?? ''),
    blindSpot:    cleanField(s['WHAT NEITHER QUESTIONED'] ?? ''),
    resolveFirst: cleanField(s['RESOLVE FIRST'] ?? ''),
    rawText:      normalized,
  };
}
