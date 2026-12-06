import {mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {parseArgs} from 'node:util';
import {fileURLToPath} from 'node:url';
import {catalog, loadTranslationCampaign} from './translation-campaign.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const readJson = async path => JSON.parse(await readFile(path, 'utf8'));
const {values: options} = parseArgs({options: {
  output: {type: 'string'},
  'upstream-only': {type: 'boolean'},
}});

const cldrVersion = '49.0.0';
const cldrUrl = `https://raw.githubusercontent.com/unicode-org/cldr-json/${cldrVersion}/cldr-json/cldr-core/supplemental/territoryInfo.json`;
const {versions} = await readJson(resolve(root, 'sources.json'));
const {tag, commit} = versions['v4.7'];
const upstreamUrl = `https://raw.githubusercontent.com/mastodon/mastodon/${commit}/config/initializers/i18n.rb`;
const upstreamCatalogs = resolve(root, 'upstream/v4.7/app/javascript/mastodon/locales');
const adapterMessages = resolve(root, 'apps/adapter-i18n/messages');

async function fetchText(url) {
  const response = await fetch(url, {signal: AbortSignal.timeout(20_000)});
  if (!response.ok) throw new Error(`Could not fetch ${url} (HTTP ${response.status})`);
  return response.text();
}

function upstreamLocales(config) {
  const list = config.match(/^\s*config\.i18n\.available_locales = \[\r?\n([\s\S]+?)^\s*\]/m)?.[1];
  if (!list) throw new Error('Could not find the Mastodon available-locales list');
  return new Set(list.trim().split(/\r?\n/).map(line => {
    const entry = line.match(/^\s*:(?:'([\w-]+)'|([\w-]+)),?\s*$/);
    if (!entry) throw new Error(`Unexpected Mastodon locale entry: ${line}`);
    return entry[1] ?? entry[2];
  }));
}

const speakerGroups = {nn: 'no', ry: 'rue', tai: 'nan'};
const names = {
  ku: 'Northern Kurdish (Kurmanji)',
  'nan-TW': 'Taiwanese Hokkien (Taiwan)',
  no: 'Norwegian Bokmål',
  ry: 'Rusyn',
  tai: 'Taiwanese Hokkien (romanized)',
};
const noComparableTotal = new Set(['eo', 'ia', 'ie', 'io', 'la', 'sa', 'tlh', 'tok']);
const displayNames = new Intl.DisplayNames('en', {type: 'language', fallback: 'none'});

function speakerTotals(territories) {
  const totals = new Map();
  for (const territory of Object.values(territories)) {
    const shares = new Map();
    for (const [code, data] of Object.entries(territory.languagePopulation ?? {})) {
      const base = code.split(/[-_]/)[0];
      // CLDR lists Arabic-script Kurdish separately. Leave it out of the
      // Kurmanji group, since the Sorani catalog uses its own ckb estimate.
      if (base === 'ku' && /[-_]Arab$/.test(code)) continue;
      const group = base === 'nb' ? 'no' : (speakerGroups[base] ?? base);
      const share = Number(data._populationPercent);
      // Script and written-standard audiences can overlap within a territory.
      shares.set(group, Math.max(shares.get(group) ?? 0, share));
    }
    for (const [group, share] of shares) {
      totals.set(group, (totals.get(group) ?? 0) + Number(territory._population) * share / 100);
    }
  }
  return totals;
}

const [cldrText, upstreamConfig, files, adapterEnglish] = await Promise.all([
  fetchText(cldrUrl), fetchText(upstreamUrl), readdir(upstreamCatalogs),
  readJson(resolve(adapterMessages, 'en.json')),
]);
const cldr = JSON.parse(cldrText).supplemental;
if (cldr.version._cldrVersion !== cldrVersion.split('.')[0] || !cldr.territoryInfo) {
  throw new Error('Unexpected CLDR population dataset');
}
const totals = speakerTotals(cldr.territoryInfo);
const enabled = upstreamLocales(upstreamConfig);
const campaign = loadTranslationCampaign();
const english = Object.entries(campaign.english);
const adapterKeys = Object.keys(adapterEnglish);
const locales = files.filter(file => file.endsWith('.json') && file !== 'defaultMessages.json'
  && !file.startsWith('whitelist_')).map(file => file.slice(0, -5));

const rows = await Promise.all(locales.map(async code => {
  const base = code.split('-')[0];
  const group = speakerGroups[base] ?? base;
  const stock = await readJson(resolve(upstreamCatalogs, code + '.json'));
  const local = catalog('v4.7', code);
  const approved = campaign.locales.get(code)?.approved ?? {};
  let missing = 0;
  let review = 0;
  for (const [key, source] of english) {
    const message = approved[key] ?? local[key];
    if (!campaign.compatible(message, source)) missing++;
    else if (group !== 'en' && !Object.hasOwn(approved, key) && message.trim() === source.trim()) review++;
  }
  const adapter = await readJson(resolve(adapterMessages, code + '.json')).catch(error => {
    if (error.code === 'ENOENT') return {};
    throw error;
  });
  const shared = adapterKeys.filter(key => !Object.hasOwn(adapter, key)).length;
  return {
    code, group, name: names[code] ?? displayNames.of(code) ?? code,
    enabled: enabled.has(code), empty: Object.keys(stock).length === 0,
    speakers: noComparableTotal.has(group) ? null : (totals.get(group) ?? null),
    missing, review, shared, open: missing + review + (group === 'en' ? 0 : shared),
  };
}));
rows.sort((a, b) => (b.speakers ?? -1) - (a.speakers ?? -1)
  || a.group.localeCompare(b.group, 'en') || a.code.localeCompare(b.code, 'en'));

const number = new Intl.NumberFormat('en');
const estimate = new Intl.NumberFormat('en', {notation: 'compact', maximumSignificantDigits: 3});
const shown = options['upstream-only'] ? rows.filter(row => row.enabled) : rows;
const stockOnly = rows.filter(row => !row.enabled);
const upstreamWithoutCatalog = [...enabled].filter(code => !locales.includes(code));
const upstreamRows = rows.filter(row => row.enabled);
const upstreamOpen = upstreamRows.reduce((sum, row) => sum + row.open, 0);
const upstreamComplete = upstreamRows.filter(row => row.open === 0).length;
const report = [
  `# Mastodon ${tag} locale coverage by speaker population`,
  '',
  `${shown.length} rows shown. Mastodon ships ${rows.length} frontend catalogs and lists ${rows.length - stockOnly.length} of those in its available-locale configuration.`,
  `Of the Mastodon-enabled catalogs, ${upstreamComplete} have no open entries and ${upstreamRows.length - upstreamComplete} have ${number.format(upstreamOpen)} entries to translate or review.`,
  `[Upstream locale configuration](${upstreamUrl}) · [Pinned frontend catalogs](https://github.com/mastodon/mastodon/tree/${commit}/app/javascript/mastodon/locales)`,
  '',
  ...upstreamWithoutCatalog.map(code => `Upstream also lists \`${code}\` without a matching frontend catalog in the pinned snapshot.`),
  'The speaker column estimates first- and second-language users with enough fluency to use a software interface. It sums territory population × language share from CLDR, taking the largest share across overlapping scripts and written standards in each territory. Locale variants that share a speaker group share its estimate. Those estimates cannot be added together.',
  `[Unicode CLDR population definition](https://cldr.unicode.org/index/cldr-spec/definitions) · [CLDR ${cldrVersion} territory data](${cldrUrl})`,
  '',
  'Chinese variants share the CLDR Chinese estimate. Both Hokkien catalogs use the broader Min Nan estimate. The Punjabi estimate spans scripts while the shipped catalog uses Gurmukhi. An em dash indicates that there is no comparable global estimate in this report. A 2024 community estimate put fluent Klingon speakers at roughly 40–60, which uses a different threshold from CLDR.',
  '[Klingon community estimate](https://lists.kli.org/archives/list/tlhingan-hol%40lists.kli.org/thread/EE3GPPLZDBA5ARYG5R5HZYHPIYK6CP24/) · [Toki Pona speaker context](https://tokipona.org/universal_language)',
  '',
  `Mastodon gaps are missing, blank or placeholder-incompatible entries out of ${english.length} English messages after active overlays. Review counts are valid entries that still match English and lack an explicit approval. English variants may use the same wording. Shared gaps count absent entries out of ${adapterKeys.length} project labels. British English inherits the default English labels, so its inherited labels are excluded from the open total. Pending overlays are excluded from the counts.`,
  '',
  '| Catalog | Language or variant | Mastodon upstream | Speaker group | Global speakers ≈ | UI gaps | UI review | Shared gaps | Total open |',
  '| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |',
  ...shown.map(row => {
    const status = row.enabled ? 'Enabled' : 'Catalog only';
    const speakers = row.speakers === null ? '—' : estimate.format(row.speakers);
    const shared = row.group === 'en' && row.shared ? `${row.shared} inherited` : number.format(row.shared);
    return `| \`${row.code}\` | ${row.name} | ${status}${row.empty ? ' (empty)' : ''} | ${row.group} | ${speakers} | ${number.format(row.missing)} | ${number.format(row.review)} | ${shared} | ${number.format(row.open)} |`;
  }),
  '',
  'Regenerate from the repository root with `node scripts/v47-locale-report.mjs --output ops/V47_LOCALE_REPORT.md`. Add `--upstream-only` for just Mastodon-enabled frontend catalogs. Omit `--output` to print the table.',
  '',
].join('\n');

if (options.output) {
  const output = resolve(options.output);
  await mkdir(dirname(output), {recursive: true});
  await writeFile(output, report, 'utf8');
} else {
  process.stdout.write(report);
}
