// Updates KEY=VALUE lines in an .env file from "KEY<TAB>VALUE" lines on stdin. Used by set-payment-keys.sh,
// on the server. Keeps a private backup first and never prints the values.
//   node env-set.cjs /var/www/emmvee-api/.env < lines
const fs = require('node:fs');
const file = process.argv[2];
const pairs = fs
  .readFileSync(0, 'utf8')
  .split('\n')
  .filter(Boolean)
  .map(l => [l.slice(0, l.indexOf('\t')), l.slice(l.indexOf('\t') + 1)]);
if (!pairs.length || pairs.some(([k, v]) => !/^[A-Z][A-Z0-9_]*$/.test(k) || /[\r\n]/.test(v))) {
  console.error('Nothing changed: unexpected input.');
  process.exit(1);
}
let text = fs.readFileSync(file, 'utf8');
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
fs.writeFileSync(`${file}.bak-${stamp}`, text, { mode: 0o600 });
for (const [k, v] of pairs) {
  const line = `${k}=${v}`;
  const re = new RegExp(`^${k}=.*$`, 'm');
  text = re.test(text) ? text.replace(re, () => line) : `${text.replace(/\n*$/, '\n')}${line}\n`;
}
fs.writeFileSync(file, text, { mode: 0o600 });
console.log(`Saved: ${pairs.map(([k]) => k).join(', ')} (backup: ${file}.bak-${stamp})`);
