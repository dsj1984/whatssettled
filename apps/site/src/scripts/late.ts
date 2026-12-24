// The page is static, so only the reader's clock can tell that updates have stopped.
const LATE_AFTER_MS = 48 * 3_600_000;

const bar = document.getElementById('late');
const asOf = bar?.dataset.asOf;
if (bar && asOf && Date.now() - Date.parse(asOf) > LATE_AFTER_MS) bar.hidden = false;

export {};
