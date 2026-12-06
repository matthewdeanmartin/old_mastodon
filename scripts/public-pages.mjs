import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const read = path => readFileSync(path, 'utf8');
// Release families with a name of their own (spec/RELEASE_FAMILIES.md): the
// classic deck before and after Mastodon 4.0 changed its blue to purple.
const FAMILIES = { v3: 'blue', v4: 'purple' };
const escape = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const languageName = code => code === 'my' ? 'မြန်မာ' : new Intl.DisplayNames([code], { type: 'language' }).of(code);
const guides = {
  'use-the-old-mastodon-interface': {
    heading: 'How to use the old Mastodon interface',
    description: 'Find your familiar Mastodon layout, sign in with your existing account and switch between historical interfaces.',
  },
  install: {
    heading: 'Old Mastodon installation options',
    description: 'Use Old Mastodon in a browser, install it on your phone or Windows PC, or host a copy on GitHub Pages or localhost.',
  },
};

function languageLinks(languages, routes, root, label) {
  const anchors = languages.map(code => `<a href="${root}${routes[code]}" hreflang="${code}" lang="${code}" dir="auto">${escape(languageName(code))}</a>`);
  return `<details id="picker-languages"><summary>${escape(label)}</summary><div class="language-links">${anchors.join('\n')}</div></details>`;
}

function localizePicker(template, messages, layout) {
  return template
    .replace(/(data-i18n="([^"]+)"[^>]*>)[^<]*/g, (_, opening, key) => opening + escape(messages[key]))
    .replace(/<[^>]+data-i18n-label="([^"]+)"[^>]*>/g, (tag, key) => tag.replace(/aria-label="[^"]*"/, () => `aria-label="${escape(messages[key])}"`))
    .replace(/(data-layout-message="([^"]+)">)[^<]*/g, (_, opening, key) => opening + escape(layout['old_mastodon.layout.' + key]))
    .replace(/(<meta name="description" content=")[^"]*/, (_, opening) => opening + escape(messages.description))
    .replace('data-template=""', () => `data-template="${escape(messages.preview_caption)}"`);
}

export function checkLandingStrings(code, messages, english, layout, template) {
  const keys = new Set([...Object.keys(english), ...Array.from(
    template.matchAll(/data-i18n(?:-label)?="([^"]+)"/g), match => match[1])]);
  const tokens = text => [...text.matchAll(/\{[\w]+\}/g)].map(match => match[0]).sort().join(' ');
  const errors = [];
  for (const key of keys) {
    const value = messages[key];
    if (typeof value !== 'string' || !value.trim()) errors.push(key + ' is missing or blank');
    else if (tokens(value) !== tokens(english[key] ?? '')) errors.push(key + ' has incorrect placeholders');
  }
  for (const [, name] of template.matchAll(/data-layout-message="([^"]+)"/g)) {
    const key = 'old_mastodon.layout.' + name;
    if (typeof layout?.[key] !== 'string' || !layout[key].trim()) errors.push(key + ' is missing or blank');
  }
  if (errors.length) throw new Error('Landing page ' + code + ': ' + [...new Set(errors)].join(', '));
}

function article(title, description, body, footer, root) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title><meta name="description" content="${escape(description)}">
<link rel="stylesheet" href="${root}picker.css"><link rel="icon" href="${root}android-chrome-192x192.png"></head>
<body><main class="guide">${body}<footer>${footer}</footer></main></body></html>`;
}

function writeLicensePage(output) {
  const [titleBlock, ...paragraphs] = read('LICENSE').trim().split(/\r?\n\s*\r?\n/);
  const [heading, version] = titleBlock.split(/\r?\n/).map(line => line.trim());
  const sections = new Map([
    ['Preamble', 'preamble'],
    ['TERMS AND CONDITIONS', 'terms'],
    ['How to Apply These Terms to Your New Programs', 'application'],
  ]);
  const blocks = paragraphs.map(block => {
    const text = block.trim();
    if (sections.has(text)) return `<h2 id="${sections.get(text)}">${escape(text)}</h2>`;
    const clause = /^(\d+)\. [^\n]+$/.exec(text);
    if (clause) return `<h3 id="section-${clause[1]}">${escape(text)}</h3>`;
    return `<p>${escape(text)}</p>`;
  });
  const body = `<a href="../">Old Mastodon</a>
<article id="license-text"><h1>${escape(heading)}</h1><p>${escape(version)}</p>
${blocks.join('\n')}</article>`;
  const page = article('AGPLv3 license · Old Mastodon', 'GNU Affero General Public License, version 3.',
    body, '<a href="../">Back to Old Mastodon</a>', '../');
  mkdirSync(join(output, 'agpl-3.0'), { recursive: true });
  writeFileSync(join(output, 'agpl-3.0/index.html'), page);
}

export function buildPublicPages(versions, adapterCatalogs, output = 'dist') {
  const template = read('site/index.html');
  const englishMessages = JSON.parse(read('site/messages/en.json'));
  const languages = readdirSync('site/messages').filter(name => name.endsWith('.json')).map(name => name.slice(0, -5));
  languages.sort((a, b) => languageName(a).localeCompare(languageName(b), 'en'));
  const pickers = {}, comparisons = {};
  for (const code of languages) {
    pickers[code] = code === 'en' ? '' : code.toLowerCase() + '/';
    comparisons[code] = pickers[code] + 'versions/';
  }
  const groups = [pickers, comparisons];
  function emit(route, code, title, description, html) {
    const dir = new Intl.Locale(code).getTextInfo?.().direction || (['ar', 'fa', 'ur'].includes(code) ? 'rtl' : 'ltr');
    const social = `<meta property="og:type" content="website"><meta property="og:site_name" content="Old Mastodon">
<meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}">
<meta name="twitter:card" content="summary_large_image"><!-- public-page-urls -->`;
    mkdirSync(join(output, route), { recursive: true });
    writeFileSync(join(output, route, 'index.html'), html.replace('<html lang="en">', `<html lang="${code}" dir="${dir}">`).replace('</head>', () => social + '</head>'));
  }

  for (const code of languages) {
    const m = JSON.parse(read(`site/messages/${code}.json`));
    const root = code === 'en' ? './' : '../';
    const layout = code === 'en' ? adapterCatalogs.english : adapterCatalogs.translations[code];
    checkLandingStrings(code, m, englishMessages, layout, template);
    const options = languages.map(lang => `<option value="${lang}" lang="${lang}"${lang === code ? ' selected' : ''}>${escape(languageName(lang))}</option>`);
    const english = code === 'en' ? '' : ' <small lang="en">(English)</small>';
    const guideLinks = `<a href="./versions/">${escape(m.compare_versions_link)}</a>
