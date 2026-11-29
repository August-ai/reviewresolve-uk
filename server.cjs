const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { fileForPath, pages } = require('./public-files.cjs');

const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8', '.csv': 'text/csv; charset=utf-8'
};

function previewServer(root) {
  return http.createServer((request, response) => {
    if (!['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    let url, pathname;
    try {
      url = new URL(request.url, 'http://localhost');
      pathname = decodeURIComponent(url.pathname);
    } catch {
      response.writeHead(400).end();
      return;
    }
    if (pages.has(pathname + '/')) {
      response.writeHead(301, { Location: pathname + '/' + url.search }).end();
      return;
    }
    const file = fileForPath(pathname);
    const target = file || '404.html';
    fs.readFile(path.join(root, target), (error, body) => {
      if (error) {
        response.writeHead(500).end();
        return;
      }
      response.writeHead(file ? 200 : 404, {
        'Content-Type': types[path.extname(target)] || 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'strict-origin-when-cross-origin'
      });
      response.end(request.method === 'HEAD' ? undefined : body);
    });
  });
}

if (require.main === module) {
  const root = process.argv.includes('--dist') ? path.join(__dirname, 'dist') : __dirname;
  const server = previewServer(root);
  server.on('error', error => { console.error(error.message); process.exitCode = 1; });
  server.listen(Number(process.env.PORT || 4187), '127.0.0.1', () => {
    console.log('ReviewResolve preview: http://127.0.0.1:' + server.address().port + '/');
  });
}

module.exports = { previewServer };
