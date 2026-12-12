const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const assets = [...html.matchAll(/(?:src|href)=["']([^"']+)["']/g)]
  .map(match => match[1])
  .filter(url => !/^(?:[a-z]+:|\/\/|#)/i.test(url));
let failed = false;
for (const asset of new Set(assets)) {
  const filename = path.join(root, asset.split(/[?#]/)[0]);
  try {
    if (!fs.statSync(filename).isFile()) throw new Error('not a file');
    if (filename.endsWith('.js')) {
      new vm.Script(fs.readFileSync(filename, 'utf8'), { filename: asset });
    }
  } catch (error) {
    console.error(`Invalid app asset ${asset}: ${error.message}`);
    failed = true;
  }
}
if (failed) process.exit(1);
console.log('App assets exist and JavaScript syntax is valid.');
