const fs = require('node:fs');
const path = require('node:path');

const origin = 'https://reviewresolve.co.uk';
const sitemap = fs.readFileSync(path.join(__dirname, 'sitemap.xml'), 'utf8');
const pages = new Map();
for (const [, address] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
  const url = new URL(address);
  if (address !== origin + url.pathname || !/^\/(?:[a-z0-9-]+\/)*$/.test(url.pathname) || pages.has(url.pathname)) {
    throw new Error('Expected a unique canonical directory URL in sitemap.xml: ' + address);
  }
  pages.set(url.pathname, url.pathname.slice(1) + 'index.html');
}
if (!pages.has('/')) throw new Error('The sitemap must include the homepage.');

const files = new Set([
  ...pages.values(), '404.html', 'privacy.html', 'terms.html', 'robots.txt', 'sitemap.xml', 'BingSiteAuth.xml', 'CNAME',
  'styles.css', 'design.css', 'lower.css', 'resource-pages.css', 'app.js', 'config.js',
  'assets/favicon.svg', 'assets/luke-hapher.webp', 'assets/high-street.webp', 'assets/high-street-mobile.webp',
  'assets/dm-sans-latin.woff2', 'assets/lora-italic-latin.woff2', 'assets/DM-Sans-OFL.txt', 'assets/Lora-OFL.txt'
]);
if (pages.has('/blog/')) {
  files.add('blog/blog.css');
  files.add('blog/feed.xml');
  for (const route of pages.keys()) {
    const slug = /^\/blog\/([a-z0-9-]+)\/$/.exec(route)?.[1];
    if (!slug || slug === 'editorial') continue;
    const post = JSON.parse(fs.readFileSync(path.join(__dirname, 'content', 'blog', slug + '.json'), 'utf8'));
    files.add('blog/media/' + slug + '.webp');
    if (post.study) files.add('blog/media/' + slug + '.csv');
  }
}
if (pages.has('/guides/')) {
  files.add('guides/directory.css');
  files.add('guides/find-guides.js');
}
if (pages.has('/guides/google-review-removal-appeal/')) {
  files.add('guides/google-review-removal-appeal/worksheet.js');
}
if (pages.has('/google-review-removal-checker/')) {
  files.add('google-review-removal-checker/checker.css');
  files.add('google-review-removal-checker/checker.js');
}

function fileForPath(pathname) {
  const file = pathname.slice(1);
  return pages.get(pathname) || (files.has(file) ? file : undefined);
}

module.exports = { files, fileForPath, pages, origin };
