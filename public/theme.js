// Applies a stored theme before the first paint and wires the theme switch.
// Loaded from 'self' so the Content Security Policy needs no inline script.
(() => {
  const root = document.documentElement;
  const read = () => {
    try {
      const value = localStorage.getItem('theme');
      return value === 'light' || value === 'dark' ? value : null;
    } catch {
      return null;
    }
  };
  const stored = read();
  if (stored) root.dataset.theme = stored;

  document.addEventListener('DOMContentLoaded', () => {
    const button = document.querySelector('[data-theme-toggle]');
    if (!button) return;
    button.hidden = false;
    button.addEventListener('click', () => {
      const system = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
      const next = (root.dataset.theme ?? system) === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      try {
        localStorage.setItem('theme', next);
      } catch {
        // Storage can be blocked; the choice then lasts for this page only.
      }
    });
  });
})();
