const fs = require('node:fs');
const path = require('node:path');
const { files } = require('./public-files.cjs');

const root = fs.realpathSync(__dirname);
const output = path.join(root, 'dist');
if (fs.existsSync(output) && (fs.lstatSync(output).isSymbolicLink() || fs.realpathSync(output) !== output)) {
  throw new Error('dist must be a local build directory.');
}
const staging = fs.mkdtempSync(path.join(root, '.release-'));
const next = path.join(staging, 'next');
const previous = path.join(staging, 'previous');
let keepBackup = false;

try {
  for (const file of files) {
    const source = path.join(root, file);
    if (!fs.lstatSync(source).isFile() || fs.realpathSync(source) !== source) {
      throw new Error('Expected a regular public file: ' + file);
    }
    const target = path.join(next, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(source, target);
  }
  if (fs.existsSync(output)) fs.renameSync(output, previous);
  try {
    fs.renameSync(next, output);
  } catch (error) {
    if (fs.existsSync(previous)) {
      try {
        if (fs.existsSync(output)) throw new Error('Another build created dist during recovery.');
        fs.renameSync(previous, output);
      } catch (restoreError) {
        keepBackup = true;
        throw new AggregateError([error, restoreError], 'The previous release can be recovered from ' + previous);
      }
    }
    throw error;
  }
} finally {
  // Both the retired artifact and the staging files are inside this build's own directory.
  if (path.dirname(fs.realpathSync(staging)) !== root) throw new Error('Unexpected build staging path.');
  if (!keepBackup) fs.rmSync(staging, { recursive: true, force: true });
}
console.log('Built ' + files.size + ' public files in dist/.');
