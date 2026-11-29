const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { Script } = require('node:vm');
const root = __dirname;
for (const name of ['app.js', 'config.js', 'server.cjs', 'build.cjs']) new Script(fs.readFileSync(path.join(root, name), 'utf8'), { filename: name });
const pages = ['index.html', 'privacy.html', 'terms.html', '404.html'];
let checked = 0;
for (const page of pages) {
  const html = fs.readFileSync(path.join(root, page), 'utf8');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(ids.length, new Set(ids).size, `${page}: duplicate IDs`);
  assert.match(html, /lang="en-GB"/);
  assert.equal((html.match(/<h1\b/g) || []).length, 1, `${page}: one h1`);
  for (const match of html.matchAll(/(?:href|src)="([^"#]*)(#[^"]*)?"/g)) {
    const [, file, fragment] = match;
    if (/^(?:https?:|data:|mailto:)/.test(file)) continue;
    const target = !file ? page : file === './' ? 'index.html' : file;
    assert.ok(fs.existsSync(path.join(root, target)), `${page}: missing ${target}`);
    if (fragment) assert.ok(fs.readFileSync(path.join(root, target), 'utf8').includes(`id="${fragment.slice(1)}"`), `${page}: missing ${fragment}`);
    checked++;
  }
}
const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
assert.match(home, /£29/); assert.match(home, /£99/); assert.match(home, /£285/);
assert.match(home, /Luke Hapher/); assert.match(home, /A great team to have on your side\./);
assert.ok(!/5,000|4\.9\/5|Canadian Owned|1–2 weeks/.test(home), 'No unverified cross-brand statistics');
console.log(`Passed: JavaScript syntax, page structure, ${checked} local links/assets, UK pricing and testimonial attribution.`);
