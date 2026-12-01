import { build } from 'esbuild';
import * as sass from 'sass';
import { mkdirSync, writeFileSync, cpSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
const versions = JSON.parse(readFileSync('sources.json', 'utf8')).versions;
for (const version of Object.keys(versions)) {
  const out = `dist/${version}`;
  const upstream = resolve(`upstream/${version}/app/javascript/mastodon`);
  const app = resolve(`apps/${version}`);
  mkdirSync(`${out}/styles`, { recursive: true });
  const css = sass.compile(`${app}/style.scss`, { silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'legacy-js-api', 'slash-div'] }).css;
  writeFileSync(`${out}/styles/style.css`, css);
  cpSync(`upstream/${version}/app/javascript/images`, `${out}/images`, { recursive: true });
  await build({ entryPoints: [`${app}/main.jsx`], bundle: true, outfile: `${out}/app.js`, loader: { '.js': 'jsx' }, define: { 'process.env.NODE_ENV': '"production"' }, minify: true,
    plugins: version === 'v1' ? [] : [{ name: 'standalone-boundaries', setup(builder) {
      builder.onResolve({ filter: /(^|\/)initial_state$/ }, () => ({ path: `${app}/initial-state.js` }));
      builder.onResolve({ filter: /^mastodon\/containers\/poll_container$/ }, () => ({ path: `${app}/poll-fallback.jsx` }));
      builder.onResolve({ filter: /^mastodon\// }, args => ({ path: resolve(upstream, args.path.slice('mastodon/'.length) + '.js') }));
    } }],
  });
  writeFileSync(`${out}/index.html`, readFileSync(`${app}/index.html`, 'utf8').replace('./style.css', './styles/style.css'));
  console.log(`Built ${version} (${versions[version].tag})`);
}
cpSync('LICENSE', 'dist/LICENSE');
cpSync('site/index.html', 'dist/index.html');
cpSync('site/picker.css', 'dist/picker.css');
writeFileSync('dist/.nojekyll', '');
