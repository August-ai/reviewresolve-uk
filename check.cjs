const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pages, files, fileForPath, origin } = require('./public-files.cjs');
const { previewServer } = require('./server.cjs');

const checkingBuild = process.argv.includes('--dist');
const root = checkingBuild ? path.join(__dirname, 'dist') : __dirname;
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function attr(tag, name) {
  return tag.match(new RegExp('\\s' + name + '\\s*=\\s*(["\\x27])(.*?)\\1', 'i'))?.[2];
}

function allFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    assert.ok(!entry.isSymbolicLink(), 'Build contains a symbolic link: ' + entry.name);
    if (!entry.isDirectory()) return [entry.name];
    return allFiles(path.join(directory, entry.name)).map(name => entry.name + '/' + name);
  });
}

for (const file of files) assert.ok(fs.statSync(path.join(root, file)).isFile(), file);
if (checkingBuild) assert.deepEqual(allFiles(root).sort(), [...files].sort(), 'Unexpected files in dist/');
for (const file of [...files].filter(name => name.endsWith('.js'))) new vm.Script(read(file), { filename: file });
assert.equal('https://' + read('CNAME').trim(), origin);
assert.ok(read('robots.txt').includes('Sitemap: ' + origin + '/sitemap.xml'));
assert.equal(read('sitemap.xml'), fs.readFileSync(path.join(__dirname, 'sitemap.xml'), 'utf8'));

const titles = new Set(), descriptions = new Set(), links = new Map();
let references = 0;
for (const file of [...files].filter(name => name.endsWith('.html'))) {
  const html = read(file);
  const pathname = '/' + file.replace(/(^|\/)index\.html$/, '$1');
  const base = origin + pathname;
  const tags = Array.from(html.matchAll(/<[a-z][\w:-]*\b[^>]*>/gi), match => match[0]);
  const priceLinks = tags.filter(tag => /^<a\b/i.test(tag) && attr(tag, 'class')?.split(/\s+/).includes('floating-prices'));
  assert.equal(priceLinks.length, pathname === '/' ? 0 : 1, file + ' floating price link');
  if (priceLinks.length) assert.equal(attr(priceLinks[0], 'href'), '/#pricing', file + ' floating price destination');
  const ids = tags.map(tag => attr(tag, 'id')).filter(Boolean);
  assert.equal(ids.length, new Set(ids).size, file + ' has duplicate IDs');
  assert.equal((html.match(/<h1\b/gi) || []).length, 1, file + ' needs one H1');
  assert.match(html, /<html\b[^>]*lang="en-GB"/i);
  const anchors = new Set();
  const robots = tags.find(tag => attr(tag, 'name') === 'robots');
  if (pages.has(pathname)) {
    assert.doesNotMatch(attr(robots || '', 'content') || '', /\bnoindex\b/i);
    const canonical = tags.filter(tag => attr(tag, 'rel') === 'canonical');
    assert.equal(canonical.length, 1, file + ' must declare one canonical');
    assert.equal(attr(canonical[0], 'href'), base);
    const preview = property => attr(tags.find(tag => attr(tag, 'property') === property) || '', 'content');
    assert.equal(preview('og:url'), base, file + ' has a mismatched sharing URL');
    assert.equal(preview('og:locale'), 'en_GB', file + ' has a mismatched sharing locale');
    assert.ok(preview('og:image:alt')?.trim(), file + ' needs a sharing image description');
    assert.match(attr(robots || '', 'content') || '', /\bmax-image-preview:large\b/i, file + ' needs the large image preview setting');
    const title = html.match(/<title>([^<]+)<\/title>/i)?.[1];
    const description = attr(tags.find(tag => attr(tag, 'name') === 'description') || '', 'content');
    assert.ok(title && !titles.has(title), file + ' needs a unique title');
    assert.ok(description && !descriptions.has(description), file + ' needs a unique description');
    titles.add(title);
    descriptions.add(description);
    const graphs = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)]
      .map(match => JSON.parse(match[1]));
    assert.ok(graphs.length, file + ' is missing structured data');
    const article = graphs.flatMap(graph => graph['@graph'] || [graph]).find(node => node['@type'] === 'BlogPosting');
    if (article) {
      assert.equal(article.mainEntityOfPage, base, file + ' has a mismatched article URL');
      assert.equal(article.image, preview('og:image'), file + ' has a mismatched article preview');
    }
    if (pathname !== '/') {
      assert.match(JSON.stringify(graphs), /"BreadcrumbList"/, file + ' needs breadcrumbs');
    }
  } else {
    assert.match(attr(robots || '', 'content') || '', /\bnoindex\b/i, file + ' should be noindex');
  }
  for (const tag of tags) {
    const srcset = attr(tag, 'srcset');
    if (srcset) {
      for (const candidate of srcset.split(',')) {
        const image = new URL(candidate.trim().split(/\s+/)[0], base);
        assert.ok(image.origin === origin && fileForPath(image.pathname), file + ' has a missing responsive image: ' + image);
        references++;
      }
    }
    const reference = attr(tag, 'href') || attr(tag, 'src') ||
      (attr(tag, 'property') === 'og:image' ? attr(tag, 'content') : undefined);
    if (!reference) continue;
    const url = new URL(reference.replace(/&amp;/g, '&'), base);
    if (url.origin !== origin) continue;
    const target = fileForPath(url.pathname);
    assert.ok(target, file + ' points outside the public inventory: ' + reference);
    if (url.hash) {
      const fragment = decodeURIComponent(url.hash.slice(1));
      assert.ok(read(target).includes('id="' + fragment + '"'), file + ' has a missing fragment: ' + reference);
    }
    if (/^<a\b/i.test(tag)) anchors.add(url.pathname);
    references++;
  }
  if (pages.has(pathname)) links.set(pathname, anchors);
}

