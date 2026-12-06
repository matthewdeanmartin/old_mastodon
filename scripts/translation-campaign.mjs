import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const targetLocales = [
  'ar', 'bn', 'de', 'es', 'fa', 'fil', 'fr', 'hi', 'id', 'it',
  'ja', 'kn', 'ko', 'ml', 'mr', 'ms', 'my', 'nl', 'pa', 'pl',
  'pt-BR', 'ru', 'ta', 'te', 'th', 'tr', 'uk', 'ur', 'vi', 'zh-CN',
];
export const backportVersions = ['v3', 'v4'];
export const landingFollowupLocales = [
  'be', 'cs', 'cy', 'da', 'el', 'es-AR', 'es-MX', 'et', 'eu', 'fi',
  'fr-CA', 'ga', 'gd', 'gl', 'hu', 'ig', 'is', 'mr', 'nan-TW', 'nn',
  'pt-PT', 'ro', 'si', 'sq',
  'sv', 'ur', 'zh-HK', 'zh-TW',
];
const campaignLocales = new Set([...targetLocales, ...landingFollowupLocales]);

const root = fileURLToPath(new URL('../', import.meta.url));
const overlayDir = resolve(root, 'apps/v4.7/translation-overlays');
const requireV47 = createRequire(resolve(root, 'apps/v4.7/package.json'));
const readJson = path => JSON.parse(readFileSync(path, 'utf8'));

export function catalogRoot(version) {
  const frontend = ['v4.7', 'v5'].includes(version) ? 'app/javascript' : 'frontend';
  return resolve(root, 'apps', version, frontend, 'mastodon/locales');
}

export function catalog(version, code) {
  const path = resolve(catalogRoot(version), code + '.json');
  return existsSync(path) ? readJson(path) : {};
}

function messageSignature(message, parse, TYPE, ignoreTag = false) {
  const fields = new Set();
  const addFields = elements => {
    for (const node of elements) {
      if (node.type === TYPE.literal || node.type === TYPE.pound) continue;
      fields.add(node.type === TYPE.tag ? `tag:${node.value}` : `arg:${node.value}`);
      if (node.children) addFields(node.children);
      for (const option of Object.values(node.options || {})) addFields(option.value);
    }
  };
  addFields(parse(message, { ignoreTag }));
  if (ignoreTag) {
    for (const tag of message.matchAll(/<\/?([a-z][\w-]*)(?:\s[^<>]*)?\s*\/?>/gi)) {
      fields.add(`tag:${tag[1]}`);
    }
  }
  return [...fields].sort().join('\n');
}

export function loadTranslationCampaign() {
  const { parse, TYPE } = requireV47('@formatjs/icu-messageformat-parser');
  const signature = (message, ignoreTag) => messageSignature(message, parse, TYPE, ignoreTag);
  const describeSource = source => {
    try { return { fields: signature(source), ignoreTag: false }; }
    catch {
      // Some help messages contain literal HTML such as a void <br> tag.
      return { fields: signature(source, true), ignoreTag: true };
    }
  };
  const english = catalog('v4.7', 'en');
  const signatures = new Map(Object.values(english).map(source => [source, describeSource(source)]));
  const compatible = (message, source) => {
    if (typeof message !== 'string' || !message.trim()) return false;
    try {
      const { fields, ignoreTag } = signatures.get(source) ?? describeSource(source);
      return signature(message, ignoreTag) === fields;
    }
    catch { return false; }
  };
  const overlayFiles = existsSync(overlayDir) ? readdirSync(overlayDir).filter(name => name.endsWith('.json')) : [];
  for (const file of overlayFiles) {
    if (!campaignLocales.has(basename(file, '.json'))) throw new Error(`Unexpected v4.7 translation overlay: ${file}`);
  }
  const locales = new Map();
  for (const code of campaignLocales) {
    const upstream = catalog('v4.7', code);
    const file = code + '.json';
    const overlay = overlayFiles.includes(file) ? readJson(resolve(overlayDir, file)) : {};
    if (!overlay || typeof overlay !== 'object' || Array.isArray(overlay)) {
      throw new Error(`v4.7 ${code}: translation overlay must be a JSON object`);
    }
    const approved = {};
    const translated = {};
    const missing = {};
    if (!Object.keys(upstream).length) throw new Error(`v4.7 has no catalog for ${code}`);
    for (const [key, entry] of Object.entries(overlay)) {
      if (!Object.hasOwn(english, key) || english[key] !== entry?.source) {
        throw new Error(`v4.7 ${code}/${key}: English source changed or key is unknown`);
      }
      if (!compatible(entry.message, entry.source)) {
        throw new Error(`v4.7 ${code}/${key}: translation is empty, malformed, or changes placeholders`);
      }
      approved[key] = entry.message;
    }
    for (const [key, source] of Object.entries(english)) {
      const message = upstream[key];
      if (Object.hasOwn(approved, key)) translated[key] = approved[key];
      else if (compatible(message, source) && message.trim() !== source.trim()) translated[key] = message;
      else missing[key] = { source, message: '', ...(message && message !== source ? { previous: message } : {}) };
    }
    locales.set(code, { approved, translated, missing });
  }
  return { english, locales, compatible };
}

export function translationBackports(campaign, english, code, historical, accepts = campaign.compatible) {
  const translated = campaign.locales.get(code)?.translated;
  if (!translated) return {};
  const additions = {};
  for (const [key, source] of Object.entries(english)) {
    if (campaign.english[key] !== source || !Object.hasOwn(translated, key)) continue;
    const existing = historical[key];
    if (accepts(existing, source) && existing.trim() !== source.trim()) continue;
    if (accepts(translated[key], source)) additions[key] = translated[key];
  }
  return additions;
}

export function catalogTransform(version, campaign = loadTranslationCampaign(), historicalOverrides = {}) {
  const catalogs = catalogRoot(version);
  const english = version === 'v4.7' ? campaign.english : catalog(version, 'en');
  return (path, contents) => {
    if (!path.endsWith('.json') || resolve(dirname(path)) !== catalogs) return;
    const code = basename(path, '.json');
    const tracked = campaign.locales.get(code);
    if (!tracked && (version === 'v4.7' || !historicalOverrides[code])) return;
    const historical = JSON.parse(contents ?? readFileSync(path, 'utf8'));
    const additions = version === 'v4.7' ? tracked.approved
      : { ...translationBackports(campaign, english, code, historical), ...historicalOverrides[code] };
    if (Object.keys(additions).length) return JSON.stringify({ ...historical, ...additions });
  };
}

export function viteTranslationCampaign() {
  const apply = catalogTransform('v4.7');
  return {
    name: 'old-mastodon-translation-campaign',
    enforce: 'pre',
    transform: (source, path) => apply(path, source),
  };
}
