// Layout (Single column / Advanced, multi-column) for v3–v5. Mastodon keeps
// "advanced web interface" as a server setting that no API exposes, so it's
// chosen on the version picker, in Client settings, or on the sign-in screen.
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

// Consume the choice before sign-in or session restore. A later reload should
// respect any new choice the visitor made in Client settings.
export function applyLinkedLayout() {
  const url = new URL(location.href);
  const layout = url.searchParams.get('layout');
  if (!LAYOUTS.includes(layout)) return;
  chooseLayout(layout);
  url.searchParams.delete('layout');
  history.replaceState(history.state, '', url);
}

// Back to each version's original default: also forgets the layout written into
// each version's saved settings (old-mastodon:<v>:settings:<server>:<account>).
export function clearLayoutChoice() {
  try {
    localStorage.removeItem(KEY);
    for (const [key, value] of resetAccountLayouts()) localStorage.setItem(key, value);
  } catch { /* Ignore. */ }
}

// Also used to prepare an imported layout reset before writing any preferences.
export function* resetAccountLayouts() {
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!/^old-mastodon:[^:]+:settings:/.test(key)) continue;
    const settings = JSON.parse(localStorage.getItem(key) || '{}');
    if (!settings || !Object.hasOwn(settings, 'pagesAdvancedLayout')) continue;
    delete settings.pagesAdvancedLayout;
    yield [key, JSON.stringify(settings)];
  }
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
