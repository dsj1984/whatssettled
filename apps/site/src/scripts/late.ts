// The page is static, so only the reader's clock can tell that updates have stopped. The words are
// here and not in the page, because programs that read the page would take them for a warning.
const LATE_AFTER_MS = 48 * 3_600_000;

const bar = document.getElementById('late');
const asOf = bar?.dataset.asOf;
if (bar && asOf && Date.now() - Date.parse(asOf) > LATE_AFTER_MS) {
  const day = new Date(asOf).toLocaleDateString('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
  bar.textContent = `Our last successful update was on ${day}. Some records may be behind.`;
  bar.hidden = false;
}

export {};