const discovered = new Set(['/']);
for (const from of discovered) {
  for (const target of links.get(from)) {
    if (pages.has(target)) discovered.add(target);
  }
}
assert.deepEqual([...discovered].sort(), [...pages.keys()].sort(), 'The homepage crawl did not reach every sitemap page.');

const home = read('index.html');
const config = { window: {} };
vm.runInNewContext(read('config.js'), config);
const { preparation, removal } = config.window.REVIEWRESOLVE_CONFIG.fees;
assert.equal(preparation, 29);
assert.equal(removal, 99);
for (const file of ['index.html', 'terms.html']) {
  for (const amount of [preparation, removal, preparation * 3 + removal * 2]) {
    assert.ok(read(file).includes('£' + amount), file + ' has inconsistent service fees');
  }
}
const scenarios = new Set();
const pricing = read(pages.get('/google-review-removal-cost/'));
for (const [, row, cells] of pricing.matchAll(/(<tr\b[^>]*>)([\s\S]*?)<\/tr>/gi)) {
  if (attr(row, 'data-approved') === undefined) continue;
  const approved = Number(attr(row, 'data-approved')), removed = Number(attr(row, 'data-removed'));
  const amounts = [...cells.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)]
    .map(match => match[1].replace(/<[^>]*>/g, '').trim()).slice(-3);
  assert.deepEqual(amounts, [approved * preparation, removed * removal, approved * preparation + removed * removal]
    .map(amount => '£' + amount), 'Pricing example for ' + approved + ' approved and ' + removed + ' removed');
  scenarios.add(approved + '/' + removed);
}
assert.deepEqual([...scenarios].sort(), ['1/0', '1/1', '3/0', '3/2', '3/3']);
assert.match(home, /Luke Hapher/);
assert.match(home, /A great team to have on your side\./);
assert.doesNotMatch(home, /5,000|4\.9\/5|Canadian Owned|1–2 weeks/);

async function checkHttp() {
  const server = previewServer(root);
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    for (const pathname of pages.keys()) {
      const response = await fetch(base + pathname);
      assert.equal(response.status, 200, pathname);
      assert.equal(await response.text(), read(pages.get(pathname)));
    }
    const redirect = await fetch(base + '/guides?test=1', { redirect: 'manual' });
    assert.equal(redirect.status, 301);
    assert.equal(redirect.headers.get('location'), '/guides/?test=1');
    for (const pathname of ['/README.md', '/apps-script/Code.gs', '/_planning/UK-SEO-PLAN.md', '/public-files.cjs']) {
      assert.equal((await fetch(base + pathname, { method: 'HEAD' })).status, 404, pathname);
    }
    const missing = await fetch(base + '/missing/deep/path/');
    assert.equal(missing.status, 404);
    const errorPage = await missing.text();
    for (const [, reference] of errorPage.matchAll(/\s(?:href|src)="([^"]+)"/gi)) {
      if (reference.startsWith('#')) continue;
      const target = new URL(reference, missing.url);
      if (target.origin === base) assert.equal((await fetch(target, { method: 'HEAD' })).status, 200, reference);
    }
    assert.match(errorPage, /href="\/"[^>]*>Return to ReviewResolve/);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

checkHttp().then(() => {
  console.log('Verified ' + pages.size + ' indexable pages, ' + references + ' internal references, fees, HTTP routes and nested 404 recovery.');
}).catch(error => { console.error(error); process.exitCode = 1; });
