const fs = require('node:fs');
const path = require('node:path');
const output = path.join(__dirname, 'dist');
fs.mkdirSync(path.join(output, 'assets'), { recursive: true });
for (const name of ['index.html', 'privacy.html', 'terms.html', '404.html', 'styles.css', 'design.css', 'lower.css', 'app.js', 'config.js', 'robots.txt', 'sitemap.xml', 'assets/favicon.svg', 'assets/luke-hapher.webp', 'assets/high-street.webp', 'assets/dm-sans-latin.woff2', 'assets/lora-italic-latin.woff2', 'assets/DM-Sans-OFL.txt', 'assets/Lora-OFL.txt']) {
  fs.copyFileSync(path.join(__dirname, name), path.join(output, name));
}
console.log('Static website built in dist/.');
