import { readdirSync } from 'node:fs';
import { catalog, backportVersions, landingFollowupLocales, loadTranslationCampaign, targetLocales } from './translation-campaign.mjs';
import { loadAdapterCatalogs } from './locales.mjs';

const [mode = '--report', code, ...extra] = process.argv.slice(2);
if (extra.length || !['--report', '--check', '--landing', '--check-landing', '--queue'].includes(mode)
    || (mode === '--queue' ? ![...targetLocales, ...landingFollowupLocales].includes(code) : code !== undefined)) {
  console.error('Usage: npm run translations -- [--report | --check | --landing | --check-landing | --queue LOCALE]');
  process.exit(2);
}

const campaign = loadTranslationCampaign();
const adapter = loadAdapterCatalogs([...backportVersions, 'v4.7', 'v5']);
const missingAdapter = code => Object.fromEntries(Object.entries(adapter.english)
  .filter(([key]) => !Object.hasOwn(adapter.translations[code] || {}, key)));

if (mode === '--queue') {
  const older = backportVersions.slice().reverse().map(version => ({
    version,
    english: catalog(version, 'en'),
    translations: catalog(version, code),
  }));
  const entries = Object.fromEntries(Object.entries(campaign.locales.get(code).missing).map(([key, entry]) => {
    const donor = older.find(({ english, translations }) => english[key] === entry.source
      && translations[key]?.trim() !== entry.source.trim() && campaign.compatible(translations[key], entry.source));
    return [key, donor ? { ...entry, suggested: donor.translations[key], from: donor.version } : entry];
  }));
  console.log(JSON.stringify({ locale: code, mastodon: entries, adapter: missingAdapter(code) }, null, 2));
} else {
  const mastodonTotal = Object.keys(campaign.english).length;
  const adapterTotal = Object.keys(adapter.english).length;
  const locales = mode.endsWith('landing')
    ? readdirSync('site/messages').filter(file => file.endsWith('.json') && file !== 'en.json').map(file => file.slice(0, -5))
    : targetLocales;
  const rows = locales.map(code => {
    const tracked = campaign.locales.get(code);
    const original = tracked ? null : catalog('v4.7', code);
    const mastodon = tracked ? Object.keys(tracked.missing).length
      : Object.entries(campaign.english).filter(([key, source]) =>
        !campaign.compatible(original[key], source) || original[key].trim() === source.trim()).length;
    const adapter = Object.keys(missingAdapter(code)).length;
    return { code, mastodon, adapter };
  });
  console.table(rows.map(({ code, mastodon, adapter }) => ({
    locale: code,
    mastodon: `${mastodonTotal - mastodon}/${mastodonTotal}`,
    adapter: `${adapterTotal - adapter}/${adapterTotal}`,
    remaining: mastodon + adapter,
  })));
  const complete = rows.filter(({ mastodon, adapter }) => mastodon + adapter === 0).length;
  const remaining = rows.reduce((sum, { mastodon, adapter }) => sum + mastodon + adapter, 0);
  console.log(`${complete}/${rows.length} locales complete; ${remaining} entries to translate or confirm.`);
  if (mode.startsWith('--check') && remaining) process.exitCode = 1;
}