<a href="${root}use-the-old-mastodon-interface/" hreflang="en">${escape(m.old_interface_guide_link)}${english}</a>
<a href="${root}install/" hreflang="en">${escape(m.install_options_link)}${english}</a>`;
    const picker = localizePicker(template, m, layout)
      .replaceAll('href="./', 'href="' + root).replaceAll('src="./', 'src="' + root)
      .replace('<!-- language-options -->', () => `<option value="">${escape(m.browser_language)}</option>\n` + options.join('\n'))
      .replace('<!-- guide-links -->', () => guideLinks)
      .replace('<!-- language-links -->', () => languageLinks(languages, pickers, root, m.languages_link));
    emit(pickers[code], code, m.page_title, m.description, picker);

    const compareRoot = code === 'en' ? '../' : '../../';
    const cards = Object.entries(versions).map(([version, release]) => {
      const key = version.replace('.', '');
      const when = m[key + '_when'];
      const label = version === 'v0' ? '0.1.2+49' : release.tag;
      const family = FAMILIES[version];
      const badge = version === 'v0' ? '<span class="family" lang="en">Left Shark</span>' : family ? `<span class="family family-${family}">${escape(m['family_' + family])}</span>
` : '';
      return `<section><h2><a href="../#version-${version}">${escape(when)}</a></h2>
${badge}<figure><img src="${compareRoot}previews/${version}.jpg" alt="${escape(m.preview_caption.replace('{version}', 'Old Mastodon ' + version))}" width="1280" height="800" loading="lazy">
<figcaption>${escape(m['compare_' + key])}</figcaption></figure>
<a href="https://github.com/mastodon/mastodon/tree/${release.commit}">${escape(m.source_code)} · ${label}</a></section>`;
    });
    const title = m.compare_versions_link + ' · Old Mastodon';
    const body = `<a href="../">Old Mastodon</a><h1>${escape(m.compare_versions_link)}</h1><p>${escape(m.compare_intro)}</p>
<div class="comparison">${cards.join('\n')}</div><p>${escape(m.guest_note)}</p>`;
    const footer = `<a href="../#versions">${escape(m.pick_version)}</a>` + languageLinks(languages, comparisons, compareRoot, m.languages_link);
    emit(comparisons[code], code, title, m.compare_intro, article(title, m.compare_intro, body, footer, compareRoot));
  }

  for (const [slug, { heading, description }] of Object.entries(guides)) {
    const route = slug + '/';
    groups.push({ en: route });
    const title = heading.includes('Old Mastodon') ? heading : heading + ' · Old Mastodon';
    const body = `<a href="../">Old Mastodon</a><h1>${escape(heading)}</h1>\n` + read(`site/guides/${slug}.html`);
    emit(route, 'en', title, description, article(title, description, body, '<a href="../#versions">Choose a Mastodon version</a>', '../'));
  }
  // The publisher stamps the actual Pages origin only when promoting these routes.
  writeFileSync(join(output, 'public-pages.json'), JSON.stringify(groups, null, 2) + '\n');
  writeLicensePage(output);
  return [...groups.flatMap(group => Object.values(group)), 'agpl-3.0/'];
}
