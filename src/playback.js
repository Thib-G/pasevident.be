(() => {
  const key = 'pasevident.playing';
  const button = document.getElementById('playback');
  const next = document.getElementById('next');
  const quote = document.getElementById('quote');
  const error = document.getElementById('playback-error');
  let timer;
  let storage;
  let playing = false;

  function stopTimer() {
    clearTimeout(timer);
  }

  function reportStorageError(cause) {
    stopTimer();
    playing = false;
    console.error('Playback session storage is unavailable.', cause);
    if (button) {
      button.hidden = true;
      error.textContent =
        'La lecture automatique nécessite le stockage de session de votre navigateur.';
      error.hidden = false;
    }
  }

  function renderPlayback() {
    button.setAttribute('aria-pressed', String(playing));
    button.setAttribute('aria-label', playing ? 'Arrêter la lecture' : 'Lire les phrases');
    button.querySelector('[data-icon="play"]').hidden = playing;
    button.querySelector('[data-icon="stop"]').hidden = !playing;
  }

  function restore() {
    stopTimer();
    document.querySelectorAll('[data-weekday]').forEach((fragment) => {
      const weekday = new Intl.DateTimeFormat('fr', { weekday: 'long' }).format(new Date());
      if (!fragment.hasAttribute('data-weekday-strike')) {
        fragment.textContent = weekday;
        return;
      }
      const original = fragment.dataset.originalWeekday ?? fragment.textContent;
      fragment.dataset.originalWeekday = original;
      if (weekday === original) {
        fragment.textContent = original;
      } else {
        const struck = document.createElement('s');
        struck.textContent = original;
        fragment.replaceChildren(struck, ' ', weekday);
      }
    });
    if (quote) {
      document.title = `Pas évident.be - ${quote.innerText.replace(/\s+/gu, ' ').trim()}`;
    }
    try {
      storage = sessionStorage;
      if (!button) {
        storage.removeItem(key);
        return;
      }
      playing = storage.getItem(key) === 'true';
      storage.setItem(key, String(playing));
    } catch (cause) {
      reportStorageError(cause);
      return;
    }
    button.hidden = false;
    renderPlayback();
    if (playing) timer = setTimeout(() => window.location.assign(next.href), 3000);
  }

  if (button) {
    button.addEventListener('click', () => {
      try {
        storage.setItem(key, String(!playing));
      } catch (cause) {
        reportStorageError(cause);
        return;
      }
      restore();
    });
  }
  window.addEventListener('pagehide', stopTimer);
  window.addEventListener('pageshow', restore);
  restore();
})();
