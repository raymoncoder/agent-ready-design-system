const saveButton = document.querySelector('#save');
const simulateError = document.querySelector('#simulate-error');
const result = document.querySelector('#result');
const attempts = document.querySelector('#attempts');
let requestCount = 0;

saveButton.addEventListener('click', () => {
  if (saveButton.getAttribute('aria-disabled') === 'true') return;

  const shouldFail = simulateError.checked;
  requestCount += 1;
  attempts.textContent = String(requestCount);
  saveButton.setAttribute('aria-disabled', 'true');
  result.textContent = 'Сохранение…';

  setTimeout(() => {
    saveButton.removeAttribute('aria-disabled');
    result.textContent = shouldFail
      ? 'Не удалось сохранить настройки. Повторите попытку.'
      : 'Настройки сохранены.';
  }, 1000);
});
