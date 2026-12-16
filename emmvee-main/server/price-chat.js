// Rider price chat. Three kinds of question, asked one at a time:
//   1. Price checks: a delivery waiting for its price. "yes" accepts our list price, or the rider types his price.
//   2. Q&A: the questions in pricing-qa.json; the rider's answers are saved.
//   3. Price questions the rider types ("How much from Molyko to Bonduma?") are answered from prices.json.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rules, quote, findPlaces } from './pricing.js';

const QA = JSON.parse(readFileSync(fileURLToPath(new URL('./pricing-qa.json', import.meta.url)), 'utf8'));
const fcfa = n => `${Number(n).toLocaleString('en-US').replace(/,/g, ' ')} FCFA`;

const rowsFor = (db, riderId, since = 0) =>
  db.prepare('SELECT id, sender, qid, text, created_at AS at FROM price_chat WHERE rider_id = ? AND id > ? ORDER BY id LIMIT 300').all(riderId, since);
const add = (db, riderId, sender, text, qid = null) => db.prepare('INSERT INTO price_chat (rider_id, sender, qid, text, created_at) VALUES (?, ?, ?, ?, ?)').run(riderId, sender, qid, text, Date.now());
const answeredIds = rows => new Set(rows.filter(r => r.sender === 'rider' && r.qid).map(r => r.qid));
const askLine = q => `Question ${QA.indexOf(q) + 1} of ${QA.length}: ${q.text}`;

const pendingJobs = db => db.prepare("SELECT * FROM jobs WHERE status = 'unpaid' AND price_review = 1 ORDER BY created_at").all();
const jobInput = j => ({
  pickupZone: j.pickup_zone,
  pickupAddress: j.pickup_address,
  dropoffZone: j.dropoff_zone,
  dropoffAddress: j.dropoff_address,
  urgency: j.urgency || 'normal',
  fragile: Boolean(j.fragile),
  bulky: Boolean(j.bulky)
});

function jobQuestion(P, j) {
  const q = quote(P, jobInput(j));
  const flags = [j.urgency === 'express' && 'express', j.fragile && 'fragile', j.bulky && 'bulky or heavy'].filter(Boolean);
  const route = q.covered ? `${q.pickup.zoneName}, ${j.pickup_address} → ${q.dropoff.zoneName}, ${j.dropoff_address}` : `${j.pickup_address} → ${j.dropoff_address}`;
  const head = `Price check ${j.id}: "${j.item}". ${route}.${flags.length ? ` Parcel: ${flags.join(', ')}.` : ''}`;
  if (q.total === null) return `${head} Our list has no price for this route yet. Type the price you would charge in FCFA.`;
  const extras = q.reasons.length ? ' Extras not on the list yet are left out of this price.' : '';
  return `${head} Our list price: ${fcfa(q.total)}.${extras} Reply yes to accept it, or type the price you would charge.`;
}

// The next question to ask: the first unanswered price check, then the next Q&A question.
function nextAsk(db, rows, P) {
  const asked = new Set(rows.filter(r => r.sender === 'bot' && r.qid?.startsWith('job:')).map(r => r.qid));
  const job = pendingJobs(db).find(j => !asked.has(`job:${j.id}`));
  if (job) return { qid: `job:${job.id}`, text: jobQuestion(P, job) };
  const done = answeredIds(rows);
  const q = QA.find(x => !done.has(x.id));
  return q ? { qid: q.id, text: askLine(q) } : null;
}

// The question still waiting for an answer, if any.
function openQuestion(rows) {
  const last = [...rows].reverse().find(r => r.sender === 'bot' && r.qid);
  return last && !answeredIds(rows).has(last.qid) ? last : null;
}

const postNext = (db, riderId, P) => {
  const rows = rowsFor(db, riderId);
  if (openQuestion(rows)) return;
  const nx = nextAsk(db, rows, P);
  if (nx) add(db, riderId, 'bot', nx.text, nx.qid);
};

/** Opens the thread: the first time, the assistant introduces itself. Then it asks whatever is open. */
export function openThread(db, riderId) {
  const P = rules();
  if (rowsFor(db, riderId).length === 0)
    add(db, riderId, 'bot', 'Hi, I am the Falcon Deliveries price assistant. I will ask about deliveries waiting for a price, then a few questions about our prices. Reply "skip" to pass a Q&A question.');
  postNext(db, riderId, P);
  return rowsFor(db, riderId);
}

const money = (place, P) => {
  const zone = P.zones.find(z => z.id === place.zone);
  if (place.price === 'check') return 'to be confirmed';
  return fcfa(place.price === 'zone' ? zone.price : place.price);
};

function answerPrice(input, P) {
  const lower = input.toLowerCase();
  const found = findPlaces(P, input);
  if (found.length === 0)
    return "I don't know that place yet. Tell me its zone and price in the questions, or ask about a price like \"How much from Molyko to Bonduma with express?\"";
  if (found.length === 1) {
    const { place } = found[0];
    const zone = P.zones.find(z => z.id === place.zone);
    return `${place.name} is in ${zone.name}: ${money(place, P)}.${place.why ? ` (${place.why})` : ''}`;
  }
  const [a, b] = found;
  const q = quote(P, {
    pickupZone: a.place.zone,
    pickupAddress: a.phrase,
    dropoffZone: b.place.zone,
    dropoffAddress: b.phrase,
    urgency: /express|urgent|right now|now\b/.test(lower) ? 'express' : 'normal',
    fragile: /fragile|glass|breakable/.test(lower),
    bulky: /bulky|bale|heavy|big parcel|large/.test(lower)
  });
  const lines = [`From ${a.place.name} to ${b.place.name}:`];
  for (const l of q.lines) lines.push(`${l.label}: ${fcfa(l.amount)}`);
  if (q.total !== null && !q.review) lines.push(`Total: ${fcfa(q.total)}`);
  for (const r of q.reasons) lines.push(r);
  if (q.total === null) lines.push('This route needs a price check.');
  return lines.join('\n');
}

