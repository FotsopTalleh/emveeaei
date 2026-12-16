import { useCallback, useEffect, useRef, useState } from 'react';
import { canPush, clock, fcfa, prettyPhone, riderApi, subscribePush, timeAgo } from '../deliveries/api';
import { installPlatform, isStandalone, useInstallPrompt } from '../pwa';

const KEY = 'emmvee-rider-key';

// The private link looks like /rider#k=SECRET. Keep the key on this phone and take it out of the address bar.
function readKey() {
  const hash = new URLSearchParams(window.location.hash.slice(1));
  const fromLink = hash.get('k');
  if (fromLink) {
    try {
      window.localStorage.setItem(KEY, fromLink);
    } catch {
      /* private mode: works for this visit only */
    }
    hash.delete('k');
    const rest = hash.toString();
    window.history.replaceState(null, '', `/rider${rest ? `#${rest}` : ''}`);
    return fromLink;
  }
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
const jobFromHash = () => new URLSearchParams(window.location.hash.slice(1)).get('job');

const Mark = () => (
  <span className="rd-mark" aria-hidden="true">
    <img src="/brand/falcon-mark.png" alt="" />
  </span>
);

const mapLink = (address, town) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${address}, ${town}, Cameroon`)}`;

function Person({ label, who }) {
  return (
    <div className="rd-row">
      <dt>{label}</dt>
      <dd>
        <span className="rd-name">{who.name}</span>
        {who.phone ? (
          <a className="rd-call" href={`tel:+${who.phone}`}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6.6 3.5h2.6l1.4 4-2 1.3a11 11 0 0 0 6.6 6.6l1.3-2 4 1.4v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z" />
            </svg>
            Call {prettyPhone(who.phone)}
          </a>
        ) : (
          <small>Number shows once you take the job</small>
        )}
      </dd>
    </div>
  );
}

function JobView({ riderKey, id, onBack }) {
  const [job, setJob] = useState(null);
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState('');
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const last = useRef(0);
  const pull = useRef(() => {});
  const body = useRef(null);

  useEffect(() => {
    let stop = false;
    let timer;
    const tick = async () => {
      window.clearTimeout(timer);
      try {
        const r = await riderApi.job(riderKey, id, last.current);
        if (stop) return;
        setJob(r.job);
        if (r.messages.length) {
          last.current = r.messages[r.messages.length - 1].id;
          setMessages(m => [...m, ...r.messages]);
        }
      } catch (e) {
        if (!stop) setError(e.message);
      }
      if (!stop) timer = window.setTimeout(tick, document.hidden ? 15000 : 3000);
    };
    pull.current = tick;
    tick();
    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [riderKey, id]);

  useEffect(() => {
    body.current?.scrollTo({ top: body.current.scrollHeight, behavior: 'smooth' });
  }, [messages.length, job?.status]);

  const say = async text => {
    const t = text.trim();
    if (!t) return;
    setBusy(true);
    setError('');
    try {
      const r = await riderApi.say(riderKey, id, t);
      setJob(r.job);
      setValue('');
      await pull.current();
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  };

  const open = job && job.status === 'paid' && !job.mine;
  const mine = job && job.mine && job.status === 'pending';

  return (
    <div className="rd-job">
      <header className="rd-bar">
        <button className="rd-back" onClick={onBack} aria-label="Back to jobs">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <div>
          <h1>{job ? `${job.pickup.town} → ${job.dropoff.town}` : id}</h1>
          <p>{job ? `${id} · ${open ? 'New: reply OK to take it' : job.status === 'pending' ? 'Pending: you are on it' : job.status === 'done' ? 'Done' : job.status}` : 'Loading…'}</p>
        </div>
        {job && <strong className="rd-price">{fcfa(job.price)}</strong>}
      </header>

      <div className="rd-body" ref={body}>
        {job && (
          <dl className="rd-card">
            <div className="rd-row">
              <dt>What</dt>
              <dd>{job.item}</dd>
            </div>
            <div className="rd-row">
              <dt>Pickup</dt>
              <dd>
                {job.pickup.address}, {job.pickup.town}
                <a href={mapLink(job.pickup.address, job.pickup.town)} target="_blank" rel="noreferrer">
                  Open in Maps
                </a>
              </dd>
            </div>
            <div className="rd-row">
              <dt>Drop-off</dt>
              <dd>
                {job.dropoff.address}, {job.dropoff.town}
                <a href={mapLink(job.dropoff.address, job.dropoff.town)} target="_blank" rel="noreferrer">
                  Open in Maps
                </a>
              </dd>
            </div>
            <Person label="Sender" who={job.sender} />
            <Person label="Receiver" who={job.recipient} />
            {job.notes && (
              <div className="rd-row">
                <dt>Notes</dt>
                <dd>{job.notes}</dd>
              </div>
            )}
          </dl>
        )}
        {messages.map(m =>
          m.sender === 'system' ? (
            <div key={m.id} className="dc-sys">
              {m.text}
              <time>{clock(m.at)}</time>
            </div>
          ) : (
            <div key={m.id} className={`dc-msg ${m.sender === 'rider' ? 'me' : 'rider'}`}>
              {m.sender === 'customer' && <b>{job?.sender.name || 'Customer'}</b>}
              {m.text}
              <time>{clock(m.at)}</time>
            </div>
          )
        )}
      </div>

      {error && (
        <p className="dc-err" role="alert">
          {error}
        </p>
      )}
      {open && (
        <footer className="rd-foot">
          <button className="rd-ok" onClick={() => say('OK')} disabled={busy}>
            OK, I'll take it
          </button>
        </footer>
      )}
      {mine && (
        <footer className="rd-foot">
          <form
            className="dc-compose"
            onSubmit={e => {
              e.preventDefault();
              say(value);
            }}
          >
            <input value={value} onChange={e => setValue(e.target.value)} placeholder={`Message ${job.sender.name}`} maxLength={500} aria-label="Message" />
            <button className="dc-send" disabled={busy || !value.trim()} aria-label="Send">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 12h13M13 6l6 6-6 6" />
              </svg>
            </button>
          </form>
          <button className="rd-done" onClick={() => say('Done')} disabled={busy}>
            Done, delivered
          </button>
        </footer>
      )}
    </div>
  );
}

function JobList({ jobs, empty, onOpen }) {
  if (!jobs.length) return <p className="rd-empty">{empty}</p>;
  return (
    <ul className="rd-list">
      {jobs.map(j => (
        <li key={j.id}>
          <button onClick={() => onOpen(j.id)}>
            <span className="rd-li-top">
              <strong>
                {j.pickup.town} → {j.dropoff.town}
              </strong>
              <em>{fcfa(j.price)}</em>
            </span>
            <span className="rd-li-item">{j.item}</span>
            <span className="rd-li-meta">
              {j.id} · {timeAgo(j.doneAt || j.acceptedAt || j.paidAt || j.createdAt)}
              {j.last && j.last.sender === 'customer' ? ` · ${j.sender.name}: ${j.last.text}` : ''}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** A delivery waiting for its price: the rider reads the route and sets the amount. */
function PriceCheck({ riderKey, job, onDone }) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const flags = [job.parcel.urgency === 'express' && 'Express', job.parcel.fragile && 'Fragile', job.parcel.bulky && 'Bulky or heavy'].filter(Boolean);
  const confirm = async e => {
    e.preventDefault();
    const n = Number(amount);
    if (!Number.isInteger(n) || n < 100) return setError('Enter the price in FCFA, at least 100.');
    setBusy(true);
    setError('');
    try {
      await riderApi.confirmPrice(riderKey, job.id, n, note.trim());
      onDone(job.id);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };
  return (
    <li className="rd-check">
      <div className="rd-li-top">
        <strong>
          {job.pickup.town} → {job.dropoff.town}
        </strong>
        <em>{job.id}</em>
      </div>
      <p className="rd-check-item">{job.item}</p>
      <p className="rd-check-addr">
        <b>From</b> {job.pickup.address}
        <br />
        <b>To</b> {job.dropoff.address}
      </p>
      {flags.length > 0 && <p className="rd-check-flags">{flags.join(' · ')}</p>}
      <form className="rd-check-form" onSubmit={confirm}>
        <input inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value.replace(/\D/g, '').slice(0, 7))} placeholder="Price in FCFA" aria-label="Price in FCFA" />
        <input value={note} onChange={e => setNote(e.target.value)} placeholder="Note, e.g. Checkpoint + fragile" maxLength={200} aria-label="Note for the price" />
        <button disabled={busy || !amount}>{busy ? 'Confirming…' : 'Confirm price'}</button>
      </form>
      {error && <p className="dc-err">{error}</p>}
    </li>
  );
}

/** The price assistant: it asks the pricing questions one by one, then answers price questions. */
function PriceChat({ riderKey }) {
  const [messages, setMessages] = useState([]);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const end = useRef(null);

  useEffect(() => {
    let stop = false;
    riderApi
      .priceChat(riderKey)
      .then(r => !stop && setMessages(r.messages))
      .catch(e => !stop && setError(e.message));
    return () => {
      stop = true;
    };
  }, [riderKey]);

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'end' });
  }, [messages.length]);

  const send = async e => {
    e.preventDefault();
    const t = value.trim();
    if (!t || busy) return;
    setBusy(true);
    setError('');
    setValue('');
    try {
      const r = await riderApi.priceSay(riderKey, t);
      setMessages(r.messages);
    } catch (err) {
      setError(err.message);
      setValue(t);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="pc" aria-label="Price assistant">
      <h2>Price assistant</h2>
      <div className="pc-thread" role="log" aria-live="polite">
        {messages.map(m => (
          <p key={m.id} className={`pc-msg ${m.sender}`}>
            {m.text}
          </p>
        ))}
        <span ref={end} />
      </div>
      {error && <p className="dc-err">{error}</p>}
      <form className="pc-compose" onSubmit={send}>
        <input value={value} onChange={e => setValue(e.target.value)} placeholder="Answer, or ask a price" maxLength={500} aria-label="Message to the price assistant" />
        <button disabled={busy || !value.trim()}>Send</button>
      </form>
    </section>
  );
}

function PricesTab({ riderKey, checks, onDone }) {
  return (
    <>
      {checks.length ? (
        <ul className="rd-checks">
          {checks.map(j => (
            <PriceCheck key={j.id} riderKey={riderKey} job={j} onDone={onDone} />
          ))}
        </ul>
      ) : (
        <p className="rd-empty">No price checks waiting. The customer sees the amount in their chat as soon as you confirm it.</p>
      )}
      <PriceChat riderKey={riderKey} />
    </>
  );
}

/** Rider inbox at /rider: new paid jobs (reply OK to take one), your jobs (chat, then Done), and done jobs. */
export default function RiderApp() {
  const [riderKey] = useState(readKey);
  const [me, setMe] = useState(null);
  const [error, setError] = useState('');
  const [data, setData] = useState({ open: [], mine: [], done: [], review: [] });
  const [tab, setTab] = useState(() => (window.location.hash === '#prices' ? 'prices' : 'open'));
  const dropCheck = useCallback(id => setData(d => ({ ...d, review: d.review.filter(x => x.id !== id) })), []);
  const [jobId, setJobId] = useState(jobFromHash);
  const [alerts, setAlerts] = useState('');
  const { canInstall, install } = useInstallPrompt();
  const seen = useRef(null);

  useEffect(() => {
    document.title = 'Falcon Rider';
    const onHash = () => setJobId(jobFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (!riderKey) return;
    riderApi
      .me(riderKey)
      .then(r => {
        setMe(r);
        setAlerts(r.alerts && canPush() && Notification.permission === 'granted' ? 'on' : '');
      })
      .catch(e => setError(e.message));
  }, [riderKey]);

  // Poll the job lists; buzz when a new job comes in while the app is open.
  useEffect(() => {
    if (!me) return undefined;
    let stop = false;
    let timer;
    const tick = async () => {
      try {
        const r = await riderApi.jobs(riderKey);
        if (stop) return;
        const ids = new Set(r.open.map(j => j.id));
        if (seen.current && [...ids].some(id => !seen.current.has(id)) && navigator.vibrate) navigator.vibrate([200, 100, 200]);
        seen.current = ids;
        setData(r);
      } catch (e) {
        if (!stop) setError(e.message);
      }
      if (!stop) timer = window.setTimeout(tick, document.hidden ? 20000 : 5000);
    };
    tick();
    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [me, riderKey, jobId]);

  const openJob = useCallback(id => {
    window.history.pushState(null, '', `/rider#job=${id}`);
    setJobId(id);
  }, []);
  const back = useCallback(() => {
    window.history.pushState(null, '', '/rider');
    setJobId(null);
  }, []);

  const turnOnAlerts = async () => {
    setAlerts('asking');
    try {
      const sub = await subscribePush(me.pushKey);
      if (!sub) return setAlerts('blocked');
      await riderApi.push(riderKey, sub);
      setAlerts('on');
    } catch {
      setAlerts('blocked');
    }
  };

  if (!riderKey) {
    return (
      <main className="rd rd-center">
        <Mark />
        <h1>Falcon Rider</h1>
        <p>This page is for Falcon Deliveries riders. Open the private link you were sent.</p>
        <a className="rd-link" href="/">
          Go to the shop
        </a>
      </main>
    );
  }
  if (error && !me) {
    return (
      <main className="rd rd-center">
        <Mark />
        <h1>Falcon Rider</h1>
        <p>{error}</p>
      </main>
    );
  }
  if (jobId && me) {
    return (
      <main className="rd">
        <JobView riderKey={riderKey} id={jobId} onBack={back} />
      </main>
    );
  }

  const ios = installPlatform() === 'ios' && !isStandalone();
  const tabs = [
    ['open', 'New', data.open.length],
    ['mine', 'My jobs', data.mine.length],
    ['done', 'Done', data.done.length],
    ['prices', 'Prices', data.review.length]
  ];

  return (
    <main className="rd">
      <header className="rd-head">
        <Mark />
        <div>
          <h1>Falcon Rider</h1>
          <p>{me ? `Hi ${me.name}` : 'Loading…'}</p>
        </div>
        {canInstall && (
          <button className="rd-pill" onClick={install}>
            Install
          </button>
        )}
      </header>

      {me && me.pushKey && canPush() && alerts !== 'on' && (
        <div className="rd-alerts">
          <span>{alerts === 'blocked' ? 'Notifications are blocked. Allow them in your browser settings to hear about new jobs.' : 'Turn on job alerts so new jobs reach you even when this app is closed.'}</span>
          {alerts !== 'blocked' && (
            <button onClick={turnOnAlerts} disabled={alerts === 'asking'}>
              Turn on
            </button>
          )}
        </div>
      )}
      {ios && <p className="rd-hint">On iPhone, alerts only work once this page is on your Home Screen: Share, then Add to Home Screen.</p>}

      <nav className="rd-tabs" aria-label="Jobs">
        {tabs.map(([id, label, n]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)} aria-pressed={tab === id}>
            {label}
            {n > 0 && <b>{n}</b>}
          </button>
        ))}
      </nav>

      {error && <p className="dc-err">{error}</p>}
      {tab === 'open' && <JobList jobs={data.open} empty="No new jobs right now. New paid deliveries show up here." onOpen={openJob} />}
      {tab === 'mine' && <JobList jobs={data.mine} empty="You have no job in progress. Take one from New." onOpen={openJob} />}
      {tab === 'done' && <JobList jobs={data.done} empty="Jobs you finish show up here." onOpen={openJob} />}
      {tab === 'prices' && <PricesTab riderKey={riderKey} checks={data.review} onDone={dropCheck} />}
    </main>
  );
}
