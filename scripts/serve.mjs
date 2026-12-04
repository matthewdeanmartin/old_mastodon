import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
const root = resolve('dist');
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (!url.pathname.startsWith('/old_mastodon/')) { res.writeHead(404).end(); return; }
    let path = decodeURIComponent(url.pathname.slice('/old_mastodon/'.length));
    if (path.endsWith('/') || !path) path += 'index.html';
    const file = resolve(root, path);
    if (!file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    const data = await readFile(file);
    res.setHeader('Permissions-Policy', 'accelerometer=(), gyroscope=(), magnetometer=()');
    res.setHeader('Content-Type', ({'.webmanifest':'application/manifest+json','.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.png':'image/png', '.svg':'image/svg+xml'})[extname(file)] || 'application/octet-stream');
    res.end(data);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(4187, '127.0.0.1');
