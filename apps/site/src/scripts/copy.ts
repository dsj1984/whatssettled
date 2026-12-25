// A button under each text that people take with them. Without this script the text can
// still be selected, so the button is not in the page.
const SHOWN_FOR = 2000;

for (const text of document.querySelectorAll<HTMLElement>('pre[data-copy]')) {
  const { copy = '' } = text.dataset;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn copy';
  button.textContent = copy;
  // Screen readers say what changes in here.
  button.setAttribute('aria-live', 'polite');
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text.textContent);
      button.textContent = 'Copied';
    } catch {
      getSelection()?.selectAllChildren(text);
      button.textContent = 'Selected, copy it now';
    }
    setTimeout(() => {
      button.textContent = copy;
    }, SHOWN_FOR);
  });
  text.after(button);
}