// A rider's reply to a price check. Returns { resolved, reply, amount }.
function answerJob(j, input, P) {
  const t = input.trim().toLowerCase();
  const q = quote(P, jobInput(j));
  const money = s => {
    const n = Number(s.replace(/\D/g, ''));
    return n >= 100 && n <= 1_000_000 ? n : null;
  };
  if (/^(yes|y|ok|okay|agree|accept)\b/.test(t)) {
    if (q.total === null) return { resolved: false, reply: 'Our list has no price for this route yet. Type the price you would charge in FCFA.' };
    return { resolved: true, amount: q.total, label: 'Accepted from our price list' };
  }
  const rest = t.replace(/^no\b[,.\s]*/, '');
  if (/^[\d\s.,]+$/.test(rest) && rest.replace(/\D/g, '')) {
    const n = money(rest);
    if (!n) return { resolved: false, reply: 'Type a price between 100 and 1 000 000 FCFA.' };
    return { resolved: true, amount: n, label: 'Price set by the rider' };
  }
  if (/^no\b/.test(t)) return { resolved: false, reply: 'What price would you charge? Type the amount in FCFA.' };
  return { resolved: false, reply: 'Reply yes to accept our price, or type the amount in FCFA.' };
}

function confirmJob(db, riderId, j, amount, label) {
  const lines = [{ kind: 'confirmed', label, amount }];
  db.prepare('UPDATE jobs SET price = ?, price_review = 0, price_lines = ?, price_by = ? WHERE id = ?').run(amount, JSON.stringify(lines), riderId, j.id);
  db.prepare("INSERT INTO messages (job_id, sender, text, created_at) VALUES (?, 'system', ?, ?)").run(j.id, `Price confirmed: ${fcfa(amount)}. Pay to send it to a rider.`, Date.now());
}

/** One rider message. Returns the thread. */
export function turn(db, riderId, input) {
  const P = rules();
  const rows = rowsFor(db, riderId);
  const open = openQuestion(rows);

  // A price question typed in the middle of a question is answered, then the open question is asked again.
  const isQuestion = /\?\s*$|^(how much|what|price|how|cost)\b/i.test(input.trim());
  if (open && isQuestion) {
    add(db, riderId, 'rider', input);
    add(db, riderId, 'bot', answerPrice(input, P));
    const job = open.qid.startsWith('job:') ? pendingJobs(db).find(j => `job:${j.id}` === open.qid) : null;
    if (job) add(db, riderId, 'bot', jobQuestion(P, job), open.qid);
    else {
      const qa = QA.find(x => x.id === open.qid);
      if (qa) add(db, riderId, 'bot', `Back to the question: ${askLine(qa)}`, qa.id);
    }
    return rowsFor(db, riderId);
  }

  if (open?.qid.startsWith('job:')) {
    const j = db.prepare('SELECT * FROM jobs WHERE id = ?').get(open.qid.slice(4));
    if (!j || j.status !== 'unpaid' || !j.price_review) {
      postNext(db, riderId, P);
      return rowsFor(db, riderId);
    }
    const r = answerJob(j, input, P);
    if (!r.resolved) {
      add(db, riderId, 'rider', input);
      add(db, riderId, 'bot', r.reply, open.qid);
      return rowsFor(db, riderId);
    }
    add(db, riderId, 'rider', input, open.qid);
    confirmJob(db, riderId, j, r.amount, r.label);
    add(db, riderId, 'bot', `Saved: ${j.id} at ${fcfa(r.amount)}.`);
    postNext(db, riderId, P);
    return rowsFor(db, riderId);
  }

  if (open) {
    const skipped = /^skip\.?$/i.test(input.trim());
    add(db, riderId, 'rider', skipped ? '(skipped)' : input, open.qid);
    postNext(db, riderId, P);
    return rowsFor(db, riderId);
  }

  add(db, riderId, 'rider', input);
  add(db, riderId, 'bot', answerPrice(input, P));
  postNext(db, riderId, P);
  return rowsFor(db, riderId);
}

/** Answers for the admin, one block per question, plus the price checks. */
export function answersReport(db) {
  const out = [];
  for (const q of QA) {
    const rows = db.prepare("SELECT r.name AS rider, c.text, c.created_at AS at FROM price_chat c JOIN riders r ON r.id = c.rider_id WHERE c.sender = 'rider' AND c.qid = ? ORDER BY c.id").all(q.id);
    out.push({ id: q.id, question: q.text, answers: rows });
  }
  // Price checks answered in the chat or in the Prices tab: both set jobs.price_by.
  const checks = db.prepare('SELECT r.name AS rider, j.id, j.price, j.price_lines, j.pickup_address, j.dropoff_address FROM jobs j JOIN riders r ON r.id = j.price_by ORDER BY j.created_at').all();
  const label = c => {
    try {
      return JSON.parse(c.price_lines)?.[0]?.label || '';
    } catch {
      return '';
    }
  };
  out.push({
    id: 'price checks',
    question: 'Prices confirmed by riders',
    answers: checks.map(c => ({ rider: c.rider, text: `${c.id}: ${fcfa(c.price)} (${c.pickup_address} -> ${c.dropoff_address})${label(c) ? ` · ${label(c)}` : ''}` }))
  });
  return out;
}
