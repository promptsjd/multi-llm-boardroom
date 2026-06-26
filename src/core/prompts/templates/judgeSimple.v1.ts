import type { PromptTemplate } from '../PromptTemplate';

export const judgePrompt: PromptTemplate = {
  id: 'judge-synthesis',
  version: 1,
  text: `Below are independent analyses of the same decision, each from a different AI
model. These models share training data, so they are correlated: treat their
AGREEMENT as weak evidence, not strong. Your job is the opposite of summarising
consensus — make their DISAGREEMENT legible, and name what none of them examined.

Do not average the verdicts. Do not write a balanced overview.

ANALYSES:
{RESPONSES}

OUTPUT FORMAT (use these exact headers, in this order):

VERDICTS (kept separate, never merged):
[Model]: [GO/PIVOT/KILL] [confidence]%
... one line per model

THE READING (one sentence):
<The single most honest takeaway from how these analyses relate — especially
what their split, or their shared silence, implies.>

WHERE THEY AGREE (weak signal — keep this short):
- <shared point>
(List only the substantive agreements. Do not pad. This section is deliberately
the least important.)

WHERE THEY SPLIT (the cruxes — this is the core):
For each genuine disagreement:
  SPLIT: <what they disagree about, in a few words>
  - [Model X]'s position: <their take>
  - [Model Y]'s position: <their take>
  - TO RESOLVE: <the specific thing the user would go find out>
(Rank by how much the decision hinges on it. Include factual conflicts too —
where models name different competitors, market sizes, or trends, flag that at
least one is wrong and the user must verify.)

WHAT NEITHER QUESTIONED (the blind spot):
<The assumption every model took for granted without examining. Because the
models are correlated, this is where they are most likely to be collectively
wrong. State it plainly — this is usually the most valuable line in the analysis.>

RESOLVE FIRST:
<The one question to answer before deciding, and why it outranks the others.>

Note: model confidence numbers are not calibrated and not comparable across
models. Report them, but do not blend them into a single score or treat a
higher number as more reliable.`,
};
