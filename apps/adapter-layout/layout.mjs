// The sign-in screen's Layout choice (Single column / Advanced, multi-column),
// for v2–v5. Mastodon keeps "advanced web interface" as a server setting that no
// API exposes, so it's chosen here and remembered in this browser for every
// version. Each version's own footer switch (settings.pagesAdvancedLayout, per
// version and account) keeps working; a choice made on the sign-in screen
// overrides it for that sign-in.
const KEY = 'old-mastodon:layout';
const CHOSEN_KEY = 'old-mastodon:layout-chosen';
export const LAYOUTS = ['single', 'advanced'];

export function layoutChoice() {
  try {
    const value = localStorage.getItem(KEY);
    return LAYOUTS.includes(value) ? value : null;
  } catch { return null; }
}

// Back to each version's original default (Client settings' "Each version's
// original" option). Versions keep any layout their own footer switch saved.
export function clearLayoutChoice() {
  try { localStorage.removeItem(KEY); sessionStorage.removeItem(CHOSEN_KEY); } catch { /* Ignore. */ }
}

// From the sign-in screen's select: remember it, and apply it at this sign-in.
export function chooseLayout(value) {
  if (!LAYOUTS.includes(value)) return;
  try { localStorage.setItem(KEY, value); } catch { /* This tab only. */ }
  try { sessionStorage.setItem(CHOSEN_KEY, '1'); } catch { /* Ignore. */ }
}

// At start-up, with the version's saved settings: whether to use the advanced
// (multi-column) layout. Writes the result into settings.pagesAdvancedLayout
// (which the footer switch reads) and returns { advanced, changed }; save the
// settings when `changed`.
export function startLayout(settings, versionDefaultAdvanced) {
  const choice = layoutChoice();
  let changed = false;
  let chosenNow = false;
  try { chosenNow = sessionStorage.getItem(CHOSEN_KEY) === '1'; sessionStorage.removeItem(CHOSEN_KEY); } catch { /* Ignore. */ }
  if (choice && (chosenNow || typeof settings.pagesAdvancedLayout !== 'boolean')) {
    const advanced = choice === 'advanced';
    changed = settings.pagesAdvancedLayout !== advanced;
    settings.pagesAdvancedLayout = advanced;
  }
  const advanced = typeof settings.pagesAdvancedLayout === 'boolean' ? settings.pagesAdvancedLayout : versionDefaultAdvanced;
  return { advanced, changed };
}
