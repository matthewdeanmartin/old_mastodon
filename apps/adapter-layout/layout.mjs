// Layout (Single column / Advanced, multi-column) for v2–v5. Mastodon keeps
// "advanced web interface" as a server setting that no API exposes, so it's
// chosen here instead: in Client settings, or on a version's sign-in screen.
// The choice is kept in this browser and used by every version; with none, each
// version uses its own original default.
const KEY = 'old-mastodon:layout';
export const LAYOUTS = ['single', 'advanced'];

export function layoutChoice() {
  try {
    const value = localStorage.getItem(KEY);
    return LAYOUTS.includes(value) ? value : null;
  } catch { return null; }
}

export function chooseLayout(value) {
  if (!LAYOUTS.includes(value)) return;
  try { localStorage.setItem(KEY, value); } catch { /* This tab only. */ }
}

// Back to each version's original default: also forgets the layout written into
// each version's saved settings (old-mastodon:<v>:settings:<server>:<account>).
export function clearLayoutChoice() {
  try {
    localStorage.removeItem(KEY);
    for (let i = localStorage.length - 1; i >= 0; i -= 1) {
      const key = localStorage.key(i);
      if (!/^old-mastodon:[^:]+:settings:/.test(key)) continue;
      const settings = JSON.parse(localStorage.getItem(key) || '{}');
      if (!('pagesAdvancedLayout' in settings)) continue;
      delete settings.pagesAdvancedLayout;
      localStorage.setItem(key, JSON.stringify(settings));
    }
  } catch { /* Ignore. */ }
}

// At start-up, with the version's saved settings: whether to use the advanced
// (multi-column) layout. The browser-wide choice wins; it is also written into
// settings.pagesAdvancedLayout (which the original app reads). Returns
// { advanced, changed }; save the settings when `changed`.
export function startLayout(settings, versionDefaultAdvanced) {
  const choice = layoutChoice();
  let changed = false;
  if (choice) {
    const advanced = choice === 'advanced';
    changed = settings.pagesAdvancedLayout !== advanced;
    settings.pagesAdvancedLayout = advanced;
  }
  const advanced = typeof settings.pagesAdvancedLayout === 'boolean' ? settings.pagesAdvancedLayout : versionDefaultAdvanced;
  return { advanced, changed };
}
