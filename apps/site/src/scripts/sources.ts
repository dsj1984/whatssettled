// The page is static, so only the reader's clock can tell that a source has become late
// since the page was made. source-health.ts has the rule.
import { HEALTH_TEXT, type Health, summaryOf } from '../lib/source-health.ts';

const marks = [...document.querySelectorAll<HTMLElement>('[data-health]')];
for (const mark of marks) {
  const { lateAt } = mark.dataset;
  if (!lateAt || Date.parse(lateAt) > Date.now()) continue;
  mark.dataset.health = 'late' satisfies Health;
  mark.textContent = HEALTH_TEXT.late;
}
const summary = document.getElementById('summary');
if (summary) summary.textContent = summaryOf(marks.map((mark) => mark.dataset.health as Health));
