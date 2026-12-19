// Manage riders. Riders sign in at SITE/rider with a 6-digit code emailed to the business inbox
// (see the rider sign-in routes in index.js): sign-in works while exactly one rider is active.
//   npm run rider -- add "Paul" 678000000   create a rider
//   npm run rider -- list                   show riders
//   npm run rider -- signout 3              sign rider 3 out on every phone (they sign in again with a code)
//   npm run rider -- off 3 | on 3           pause or resume a rider
//   npm run rider -- remove 3                delete a rider (not while they have a delivery in progress)
//   npm run rider -- answers                 riders' answers to the pricing questions
import { createHash, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { answersReport } from './price-chat.js';

const db = openDb(process.env.DB_PATH || fileURLToPath(new URL('./data/emmvee.db', import.meta.url)));
const SITE = (process.env.SITE_URL || 'http://localhost:5173').replace(/\/$/, '');
const sha = s => createHash('sha256').update(s).digest('hex');
// A fresh random key that nobody holds: the rider is signed out until they sign in with a code.
const link = () => ({ hash: sha(randomBytes(24).toString('base64url')) });
const [cmd, a, b] = process.argv.slice(2);

if (cmd === 'add' && a) {
  const l = link();
  const r = db.prepare('INSERT INTO riders (name, phone, key_hash, created_at) VALUES (?, ?, ?, ?)').run(a, (b || '').replace(/\D/g, ''), l.hash, Date.now());
  console.log(`Rider #${r.lastInsertRowid} ${a}. They sign in at ${SITE}/rider with a code sent to the business inbox.`);
} else if (cmd === 'list') {
  for (const r of db.prepare('SELECT id, name, phone, active, push IS NOT NULL AS alerts FROM riders ORDER BY id').all()) {
    console.log(`#${r.id}  ${r.name}  ${r.phone || '-'}  ${r.active ? 'active' : 'paused'}  alerts:${r.alerts ? 'on' : 'off'}`);
  }
} else if ((cmd === 'signout' || cmd === 'relink') && a) {
  const r = db.prepare('UPDATE riders SET key_hash = ?, push = NULL WHERE id = ?').run(link().hash, Number(a));
  console.log(r.changes ? `Rider #${a} signed out on every phone. They sign in again at ${SITE}/rider with a code.` : `No rider #${a}`);
} else if ((cmd === 'off' || cmd === 'on') && a) {
  const r = db.prepare('UPDATE riders SET active = ? WHERE id = ?').run(cmd === 'on' ? 1 : 0, Number(a));
  console.log(r.changes ? `Rider #${a} ${cmd === 'on' ? 'active' : 'paused'}` : `No rider #${a}`);
} else if (cmd === 'remove' && a) {
  const id = Number(a);
  const busy = db.prepare("SELECT COUNT(*) AS n FROM jobs WHERE rider_id = ? AND status = 'pending'").get(id).n;
  if (busy) {
    console.log(`Rider #${id} has ${busy} delivery in progress. Finish it first, or pause them with: off ${id}`);
  } else {
    db.exec('BEGIN');
    db.prepare('UPDATE jobs SET rider_id = NULL WHERE rider_id = ?').run(id);
    db.prepare('UPDATE jobs SET price_by = NULL WHERE price_by = ?').run(id);
    db.prepare('DELETE FROM price_chat WHERE rider_id = ?').run(id);
    const r = db.prepare('DELETE FROM riders WHERE id = ?').run(id);
    db.exec('COMMIT');
    console.log(r.changes ? `Rider #${id} removed` : `No rider #${id}`);
  }
} else if (cmd === 'answers') {
  for (const block of answersReport(db)) {
    console.log(`\n${block.id}: ${block.question}`);
    if (block.answers.length === 0) console.log('  (no answer yet)');
    for (const a of block.answers) console.log(`  - ${a.rider}: ${a.text}`);
  }
} else {
  console.log('Usage: npm run rider -- add "Name" [phone] | list | signout <id> | off <id> | on <id> | remove <id> | answers');
}
