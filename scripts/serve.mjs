import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
const root = resolve('dist');
const contentTypes = {
  '.html': 'text/html', '.xml': 'application/xml', '.jpg': 'image/jpeg', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.gif': 'image/gif',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.wasm': 'application/wasm',
  '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg',
};

export function createStaticServer(mount = '/old_mastodon/') {
  const prefix = new URL(mount, 'http://localhost').pathname.replace(/\/?$/, '/');
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (!url.pathname.startsWith(prefix) && url.pathname !== prefix.slice(0, -1)) { res.writeHead(404).end(); return; }
      let file = resolve(root, decodeURIComponent(url.pathname.slice(prefix.length)));
      if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
      if ((await stat(file)).isDirectory()) {
        if (!url.pathname.endsWith('/')) {
          res.writeHead(308, { Location: url.pathname + '/' + url.search }).end();
          return;
        }
        file = resolve(file, 'index.html');
      }
      const data = await readFile(file);
      res.setHeader('Permissions-Policy', 'accelerometer=(), gyroscope=(), magnetometer=()');
      res.setHeader('Content-Type', contentTypes[extname(file)] || 'application/octet-stream');
      res.end(data);
    } catch {
      const template = await readFile(resolve(root, '404.html'), 'utf8').catch(() => '');
      const html = template.replace(/(href|src)="\.\//g, (_, attr) => attr + '="' + prefix);
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }).end(html || 'Not found');
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createStaticServer(process.argv[2]).listen(4187, '127.0.0.1');
}
