'use strict';
/* 从 base64 还原应用图标，避免在仓库里塞二进制 */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'icons.b64.json'), 'utf8'));
for (const [name, b64] of Object.entries(data)) {
  fs.writeFileSync(path.join(ROOT, name), Buffer.from(b64, 'base64'));
  console.log(name + ' ' + fs.statSync(path.join(ROOT, name)).size + 'B');
}
