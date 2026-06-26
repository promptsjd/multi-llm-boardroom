import type { JudgeResult } from '../../core/judge/judgeTypes';
import { escapeHtml } from '../utils/escape';

function verdictClass(verdict: string): string {
  if (verdict === 'GO')   return 'judge-go';
  if (verdict === 'KILL') return 'judge-kill';
  return 'judge-pivot';
}

// Convert raw LLM text into styled HTML when section parsing fails.
// Detects ALL-CAPS headers, bullet lines, and regular paragraphs.
function renderRawFormatted(text: string): string {
  const lines = text.split('\n');
  let html = '';
  let inList = false;

  const flushList = () => {
    if (inList) { html += '</ul>'; inList = false; }
  };

  for (const line of lines) {
    const raw = line.trim();

    if (!raw) {
      flushList();
      continue;
    }

    // Bullet line
    if (/^[-*•]\s+/.test(raw)) {
      if (!inList) { html += '<ul class="judge-raw-list">'; inList = true; }
      html += `<li>${escapeHtml(raw.replace(/^[-*•]\s*/, ''))}</li>`;
      continue;
    }

    flushList();

    // Strip markdown formatting for display
    const display = raw
      .replace(/^#+\s*/, '')
      .replace(/\*\*/g, '')
      .replace(/__/g, '')
      .replace(/[*_]/g, '')
      .trim();

    if (!display) continue;

    // ALL CAPS line (looks like a section header)
    const isHeader = /^[A-Z][A-Z\s\d\(\)\-—:,'"\.]+$/.test(display) && display.length > 3 && display.length < 80;

    if (isHeader) {
      html += `<div class="judge-raw-header">${escapeHtml(display)}</div>`;
    } else {
      html += `<p class="judge-raw-para">${escapeHtml(display)}</p>`;
    }
  }

  if (inList) html += '</ul>';
  return html;
}

export function renderJudgeResult(result: JudgeResult): string {
  const hasStructured = result.reading || result.verdicts.length || result.agreements.length ||
    result.splits.length || result.blindSpot || result.resolveFirst;

  if (!hasStructured) {
    return `
      <div class="judge-view">
        <div class="judge-raw-note">
          <div class="judge-label">Analysis <span class="judge-tag">unformatted</span></div>
          <p style="font-size:11px;color:var(--muted);margin:4px 0 10px;">
            The response didn't use the expected section headers — showing as-is.
          </p>
        </div>
        <div class="judge-raw-body">
          ${renderRawFormatted(result.rawText)}
        </div>
      </div>
    `;
  }

  const stamps = result.verdicts.map(v => `
    <div class="judge-stamp ${verdictClass(v.verdict)}">
      <div class="judge-stamp-name">${escapeHtml(v.modelName)}</div>
      <div class="judge-stamp-verdict">${escapeHtml(v.verdict)}</div>
      ${v.confidence !== undefined ? `<div class="judge-stamp-conf">${v.confidence}%</div>` : ''}
    </div>
  `).join('');

  const agreements = result.agreements.map(a => `<li>${escapeHtml(a)}</li>`).join('');

  const splits = result.splits.map((s, i) => {
    const poles = s.positions.map(p => `
      <div class="judge-pole">
        <div class="judge-pole-src">${escapeHtml(p.modelName)}</div>
        <p>${escapeHtml(p.position)}</p>
      </div>
    `).join('');
    const num = String(i + 1).padStart(2, '0');
    return `
      <div class="judge-crux">
        <h3 class="judge-crux-title">
          <span class="judge-crux-n">${num}</span>${escapeHtml(s.title)}
        </h3>
        <div class="judge-poles">${poles}</div>
        ${s.toResolve ? `
          <div class="judge-resolve">
            <strong>To resolve</strong> ${escapeHtml(s.toResolve)}
          </div>` : ''}
      </div>
    `;
  }).join('');

  return `
    <div class="judge-view">

      ${result.reading ? `<p class="judge-reading">${escapeHtml(result.reading)}</p>` : ''}

      ${stamps ? `
        <div class="judge-block">
          <div class="judge-label">Verdicts <span class="judge-tag">kept separate</span></div>
          <div class="judge-stamps">${stamps}</div>
        </div>` : ''}

      ${agreements ? `
        <div class="judge-block">
          <div class="judge-label">Where they agree <span class="judge-tag">weak signal</span></div>
          <div class="judge-quiet"><ul>${agreements}</ul></div>
        </div>` : ''}

      ${splits ? `
        <div class="judge-block">
          <div class="judge-label">Where they split <span class="judge-tag">the core</span></div>
          ${splits}
        </div>` : ''}

      ${result.blindSpot ? `
        <div class="judge-blind">
          <div class="judge-label judge-label-inv">
            What neither questioned <span class="judge-tag judge-tag-inv">blind spot</span>
          </div>
          <p>${escapeHtml(result.blindSpot)}</p>
        </div>` : ''}

      ${result.resolveFirst ? `
        <div class="judge-first">
          <div class="judge-label">Resolve first</div>
          <p>${escapeHtml(result.resolveFirst)}</p>
        </div>` : ''}

    </div>
  `;
}
