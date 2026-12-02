const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const origin = 'https://reviewresolve.co.uk';
const editorial = '/blog/editorial/';
const editorialAuthor = { type: 'Organization', name: 'ReviewResolve editorial team', path: editorial };
const check = process.argv.includes('--check');
const outputs = new Map();
const categories = [
  ['Hiring and pricing', 'hiring', 'Compare fees, scope and what to approve.'],
  ['Policy and evidence', 'evidence', 'Work out what happened and which Google route fits.'],
  ['Clinics and practices', 'clinics', 'Handle reviews involving patients, images and shared premises.'],
  ['UK business sectors', 'sectors', 'Identify the listing, supplier or service that the review actually describes.']
];
const coreLinks = {
  '/guides/': 'Google review help directory',
  '/guides/fake-google-reviews/': 'Assess a suspected fake review',
  '/guides/google-review-removal-appeal/': 'Check an appeal and prepare your evidence',
  '/google-review-removal-checker/': 'Check if this Google review may qualify for removal',
  '/google-review-removal-cost/': 'Compare UK Google review removal fees',
  '/#how-it-works': 'What our UK Google review removal service covers',
  '/#assessment': 'Request a free assessment'
};

const escape = value => String(value).replace(/[&<>"']/g, ch => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[ch]);
const dateLabel = date => new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
}).format(new Date(date));
const time = date => '<time datetime="' + date + '">' + dateLabel(date) + '</time>';
const urlFor = post => '/blog/' + post.slug + '/';
const imageFor = post => '/blog/media/' + post.slug + '.webp';
const dataFor = post => '/blog/media/' + post.slug + '.csv';
const link = (href, label) => '<a href="' + escape(href) + '">' + escape(label) + '</a>';
const p = text => '<p>' + escape(text) + '</p>';
const write = (file, value) => outputs.set(file, value.trim() + '\n');
const contributorNames = JSON.parse(fs.readFileSync(path.join(root, 'content', 'blog-contributors.json'), 'utf8'));
const contributors = new Map(Object.entries(contributorNames));
const names = new Set();
for (const [id, name] of contributors) {
  assert.match(id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid contributor ID');
  assert.ok(typeof name === 'string' && name.trim() === name && name, id + ' needs a display name');
  assert.ok(!names.has(name.toLowerCase()), 'Duplicate contributor name: ' + name);
  names.add(name.toLowerCase());
}
const articleAuthor = post => post.contributor
  ? { type: 'Person', name: contributors.get(post.contributor), path: editorial + '#contributor-' + post.contributor }
  : editorialAuthor;
const contentDir = path.join(root, 'content', 'blog');
const posts = fs.readdirSync(contentDir).filter(name => name.endsWith('.json')).map(name => {
  const post = JSON.parse(fs.readFileSync(path.join(contentDir, name), 'utf8'));
  assert.match(post.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert.equal(name, post.slug + '.json');
  if (post.contributor !== undefined) {
    assert.ok(contributors.has(post.contributor), post.slug + ' has an unrecognised contributor');
  }
  const dates = post.updated === undefined ? [post.published] : [post.published, post.updated];
  for (const date of dates) {
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/, post.slug + ' needs dates in YYYY-MM-DD format');
    assert.equal(new Date(date).toISOString().slice(0, 10), date);
  }
  if (post.updated !== undefined) {
    assert.ok(post.updated >= post.published, post.slug + ' update predates publication');
    if (post.updated === post.published) delete post.updated;
  }
  if (post.updateNote !== undefined) {
    assert.ok(post.updated && typeof post.updateNote === 'string' && post.updateNote.trim(),
      post.slug + ' needs a later update date and a short description of the revision');
  }
  assert.ok(categories.some(([title]) => title === post.category), post.slug + ' category');
  for (const text of [post.title, post.description, post.audience, post.lead, post.visual.alt]) {
    assert.ok(typeof text === 'string' && text.trim(), post.slug + ' needs complete editorial metadata');
  }
  if (post.searchTitle !== undefined) assert.ok(typeof post.searchTitle === 'string' && post.searchTitle.trim(), post.slug + ' has an empty search title');
  assert.ok(post.sections.length >= 2 && post.sources.length, post.slug + ' needs sections and sources');
  return post;
}).sort((a, b) => b.published.localeCompare(a.published) || b.brief - a.brief);
assert.ok(posts.length, 'The blog needs at least one article.');

const catalog = JSON.parse(fs.readFileSync(path.join(root, 'content', 'guide-directory.json'), 'utf8'));
const tasks = new Map(catalog.tasks.map(task => [task.id, task]));
const audiences = new Map(catalog.audiences.map(audience => [audience.id, audience]));
assert.equal(tasks.size, catalog.tasks.length, 'Duplicate directory task IDs');
assert.equal(audiences.size, catalog.audiences.length, 'Duplicate directory audience IDs');
assert.deepEqual(Object.keys(catalog.articles).sort(), posts.map(post => post.slug).sort(), 'Directory must classify every article');
for (const value of [...tasks.values(), ...audiences.values()]) {
  assert.match(value.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert.ok(typeof value.title === 'string' && value.title.trim());
}
for (const [slug, entry] of Object.entries(catalog.articles)) {
  assert.ok(tasks.has(entry.task) && audiences.has(entry.audience), slug + ' has an unknown directory classification');
  assert.ok(typeof entry.keywords === 'string');
}
const directoryPath = '/guides/';
const taskFragment = id => '#task-' + id;

function breadcrumbs(crumbs) {
  return '<nav class="blog-breadcrumb" aria-label="Breadcrumb"><ol>' + crumbs.map(([href, label], i) =>
    '<li>' + (i === crumbs.length - 1 ? '<span aria-current="page">' + escape(label) + '</span>' : link(href, label)) + '</li>'
  ).join('') + '</ol></nav>';
}

function breadcrumbData(crumbs) {
  return {
    '@type': 'BreadcrumbList', itemListElement: crumbs.map(([href, name], index) => ({
      '@type': 'ListItem', position: index + 1, name, item: origin + href
    }))
  };
}

function layout({ title, description, href, image = '/assets/high-street.webp', imageAlt = 'Illustration of a British high street', crumbs, data, body, article = false }) {
  const canonical = origin + href;
  const directory = href === directoryPath;
  const schema = JSON.stringify({
    '@context': 'https://schema.org', '@graph': [data, breadcrumbData(crumbs)].filter(Boolean)
  }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en-GB">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escape(title)}${article ? '' : ' | ReviewResolve'}</title>
  <meta name="description" content="${escape(description)}">
  <meta name="robots" content="max-image-preview:large">
  <link rel="canonical" href="${canonical}">
  <meta property="og:type" content="${article ? 'article' : 'website'}">
  <meta property="og:locale" content="en_GB">
  <meta property="og:site_name" content="ReviewResolve">
  <meta property="og:title" content="${escape(title)}">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${origin + image}">
  <meta property="og:image:alt" content="${escape(imageAlt)}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="alternate" type="application/atom+xml" href="/blog/feed.xml" title="ReviewResolve blog">
  <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/styles.css">
  <link rel="stylesheet" href="/design.css">
  <link rel="stylesheet" href="/lower.css">
  <link rel="stylesheet" href="${directory ? '/guides/directory.css' : '/blog/blog.css'}">
  <script src="/app.js" defer></script>
  ${directory ? '<script src="/guides/find-guides.js" defer></script>' : ''}
  <script type="application/ld+json">${schema}</script>
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <div class="utility"><div class="container utility-inner">
    <span class="territory"><span class="uk-flag" aria-hidden="true"></span>United Kingdom</span>
    <div class="utility-links"><a href="/terms.html">Service terms</a><a href="/privacy.html">Privacy</a></div>
  </div></div>
  <header class="masthead"><div class="container navigation">
    <a class="rr-brand" href="/" aria-label="ReviewResolve home"><img src="/assets/favicon.svg" alt="" width="36" height="36"><span>Review<b>Resolve</b></span></a>
    <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="navigation">Menu <span class="menu-lines" aria-hidden="true"></span></button>
    <nav id="navigation" aria-label="Main navigation">
      <a href="/guides/"${directory ? ' aria-current="page"' : ''}>Review help directory</a><a href="/google-review-removal-cost/">Fees</a><a href="/blog/"${href === '/blog/' ? ' aria-current="page"' : ''}>Blog</a>
      <a class="button mast-cta" href="/#assessment">Free assessment</a>
    </nav>
  </div></header>
  <main id="main" class="${directory ? 'directory-page' : 'blog-page'}"${directory ? ' data-guide-directory' : ''}>
    ${directory ? '' : breadcrumbs(crumbs)}
${body}
  </main>
  <footer class="site-colophon"><div class="container footer-top">
    <a class="rr-brand" href="/" aria-label="ReviewResolve home"><img src="/assets/favicon.svg" alt="" width="36" height="36"><span>Review<b>Resolve</b></span></a>
    <p>Professional Google review removal.<br>Exclusively for UK businesses.</p>
    <div><a href="/guides/">Review help directory</a><a href="/blog/">Blog</a><a href="/#assessment">Free assessment</a></div>
  </div><div class="container footer-bottom"><span>© 2026 ReviewResolve</span><p>Independent of Google. Google decides individual reports and appeals.</p><div><a href="/privacy.html">Privacy</a><a href="/terms.html">Terms</a></div></div></footer>
  <a class="button floating-prices" href="/#pricing">Google Removal Prices <span aria-hidden="true">↗</span></a>
</body>
</html>`;
}

function table({ caption, headers, rows }) {
  const cells = (tag, values) => values.map(value => '<' + tag + (tag === 'th' ? ' scope="col"' : '') +
    '>' + escape(value) + '</' + tag + '>').join('');
  for (const row of rows) assert.equal(row.length, headers.length, caption + ' row width');
  return `<div class="blog-table" role="region" aria-label="${escape(caption)}" tabindex="0"><table>
    <caption>${escape(caption)}</caption><thead><tr>${cells('th', headers)}</tr></thead>
    <tbody>${rows.map(row => '<tr>' + cells('td', row) + '</tr>').join('')}</tbody></table></div>`;
}

function renderBlock(block) {
  switch (block.type) {
    case 'p': return p(block.text);
    case 'list': return '<ul>' + block.items.map(item => '<li>' + escape(item) + '</li>').join('') + '</ul>';
    case 'example': return '<aside class="blog-example"><h3>' + escape(block.title) + '</h3>' + p(block.text) + '</aside>';
    case 'table': return table(block);
    case 'link': return '<p>' + link(block.href, block.label) + '</p>';
    default: throw new Error('Unknown article block: ' + block.type);
  }
}

function renderStudy(post) {
  const { study } = post;
  if (!study) return '';
  assert.ok(study.series.length >= 2 && study.series.every(({ value }) => Number.isFinite(value) && value >= 0));
  const highest = Math.max(...study.series.map(({ value }) => value));
  const max = study.scaleMax ?? (highest || 1);
  assert.ok(Number.isFinite(max) && max > 0 && max >= highest, post.slug + ' has an invalid chart scale');
  const csvCell = value => '"' + String(value).replace(/"/g, '""') + '"';
  write(dataFor(post).slice(1), [study.headers, ...study.rows].map(row => row.map(csvCell).join(',')).join('\n'));
  return `<section id="study" class="blog-study">
    <h2>${escape(study.title)}</h2>
    ${p(study.method)}
    <figure class="blog-chart"><figcaption>${escape(study.unit)}</figcaption><ul>
    ${study.series.map(({ label, value }) => `<li><span>${escape(label)}</span><span class="blog-bar-track" aria-hidden="true"><span style="width:${(100 * value / max).toFixed(2)}%"></span></span><strong>${escape(value)}</strong></li>`).join('')}
    </ul></figure>
    ${table({ ...study, caption: study.tableCaption || 'Worked study data' })}
    <p><a href="${dataFor(post)}" download>Download the study data (CSV)</a></p>
  </section>`;
}

const blogCrumbs = [['/', 'Home'], ['/blog/', 'Blog']];
const byHref = new Map(posts.map(post => [urlFor(post), post]));
const poster = { '@id': origin + '/#organisation' };

for (const post of posts) {
  const author = articleAuthor(post);
  const href = urlFor(post);
  const task = tasks.get(catalog.articles[post.slug].task);
  const sections = post.sections.map((section, i) => ({
    ...section, id: 'section-' + (i + 1)
  }));
  const crumbs = [...blogCrumbs, [href, post.visual.title]];
  const related = [...new Set(post.related || ['/guides/'])].map(href => {
    const label = byHref.get(href)?.title || coreLinks[href];
    assert.ok(label, post.slug + ' has unknown related reading: ' + href);
    return '<li>' + link(href, label) + '</li>';
  }).join('');
  const body = `    <article>
      <header class="blog-article-head">
        <p class="blog-category">${link(directoryPath + taskFragment(task.id), task.title)} <span>·</span> ${escape(post.audience)}</p>
        <h1>${escape(post.title)}</h1>
        <p class="blog-deck">${escape(post.lead)}</p>
        <div class="blog-byline"><span>By ${link(author.path, author.name)}</span><span>Published ${time(post.published)}</span>${post.updated ? `<span>Last updated ${time(post.updated)}</span>` : ''}</div>${post.updateNote ? `
        <p class="blog-update-note"><strong>In this update</strong> ${escape(post.updateNote)}</p>` : ''}
      </header>
      <figure class="blog-lead-art"><img src="${imageFor(post)}" width="1200" height="630" alt="${escape(post.visual.alt)}" fetchpriority="high"></figure>
      <div class="blog-article-layout">
        <nav class="blog-contents" aria-label="On this page"><h2>On this page</h2><ul>
          ${sections.map(section => '<li>' + link('#' + section.id, section.title) + '</li>').join('')}
          ${post.study ? '<li>' + link('#study', post.study.title) + '</li>' : ''}<li><a href="#sources">Sources</a></li>
        </ul></nav>
        <div class="blog-prose">
          ${sections.map(section => `<section id="${section.id}"><h2>${escape(section.title)}</h2>\n${section.blocks.map(renderBlock).join('\n')}</section>`).join('\n')}
          ${renderStudy(post)}
          <section id="sources" class="blog-sources"><h2>Sources</h2><ul>
            ${post.sources.map(source => '<li>' + link(source.url, source.title) + (source.note ? p(source.note) : '') + '</li>').join('')}
          </ul></section>
          <aside class="blog-next"><h2>Get help with this review</h2>${p(post.next.text)}<a class="button" href="${escape(post.next.href)}">${escape(post.next.label)}</a></aside>
          <section class="blog-related"><h2>Related reading</h2><ul>${related}</ul></section>
        </div>
      </div>
    </article>`;
  write(href.slice(1) + 'index.html', layout({
    title: post.searchTitle ?? post.title, description: post.description, href, image: imageFor(post), imageAlt: post.visual.alt, crumbs, body, article: true,
    data: {
      '@type': 'BlogPosting', '@id': origin + href + '#article', headline: post.title,
      description: post.description, image: origin + imageFor(post), inLanguage: 'en-GB',
      datePublished: post.published, dateModified: post.updated,
      author: { '@type': author.type, name: author.name, url: origin + author.path },
      publisher: poster, mainEntityOfPage: origin + href
    }
  }));
}

const articleGroups = catalog.tasks.map(task => ({
  ...task,
  posts: posts.filter(post => catalog.articles[post.slug].task === task.id)
}));
const checkerGuide = {
  task: 'assess', title: 'Google Review Removal Checker', url: '/google-review-removal-checker/',
  description: 'Choose what happened to find out what evidence to save and which next step fits the case.',
  keywords: 'checker check eligibility policy evidence report appeal spam fake removal tool'
};
const coreGuides = [
  { task: 'assess', title: 'Check if a Google review can be challenged', url: '/guides/fake-google-reviews/', description: 'Compare suspected fake engagement, a wrong location and genuine criticism before choosing whether to report.', keywords: 'policy rules violation eligibility review spam fake bad delete' },
  { task: 'report', title: 'Report a review, check its status or appeal', url: '/guides/google-review-removal-appeal/', description: 'Find the next step for a pending, declined or escalated report. Includes a printable evidence worksheet.', keywords: 'status rejected check removal pending follow up worksheet appeal application flag' },
  { task: 'hire', title: 'Compare review removal fees', url: '/google-review-removal-cost/', description: 'See the upfront fee and what you pay when all, some or none of the reviews are removed.', keywords: 'fees prices quote compared pricing estimate budget cost service consultant specialist' }
];
const urgentArticle = posts.find(post => post.brief === 2);
assert.ok(urgentArticle, 'Missing the extortion evidence guide');
const googleTools = [
  { title: 'Reviews Management Tool', url: 'https://support.google.com/business/workflow/9945796?hl=en-GB', description: 'Report a review, check an existing report or submit an eligible appeal.' },
  { title: 'Google Maps review policy', url: 'https://support.google.com/contributionpolicy/answer/7400114?hl=en-GB', description: 'Check Google’s rules for review content and behaviour.' },
  { title: 'Report negative review extortion', url: 'https://support.google.com/business/answer/16404809?hl=en-GB', description: 'Use Google’s dedicated route for demands tied to removing reviews.' },
  { title: 'Resolve duplicate profiles or ownership', url: 'https://support.google.com/business/answer/12756178?hl=en-GB', description: 'Address merged listings, duplicate status or access to the correct profile.' },
  { title: 'Check reviews from another website', url: 'https://support.google.com/business/answer/10286840?hl=en-GB', description: 'Identify who published the review and which reporting route applies.' },
  { title: 'Reply to reviews as the business', url: 'https://support.google.com/business/answer/3474050?hl=en-GB', description: 'Find Google’s instructions for reading and replying on a verified profile.' },
  { title: 'Report a customer photo or video', url: 'https://support.google.com/business/answer/6130451?hl=en-GB', description: 'Use the route for a specific image or video on a Business Profile.' },
  { title: 'Check missing or delayed reviews', url: 'https://support.google.com/business/answer/10313341?hl=en-GB', description: 'Check why a review may be delayed or no longer appear.' }
];
const directoryGroups = articleGroups.map(task => ({
  ...task,
  guides: [
    ...[checkerGuide, ...coreGuides].filter(guide => guide.task === task.id).map(guide => ({ ...guide, audience: 'all-businesses' })),
    ...task.posts.map(post => ({
      ...catalog.articles[post.slug], title: post.title, url: urlFor(post), description: post.description
    }))
  ]
}));
const directoryGuides = directoryGroups.flatMap(group => group.guides);
const shortFilterLabels = {
  assess: 'Check eligibility',
  report: 'Report or appeal',
  respond: 'Reply to a review',
  safety: 'Privacy or threats',
  listing: 'Listing or access',
  hire: 'Compare paid help',
  'all-businesses': 'General guidance',
  clinics: 'Clinics and vets',
  'multi-site': 'Multiple locations',
  'professional-services': 'Professional services',
  'retail-services': 'Retail and services'
};
const option = value => `<option value="${value.id}">${escape(shortFilterLabels[value.id] || value.title)}</option>`;
const directoryGroupsHtml = directoryGroups.map(group => `<section id="task-${group.id}" class="directory-group" data-guide-group aria-labelledby="title-${group.id}">
  <header><h3 id="title-${group.id}">${escape(group.title)}</h3><p>${escape(group.description)}</p></header>
  <ul class="directory-results-list">${group.guides.map(guide => `<li data-guide-card data-task="${group.id}" data-audience="${guide.audience}" data-keywords="${escape(guide.keywords)}">
    <h4>${link(guide.url, guide.title)}</h4><p>${escape(guide.description)}</p>${guide.audience === 'all-businesses' ? '' : `\n    <p class="directory-audience">${escape(audiences.get(guide.audience).title)}</p>`}
  </li>`).join('')}</ul>
</section>`).join('\n');
const directoryCrumbs = [['/', 'Home'], [directoryPath, 'Review help directory']];
write('guides/index.html', layout({
  title: 'Google Review Removal Help Directory for UK Businesses', href: directoryPath, crumbs: directoryCrumbs,
  description: 'Find the right route for a disputed Google review on a UK business listing. Browse free removal tools, reporting and appeal guides, or compare professional fees.',
  data: {
    '@type': 'CollectionPage', '@id': origin + directoryPath + '#directory', url: origin + directoryPath,
    name: 'Google review help directory', inLanguage: 'en-GB', publisher: poster, isPartOf: { '@id': origin + '/#website' },
    mainEntity: { '@type': 'ItemList', name: 'ReviewResolve guides', itemListElement: directoryGuides.map((guide, i) => ({
      '@type': 'ListItem', position: i + 1, name: guide.title, url: origin + guide.url
    })) }
  },
  body: `    <header class="directory-heading" id="find-guides"><div class="container">
      ${breadcrumbs(directoryCrumbs)}
      <h1>Google review removal help directory</h1>
      <p>Find the next step for a Google review on your UK business listing. Browse ReviewResolve’s independent guides or go directly to <a href="#google-tools">Google’s official tools</a>.</p>
      <form class="directory-filter" id="directory-filter-form" data-guide-filter aria-label="Find guides" action="/guides/" hidden>
        <div class="directory-input directory-query"><label for="guide-query">What happened?</label><input type="search" id="guide-query" name="q" placeholder="Try “Google rejected my report”" maxlength="160" autocomplete="off"></div>
        <div class="directory-input"><label for="guide-task">I want to</label><select id="guide-task" name="task"><option value="">All tasks</option>${catalog.tasks.map(option).join('')}</select></div>
        <div class="directory-input"><label for="guide-audience">Business type</label><select id="guide-audience" name="audience"><option value="">All business types</option>${catalog.audiences.map(option).join('')}</select></div>
        <div class="directory-filter-actions"><button class="button" type="submit">Find guides</button><button class="directory-clear" type="reset">Clear filters</button></div>
        <div class="directory-search-choices" role="group" aria-label="Common searches">
          <button type="button" data-guide-query="pending report">Report still pending</button>
          <button type="button" data-guide-query="wrong branch">Wrong branch</button>
          <button type="button" data-guide-query="private phone number">Private phone number</button>
        </div>
      </form>
    </div></header>
    <div class="container">
      <div class="directory-pathways" data-guide-pathways>
        <section aria-labelledby="start-here">
          <h2 id="start-here">Start with your situation</h2>
          <ul class="directory-start-list">
            ${[checkerGuide, coreGuides[1]].map(guide => `<li><h3>${link(guide.url, guide.title)}</h3><p>${escape(guide.description)}</p></li>`).join('')}
            <li><h3>${link(urlFor(urgentArticle), 'Someone has demanded money to remove reviews')}</h3><p>Save the demand and the related reviews. Google has a separate route for merchant extortion reports.</p></li>
            <li><h3>${link(coreGuides[2].url, coreGuides[2].title)}</h3><p>${escape(coreGuides[2].description)}</p></li>
          </ul>
        </section>
        <aside class="directory-official" aria-labelledby="google-tools">
          <h2 id="google-tools">Official Google resources</h2>
          <dl>${googleTools.map(tool => `<div><dt>${link(tool.url, tool.title)}</dt><dd>${escape(tool.description)}</dd></div>`).join('')}</dl>
          <p class="directory-date">Links checked ${time('2026-11-29')}</p>
        </aside>
      </div>
      <section class="directory-library" data-guide-library aria-labelledby="directory-results">
        <header>
          <h2 id="directory-results" tabindex="-1" data-guide-results>Browse the directory</h2>
          <div class="directory-results-meta"><p data-guide-count role="status">${directoryGuides.length} resources</p><button class="directory-clear" type="button" data-guide-edit hidden>Edit search <span aria-hidden="true">↑</span></button></div>
        </header>
        <nav class="directory-jumps" data-guide-jumps aria-label="Directory tasks">${catalog.tasks.map(task => link(taskFragment(task.id), task.title)).join('')}</nav>
        <div class="directory-group" data-guide-ranked hidden>
          <h3>Best matches first</h3>
          <ul class="directory-results-list"></ul>
        </div>
        <div class="directory-empty" data-guide-empty hidden>
          <p>No guides match. Try one or two terms, such as “appeal” or “wrong branch”.</p>
          <div class="directory-empty-actions">
            <button class="directory-clear" type="reset" form="directory-filter-form">Clear filters</button>
            <a href="${checkerGuide.url}">Use the removal checker</a>
          </div>
        </div>
        ${directoryGroupsHtml}
      </section>
    </div>
    <section class="directory-assessment"><div class="container">
      <div><h2>Would a second opinion help?</h2><p>Share the UK listing and the review you are concerned about. The initial assessment is free.</p></div>
      <a class="button" href="/#assessment">Request a free assessment</a>
    </div></section>
    <div class="container directory-about"><a href="/blog/editorial/">How we write and verify guides</a><a href="/blog/#research">View studies and download data</a></div>`
}));

const taskNav = (label = 'Browse by task') => `<nav aria-label="${escape(label)}" class="blog-topics">${catalog.tasks.map(task => link(taskFragment(task.id), task.title)).join('')}</nav>`;
const archiveSections = articleGroups.map(task => `<section class="blog-category-section" id="task-${task.id}">
  <div class="blog-section-heading"><h2>${escape(task.title)}</h2><p>${escape(task.description)}</p></div>
  <ul class="blog-archive-grid">${task.posts.map(post => `<li class="blog-card">
    <div><p class="blog-card-meta">${escape(post.audience)}</p>
    <h3>${link(urlFor(post), post.title)}</h3><p>${escape(post.description)}</p></div>
  </li>`).join('')}</ul></section>`).join('\n');
const featured = posts.filter(post => post.study).slice(0, 3);
const research = featured.map(post => `<article class="blog-card">
    <a href="${urlFor(post)}#study" class="blog-card-image" tabindex="-1" aria-hidden="true"><img src="${imageFor(post)}" width="1200" height="630" loading="lazy" alt=""></a>
    <div><h3>${link(urlFor(post) + '#study', post.study.title)}</h3></div>
  </article>`).join('');

const reviewHistory = JSON.parse(fs.readFileSync(path.join(root, 'content', 'review-history.json'), 'utf8'))
  .sort((a, b) => a.date.localeCompare(b.date));
assert.ok(reviewHistory.length, 'The review policy timeline needs at least one milestone.');
const historyItems = reviewHistory.map(entry => {
  assert.match(entry.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(new Date(entry.date).toISOString().slice(0, 10), entry.date);
  assert.equal(new URL(entry.source).protocol, 'https:');
  return `<li>
        ${time(entry.date)}
        <div><h3>${escape(entry.title)}</h3>${p(entry.summary)}
          <div class="blog-history-links">${link(entry.source, entry.sourceLabel)}${link(entry.guide, entry.guideLabel)}</div>
        </div>
      </li>`;
}).join('\n      ');

const recentRevisions = posts.filter(post => post.updateNote)
  .sort((a, b) => b.updated.localeCompare(a.updated) || a.brief - b.brief)
  .slice(0, 5);
const recentSection = recentRevisions.length ? `
    <section class="blog-category-section" id="recently-updated" aria-labelledby="recent-updates-title">
      <div class="blog-section-heading"><h2 id="recent-updates-title">Recently updated</h2></div>
      <ul class="blog-history-list">
        ${recentRevisions.map(post => `<li>${time(post.updated)}<div><h3>${link(urlFor(post), post.title)}</h3>${p(post.updateNote)}</div></li>`).join('\n        ')}
      </ul>
    </section>` : '';
const postsByYear = new Map();
for (const post of posts) {
  const year = post.published.slice(0, 4);
  if (!postsByYear.has(year)) postsByYear.set(year, []);
  postsByYear.get(year).push(post);
}
const yearGroups = [...postsByYear].map(([year, articles]) => `<details class="blog-year">
        <summary>${year} <span>${articles.length} ${articles.length === 1 ? 'article' : 'articles'}</span></summary>
        <ul>${articles.map(post => `<li>${link(urlFor(post), post.title)}${time(post.published)}</li>`).join('')}</ul>
      </details>`).join('\n      ');

write('blog/index.html', layout({
  title: 'Google Review Disputes and Removal Cases for UK Businesses', href: '/blog/', crumbs: blogCrumbs,
  description: 'Explore UK business examples of disputed Google reviews, from a patient named in a dental review to a one-star rating with no text. See what evidence helps in each case.',
  data: { '@type': 'Blog', name: 'ReviewResolve blog', url: origin + '/blog/', inLanguage: 'en-GB', isPartOf: { '@id': origin + '/#website' }, publisher: poster, blogPost: posts.map(post => ({ '@id': origin + urlFor(post) + '#article' })) },
  body: `    <div class="blog-index-head"><h1>Google review disputes and removal cases</h1>
      <p>Explore ${posts.length} articles for UK businesses, with worked examples and sources for each case. Use the help directory to search by issue or business type.</p>
      <div class="blog-index-actions">
        <a class="button" href="/guides/#find-guides">Search the help directory</a>
        <a class="blog-history-jump" href="#article-archive">Browse by year <span aria-hidden="true">↓</span></a>
        <a class="blog-history-jump" href="#review-history">Review policy timeline <span aria-hidden="true">↓</span></a>
      </div>
      ${taskNav('Browse articles by task')}
    </div>
    <section class="blog-category-section" id="latest-articles" aria-labelledby="latest-articles-title">
      <div class="blog-section-heading"><h2 id="latest-articles-title">Latest articles</h2></div>
      <ul class="blog-archive-grid">
        ${posts.slice(0, 5).map(post => `<li class="blog-card"><div>
          <p class="blog-card-meta">${time(post.published)}</p>
          <h3>${link(urlFor(post), post.searchTitle ?? post.title)}</h3><p>${escape(post.description)}</p>
        </div></li>`).join('\n        ')}
      </ul>
    </section>${recentSection}
    <section class="blog-category-section blog-research" aria-labelledby="research">
      <div class="blog-section-heading"><h2 id="research">Studies and downloadable data</h2><p>Each model explains its assumptions and provides the data behind the chart.</p></div>
      <div class="blog-grid">${research}</div>
      <details class="blog-study-list"><summary>Browse all ${posts.filter(post => post.study).length} studies</summary><ul>
        ${posts.filter(post => post.study).map(post => '<li>' + link(urlFor(post) + '#study', post.study.title) + '</li>').join('')}
      </ul></details>
    </section>
    <section class="blog-category-section" id="review-history" aria-labelledby="review-history-title">
      <div class="blog-section-heading"><h2 id="review-history-title">Google review policy timeline</h2><p>Follow Google Maps changes and UK consumer review rules from ${reviewHistory[0].date.slice(0, 4)} onward. Each milestone links to the original source and a guide you can use today.</p></div>
      <ol class="blog-history-list">
      ${historyItems}
      </ol>
    </section>
    <section class="blog-category-section blog-audiences" aria-labelledby="practical-guides"><h2 id="practical-guides">Find a guide for your situation</h2><ul>
      <li id="clinics"><a href="/guides/?audience=clinics#find-guides">Clinics and practices</a></li>
      <li id="sectors"><a href="/guides/#find-guides">Browse by business type</a></li>
      <li id="evidence"><a href="/guides/#task-evidence">Evidence and reporting</a></li>
      <li id="hiring"><a href="/guides/#task-hire">Hiring and pricing</a></li>
    </ul></section>
    ${archiveSections}
    <section class="blog-category-section" id="article-archive" aria-labelledby="article-archive-title">
      <div class="blog-section-heading"><h2 id="article-archive-title">Browse articles by year</h2></div>
      ${yearGroups}
    </section>
    <p class="blog-index-foot"><a href="/blog/editorial/">About our editorial team</a> <a href="/blog/feed.xml">Subscribe to the Atom feed</a></p>`
}));

const contributorArticles = new Map();
for (const post of posts) {
  if (!post.contributor) continue;
  if (!contributorArticles.has(post.contributor)) contributorArticles.set(post.contributor, []);
  contributorArticles.get(post.contributor).push(post);
}
const contributorSection = contributorArticles.size ? `
      <section><h2>Contributors</h2>
        ${[...contributorArticles].map(([id, articles]) => `<div id="contributor-${id}">
          <h3>${escape(contributors.get(id))}</h3>
          <ul>${articles.map(post => '<li>' + link(urlFor(post), post.title) + '</li>').join('')}</ul>
        </div>`).join('')}
      </section>` : '';
write('blog/editorial/index.html', layout({
  title: 'About Our Editorial Team', href: editorial,
  description: 'Who writes the ReviewResolve blog and how we verify sources, date updates and label our worked studies.',
  crumbs: [...blogCrumbs, [editorial, 'Editorial standards']],
  data: { '@type': 'AboutPage', url: origin + editorial, name: 'ReviewResolve editorial standards', publisher: poster },
  body: `    <div class="blog-index-head"><h1>About our editorial team</h1><p>${contributorSection ? 'ReviewResolve publishes and maintains these guides for UK businesses dealing with disputed Google reviews.' : 'The ReviewResolve editorial team writes and maintains these guides for UK businesses dealing with disputed Google reviews.'}</p></div>
    <div class="blog-prose blog-standards">
      <section><h2>Sources and examples</h2><p>We use Google’s published rules and reporting instructions for platform decisions. Where specialist guidance applies, we link to the relevant body and explain whom it covers. Worked scenarios use fictional businesses and anonymised details. Each model identifies its inputs and assumptions so readers can reproduce the calculation.</p></section>
      <section><h2>Dates and corrections</h2><p>The original collection follows an assigned editorial chronology beginning in October 2022. We record later updates when we make a substantive correction, change a recommended route or revise a study. Each guide links to its sources so readers can check the instructions at the point of use.</p></section>
      <section><h2>Service relationship</h2><p>ReviewResolve sells review assessment support, report preparation and agreed follow-up. Google operates the reporting tools and makes removal decisions. We identify the free Google route alongside paid options.</p><p><a href="/blog/">Browse the blog</a> or <a href="/guides/">find Google’s reporting tools</a>.</p></section>${contributorSection}
    </div>`
}));

const lastChanged = post => post.updated ?? post.published;
const feedDate = posts.map(lastChanged).sort().at(-1);
write('blog/feed.xml', `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en-GB">
  <title>ReviewResolve blog</title><id>${origin}/blog/</id><updated>${feedDate}T12:00:00Z</updated>
  <link href="${origin}/blog/feed.xml" rel="self"/><link href="${origin}/blog/"/>
  <author><name>${editorialAuthor.name}</name><uri>${origin + editorial}</uri></author>
  ${posts.map(post => {
    const author = articleAuthor(post);
    const entryAuthor = post.contributor ? `<author><name>${escape(author.name)}</name><uri>${origin + author.path}</uri></author>\n  ` : '';
    return `<entry><id>${origin + urlFor(post)}</id><title>${escape(post.title)}</title>
  <link href="${origin + urlFor(post)}"/><published>${post.published}T12:00:00Z</published>
  ${entryAuthor}<updated>${lastChanged(post)}T12:00:00Z</updated><summary>${escape(post.description)}</summary></entry>`;
  }).join('\n')}
</feed>`);

const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
const existing = [...sitemap.matchAll(/<url>[\s\S]*?<\/url>/g)].map(match => match[0]);
const otherEntries = existing.filter(entry => !entry.includes('<loc>' + origin + '/blog/'));
const pageDates = new Map(existing.map(entry => [
  entry.match(/<loc>([^<]+)<\/loc>/)?.[1],
  entry.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1]
]));
const articleDates = new Map(posts.map(post => [origin + urlFor(post), lastChanged(post)]));
const blogEntries = [...outputs.keys()].filter(file => file.startsWith('blog/') && file.endsWith('/index.html')).map(file => {
  const url = origin + '/' + file.replace(/index\.html$/, '');
  const date = articleDates.get(url) ?? pageDates.get(url);
  return '<url><loc>' + url + '</loc>' + (date ? '<lastmod>' + date + '</lastmod>' : '') + '</url>';
});
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  ${[...otherEntries, ...blogEntries].join('\n  ')}
</urlset>`);

function withoutBlankLineIndentation(value) {
  return value.replace(/\r\n/g, '\n').replace(/^[ \t]+$/gm, '');
}

for (const [file, value] of outputs) {
  const target = path.join(root, file);
  const rendered = withoutBlankLineIndentation(value);
  const existing = fs.existsSync(target) ? withoutBlankLineIndentation(fs.readFileSync(target, 'utf8')) : null;
  if (check) {
    assert.ok(existing !== null, file + ' missing. Run npm run blog.');
    assert.ok(existing === rendered, file + ' is stale. Run npm run blog.');
  } else if (existing !== rendered) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, rendered);
  }
}
for (const post of posts) assert.ok(fs.existsSync(path.join(root, imageFor(post))), post.slug + ' is missing its lead illustration');
console.log((check ? 'Verified' : 'Generated') + ' directory, blog, ' + posts.length + ' articles, feed and sitemap.');
