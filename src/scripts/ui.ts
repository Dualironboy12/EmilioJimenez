import { THEME_KEY, TRAINS_EVENT, setTrainsPaused, trainsPaused, write } from './prefs';

function syncThemeButton(button: HTMLButtonElement) {
  const dark = document.documentElement.dataset['theme'] === 'dark';
  const label = dark ? button.dataset['labelLight'] : button.dataset['labelDark'];
  const text = button.querySelector('[data-label]');
  if (text && label) text.textContent = label;
}

function syncTrainsButton(button: HTMLButtonElement) {
  const paused = trainsPaused();
  button.dataset['paused'] = String(paused);
  const label = paused ? button.dataset['labelResume'] : button.dataset['labelPause'];
  const text = button.querySelector('[data-label]');
  if (text && label) text.textContent = label;
}

function setup() {
  const themeButton = document.querySelector<HTMLButtonElement>('[data-theme-toggle]');
  if (themeButton) {
    syncThemeButton(themeButton);
    themeButton.addEventListener('click', () => {
      const next = document.documentElement.dataset['theme'] === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset['theme'] = next;
      write(THEME_KEY, next);
      syncThemeButton(themeButton);
    });
  }

  const trainsButton = document.querySelector<HTMLButtonElement>('[data-trains-toggle]');
  if (trainsButton) {
    syncTrainsButton(trainsButton);
    trainsButton.addEventListener('click', () => {
      setTrainsPaused(!trainsPaused());
      syncTrainsButton(trainsButton);
    });
  }

  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-legend-toggle]')) {
    button.addEventListener('click', () => {
      const legend = button.closest<HTMLElement>('.legend');
      if (!legend) return;
      const open = !legend.hasAttribute('data-open');
      if (open) legend.setAttribute('data-open', '');
      else legend.removeAttribute('data-open');
      button.setAttribute('aria-expanded', String(open));
    });
  }

  for (const el of document.querySelectorAll<HTMLElement>('[data-age]')) {
    const [y, m, d] = (el.dataset['age'] ?? '').split('-').map(Number);
    if (!y || !m || !d) continue;
    const now = new Date();
    let age = now.getFullYear() - y;
    if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age -= 1;
    el.textContent = String(age);
  }

  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
    button.addEventListener('click', async () => {
      const value = button.dataset['copy'] ?? '';
      const status = button.parentElement?.querySelector('[data-copy-status]');
      try {
        await navigator.clipboard.writeText(value);
        if (status) status.textContent = button.dataset['copied'] ?? '';
      } catch {
        if (status) status.textContent = value;
      }
    });
  }
}

document.addEventListener('astro:page-load', setup);
document.addEventListener(TRAINS_EVENT, () => {
  const button = document.querySelector<HTMLButtonElement>('[data-trains-toggle]');
  if (button) syncTrainsButton(button);
});
