import { readFileSync, writeFileSync } from 'node:fs';

const loopbackHttp = 'http://localhost:* http://127.0.0.1:*';
const loopbackWs = 'ws://localhost:* ws://127.0.0.1:*';
const ocrVersions = new Set(['v3', 'v4', 'v4.7', 'v5']);

function writePolicy(page, sources = [], script = "'self'") {
  const directives = [
    "default-src 'none'",
    `script-src ${script}`,
    "base-uri 'none'",
    "form-action 'none'", // Sign-in uses fetch and top-level navigation.
    "object-src 'none'",
    ...sources,
  ];
  const html = readFileSync(page, 'utf8');
  const charset = /<meta charset="utf-8"\s*\/?\s*>/i;
  if (!charset.test(html)) throw new Error(`Missing charset meta tag in ${page}`);
  const meta = `<meta http-equiv="Content-Security-Policy" content="${directives.join('; ')}">`;
  writeFileSync(page, html.replace(charset, `$&\n${meta}\n`));
}

export function addContentSecurityPolicies(versions, publicRoutes, retired = []) {
  const siteAssets = ["style-src 'self'", "img-src 'self'"];
  writePolicy('dist/404.html', siteAssets);
  for (const route of publicRoutes) writePolicy(`dist/${route}index.html`, [...siteAssets, "manifest-src 'self'"]);
  // Settings reads the local hosted config and can unsubscribe from the selected server.
  writePolicy('dist/settings/index.html', [...siteAssets, `connect-src 'self' https: ${loopbackHttp}`]);
  writePolicy('dist/signed-in/index.html', ["img-src 'self'"]);
  // A retired version's address only forwards to its replacement.
  for (const version of retired) writePolicy(`dist/${version}/index.html`);
  for (const version of versions) {
    const ocr = ocrVersions.has(version);
    const interactionHelper = ['v4.7', 'v5'].includes(version);
    if (interactionHelper) {
      writePolicy(`dist/${version}/remote-interaction.html`, ['connect-src https:']);
    }
    writePolicy(`dist/${version}/index.html`, [
      `connect-src 'self' https: wss: ${loopbackHttp} ${loopbackWs}${ocr ? ' blob:' : ''}`,
      "style-src 'self' 'unsafe-inline'", // Legacy UI and runtime component styles.
      `img-src 'self' https: ${loopbackHttp} data: blob:`,
      `media-src 'self' https: ${loopbackHttp} blob: data:`,
      "font-src 'self' data:",
      interactionHelper ? "frame-src 'self' https:" : "frame-src https:", // Link previews and remote interaction dialogs.
      ocr ? "worker-src 'self' blob:" : "worker-src 'self'",
    ], ocr ? "'self' 'wasm-unsafe-eval'" : "'self'");
  }
}
