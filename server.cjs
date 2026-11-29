const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const allowed = new Set(['index.html', 'privacy.html', 'terms.html', '404.html', 'styles.css', 'design.css', 'lower.css', 'app.js', 'config.js', 'robots.txt', 'sitemap.xml', 'assets/favicon.svg', 'assets/luke-hapher.webp', 'assets/high-street.webp', 'assets/dm-sans-latin.woff2', 'assets/lora-italic-latin.woff2', 'assets/DM-Sans-OFL.txt', 'assets/Lora-OFL.txt']);
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };
const server = http.createServer((request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) { response.writeHead(405, { Allow: 'GET, HEAD' }).end(); return; }
  let relative;
  try { relative = decodeURIComponent(new URL(request.url, 'http://localhost').pathname).replace(/^\//, '') || 'index.html'; }
  catch { response.writeHead(400).end(); return; }
  if (!allowed.has(relative)) { response.writeHead(404, { 'Content-Type': types['.html'] }); response.end(fs.readFileSync(path.join(root, '404.html'))); return; }
  response.writeHead(200, { 'Content-Type': types[path.extname(relative)], 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' });
  if (request.method === 'HEAD') response.end(); else fs.createReadStream(path.join(root, relative)).pipe(response);
});
server.listen(Number(process.env.PORT || 4187), '127.0.0.1', () => console.log(`ReviewResolve preview: http://127.0.0.1:${server.address().port}/`));
server.on('error', error => { console.error(error.message); process.exitCode = 1; });
