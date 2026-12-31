// The copy button. Without this script the text can still be selected.
for (const button of document.querySelectorAll('[data-copy]')) {
  button.hidden = false;
  button.addEventListener('click', async () => {
    const field = document.getElementById(button.dataset.copy);
    field.select();
    await navigator.clipboard.writeText(field.value);
    document.getElementById('copied').textContent = 'Copied';
    button.textContent = 'Copied';
    setTimeout(() => {
      button.textContent = 'Copy';
    }, 2000);
  });
}

// A form that may be sent once says that it is on its way, and ignores a second press.
for (const form of document.querySelectorAll('form[data-once]')) {
  form.addEventListener('submit', (event) => {
    if (form.ariaBusy === 'true') {
      event.preventDefault();
      return;
    }
    form.ariaBusy = 'true';
    const { busy } = event.submitter?.dataset ?? {};
    if (busy) event.submitter.textContent = busy;
  });
}
// Coming back with the browser's button shows the page as it was left.
addEventListener('pageshow', ({ persisted }) => {
  if (persisted && document.querySelector('[aria-busy="true"]')) location.reload();
});
