import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

test('local stylesheet assets resolve relative to their built CSS files', () => {
  const styles = readdirSync('dist', { recursive: true }).filter(name => name.endsWith('.css'));
  assert.ok(styles.length);
  for (const style of styles) {
    const file = pathToFileURL(resolve('dist', style));
    const css = readFileSync(file, 'utf8');
    for (const [, , reference] of css.matchAll(/url\(\s*(["']?)(.*?)\1\s*\)/g)) {
      if (/^(?:data:|https?:|#)/i.test(reference)) continue;
      assert.ok(!reference.startsWith('/'), `${style}: ${reference} depends on the site root`);
      assert.ok(existsSync(fileURLToPath(new URL(reference, file))), `${style}: missing ${reference}`);
    }
  }
});
