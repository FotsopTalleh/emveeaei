import { useCallback, useEffect, useRef, useState } from 'react';
import { scroller } from '../scroll';
import {
  STATUS,
  canPush,
  clock,
  deliveriesApi,
  deliveryToken,
  forgetDelivery,
  fcfa,
  prettyPhone,
  rememberDelivery,
  saveSender,
  savedSender,
  subscribePush,
  updateDelivery,
  validPhone
} from '../deliveries/api';
import { NETWORKS, localDigits, networkOf, payable } from '../deliveries/network';
import MoMoField, { NetworkLogo } from './MoMoField';
import PhoneField from './PhoneField';
import { phoneProblem } from '../phone';

// The last Mobile Money number used on this phone, to prefill the payment step.
const MOMO = 'emmvee-momo';
const lastMomo = () => {
  try {
    return window.localStorage.getItem(MOMO) || '';
  } catch {
    return '';
  }
};
const keepMomo = d => {
  try {
    window.localStorage.setItem(MOMO, d);
  } catch {
    /* private mode */
  }
};

const EMPTY = {
  item: '',
  pickupZone: '',
  pickupAddress: '',
  dropoffZone: '',
  dropoffAddress: '',
  urgency: null, // normal | express
  fragile: null,
  bulky: null,
  recipientName: '',
  recipientPhone: '',
  senderName: '',
  senderPhone: '',
  notes: null // null = not answered yet, '' = skipped
};

// The assistant's questions, in order. `done` says whether an answer is complete, so editing an
// earlier answer only sends you back to the questions that the change affects.
const steps = (town, price) => [
  { key: 'item', type: 'text', ask: () => 'What are we delivering?', hint: 'e.g. A small parcel, about 2 kg', min: 2, max: 200, done: d => d.item.length >= 2, answer: d => d.item },
  { key: 'pickupZone', type: 'zone', ask: () => 'Which town do we pick it up in?', done: d => Boolean(d.pickupZone), answer: d => town(d.pickupZone) },
  {
    key: 'pickupAddress',
    type: 'text',
    ask: d => `Where exactly in ${town(d.pickupZone)}? A street, building or landmark helps the rider find it.`,
    hint: 'e.g. Molyko, opposite the main gate',
    min: 3,
    max: 200,
    done: d => d.pickupAddress.length >= 3,
    answer: d => d.pickupAddress
  },
  { key: 'dropoffZone', type: 'zone', ask: () => 'Which town is it going to?', done: d => Boolean(d.dropoffZone && price(d.pickupZone, d.dropoffZone)), answer: d => town(d.dropoffZone) },
  {
    key: 'dropoffAddress',
    type: 'text',
    ask: d => `Where in ${town(d.dropoffZone)} should the rider drop it?`,
    hint: 'e.g. Down Beach, the blue gate after the pharmacy',
    min: 3,
    max: 200,
    done: d => d.dropoffAddress.length >= 3,
    answer: d => d.dropoffAddress
  },
  {
    key: 'urgency',
    type: 'choice',
    ask: () => 'Is it urgent? Express means the rider drops everything and goes now.',
    options: [['normal', 'Normal'], ['express', 'Express, go now']],
    done: d => d.urgency !== null,
    answer: d => (d.urgency === 'express' ? 'Express' : 'Normal')
  },
  {
    key: 'fragile',
    type: 'choice',
    ask: () => 'Is it fragile? Glass, or anything that breaks easily.',
    options: [[false, 'No'], [true, 'Yes, fragile']],
    done: d => d.fragile !== null,
    answer: d => (d.fragile ? 'Fragile' : 'Not fragile')
  },
  {
    key: 'bulky',
    type: 'choice',
    ask: () => 'Is it bulky or heavy? Like a big bale of clothes.',
    options: [[false, 'No'], [true, 'Yes, bulky or heavy']],
    done: d => d.bulky !== null,
    answer: d => (d.bulky ? 'Bulky or heavy' : 'Normal size')
  },
  {
    key: 'recipient',
    type: 'person',
    ask: () => 'Who receives it? The rider calls them on arrival.',
    fields: ['recipientName', 'recipientPhone'],
    done: d => d.recipientName.trim().length > 0 && validPhone(d.recipientPhone),
    answer: d => `${d.recipientName} · ${prettyPhone(d.recipientPhone)}`
  },
  {
    key: 'sender',
    type: 'person',
    ask: () => 'Your name and phone, so the rider can reach you.',
    fields: ['senderName', 'senderPhone'],
    done: d => d.senderName.trim().length > 0 && validPhone(d.senderPhone),
    answer: d => `${d.senderName} · ${prettyPhone(d.senderPhone)}`
  },
  {
    key: 'notes',
    type: 'text',
    optional: true,
    ask: () => 'Anything the rider should know? This one is optional.',
    hint: 'e.g. Fragile, call before you arrive',
    min: 0,
    max: 300,
    done: d => d.notes !== null,
    answer: d => d.notes || 'Nothing to add'
  }
];

/** The price, line by line: the zone or place price, then each extra. Empty when nothing to show. */
const PriceLines = ({ lines }) =>
  lines?.length ? (
    <ul className="dc-lines" aria-label="How the price is worked out">
      {lines.map((l, i) => (
        <li key={`${l.label}-${i}`}>
          <span>{l.label}</span>
          <b>{fcfa(l.amount)}</b>
        </li>
      ))}
    </ul>
  ) : null;

const SendIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h13M13 6l6 6-6 6" />
  </svg>
);

/** Accepted card networks, drawn small so customers recognise them on the card button. */
const CardMarks = () => (
  <span className="dc-cardmarks" aria-label="Visa and Mastercard" role="img">
    <svg viewBox="0 0 40 26" aria-hidden="true">
      <rect width="40" height="26" rx="4" fill="#fff" stroke="#e3e3de" />
      <text x="20" y="17.6" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontWeight="900" fontStyle="italic" fontSize="11.5" fill="#1a1f71">
        VISA
      </text>
    </svg>
    <svg viewBox="0 0 40 26" aria-hidden="true">
      <rect width="40" height="26" rx="4" fill="#fff" stroke="#e3e3de" />
      <circle cx="16" cy="13" r="7.5" fill="#eb001b" />
      <circle cx="24" cy="13" r="7.5" fill="#f79e1b" />
      <path d="M20 6.66a7.5 7.5 0 0 1 0 12.68 7.5 7.5 0 0 1 0-12.68Z" fill="#ff5f00" />
    </svg>
  </span>
);

const Avatar = () => (
  <span className="dc-avatar" aria-hidden="true">
    <img src="/brand/falcon-mark.png" alt="" />
  </span>
);

function Progress({ status }) {
  const at = { unpaid: -1, paid: 0, pending: 1, done: 2 }[status] ?? -1;
  if (status === 'cancelled') return null;
  return (
    <ol className="dc-progress" aria-label={`Status: ${STATUS[status]?.label || status}`}>
      {['Paid', 'Pending', 'Done'].map((label, i) => (
        <li key={label} className={i < at ? 'past' : i === at ? 'now' : ''}>
          <i />
          {label}
        </li>
      ))}
    </ol>
  );
}

function JobCard({ job }) {
  const rows = [
    ['What', job.item],
    ['Pickup', `${job.pickup.address}, ${job.pickup.town}`],
    ['Drop-off', `${job.dropoff.address}, ${job.dropoff.town}`],
    ['Receiver', `${job.recipient.name} · ${prettyPhone(job.recipient.phone)}`],
    ['Sender', `${job.sender.name} · ${prettyPhone(job.sender.phone)}`]
  ];
  if (job.notes) rows.push(['Notes', job.notes]);
  return (
    <div className="dc-card">
      <div className="dc-card-top">
        <strong>
          {job.pickup.town} → {job.dropoff.town}
        </strong>
        <span>{job.pricing?.review ? 'To confirm' : fcfa(job.price)}</span>
      </div>
      <dl>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/**
 * Deliveries chat. With no job id, the assistant collects the delivery details and takes payment
 * (pay first); with a job id it is the live thread: the rider's "OK" sets Pending, "Done" sets Done.
 */
export default function DeliveryChat({ jobId, onClose }) {
  const [current, setCurrent] = useState(jobId || null);
  const [config, setConfig] = useState(null);
  const [configError, setConfigError] = useState('');
  const body = useRef(null);
  const input = useRef(null);

  // ----- draft (new delivery) -----
  const [draft, setDraft] = useState(() => {
    const me = savedSender();
    return { ...EMPTY, senderName: me.name || '', senderPhone: me.phone || '' };
  });
  const [step, setStep] = useState(0);
  const [value, setValue] = useState('');
  const [person, setPerson] = useState({ name: '', phone: '' });
  const [created, setCreated] = useState(null);
  const [busy, setBusy] = useState(false);
  const [paying, setPaying] = useState('momo'); // how the last payment was started, for the busy labels
  const [error, setError] = useState('');

  // ----- thread (existing delivery) -----
  const [job, setJob] = useState(null);
  const [messages, setMessages] = useState([]);
  const [payment, setPayment] = useState(null); // open payment: { kind: 'link' | 'direct' | 'card', phone, network }
  const [momo, setMomo] = useState(() => {
    const prefill = localDigits(lastMomo() || savedSender().phone);
    return payable(prefill) ? prefill : '';
  });
  const [otherNumber, setOtherNumber] = useState(false);
  const [threadError, setThreadError] = useState('');
  const [pushState, setPushState] = useState('');
  const lastId = useRef(0);
  const pull = useRef(() => {});

  const town = useCallback(id => config?.zones.find(z => z.id === id)?.name || id, [config]);
  // Price preview from the server, as soon as the route and parcel are known.
  const [quote, setQuote] = useState(null);
  const quoteKey = [draft.pickupZone, draft.pickupAddress, draft.dropoffZone, draft.dropoffAddress, draft.urgency, draft.fragile, draft.bulky].join('|');
  useEffect(() => {
    const d = draft;
    if (!config || !d.pickupZone || d.pickupAddress.length < 3 || !d.dropoffZone || d.dropoffAddress.length < 3 || d.urgency === null || d.fragile === null || d.bulky === null) {
      setQuote(null);
      return undefined;
    }
    let stop = false;
    deliveriesApi
      .quote({ pickup: { zone: d.pickupZone, address: d.pickupAddress }, dropoff: { zone: d.dropoffZone, address: d.dropoffAddress }, urgency: d.urgency, fragile: d.fragile, bulky: d.bulky })
      .then(q => !stop && setQuote(q))
      .catch(e => !stop && setQuote({ error: e.message }));
    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- quoteKey stands for the draft fields above
  }, [config, quoteKey]);
  const price = useCallback((from, to) => config?.routes[`${from}>${to}`] ?? null, [config]);
  const STEPS = steps(town, price);
  const s = STEPS[step];

  const loadConfig = useCallback(() => {
    setConfigError('');
    deliveriesApi
      .config()
      .then(setConfig)
      .catch(e => setConfigError(e.message));
  }, []);

  useEffect(() => {
    loadConfig();
    scroller.lock(true, 'delivery');
    const onKey = e => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      scroller.lock(false, 'delivery');
      window.removeEventListener('keydown', onKey);
    };
  }, [loadConfig, onClose]);

  // Prefill the input when a question comes up (answers are kept when you go back to edit).
  useEffect(() => {
    if (current || !s) return;
    if (s.type === 'text') setValue(draft[s.key] ?? '');
    if (s.type === 'person') setPerson({ name: draft[s.fields[0]], phone: draft[s.fields[1]] || '' });
    setError('');
    window.setTimeout(() => input.current?.focus({ preventScroll: true }), 60);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, current]);

  // At the payment step, offer the sender's own number if it's on MTN or Orange and nothing is typed yet.
  useEffect(() => {
    if (current || s || momo) return;
    const own = localDigits(draft.senderPhone);
    if (payable(own)) setMomo(own);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, current]);

  // Keep the newest message in view.
  useEffect(() => {
    const el = body.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [step, messages.length, job?.status, config, current]);

  // ----- live thread: poll while open (slower when the tab is in the background) -----
  useEffect(() => {
    if (!current) return undefined;
    const token = deliveryToken(current);
    setJob(null);
    setMessages([]);
    setValue(''); // don't carry the last answer from the questions into the message box
    lastId.current = 0;
    if (!token) {
      setThreadError('This delivery was made on another phone or browser. Open it there to follow it.');
      return undefined;
    }
    setThreadError('');
    let stop = false;
    let timer;
    const tick = async () => {
      window.clearTimeout(timer);
      try {
        const r = await deliveriesApi.get(current, token, lastId.current);
        if (stop) return;
        setJob(r.job);
        setPayment(r.payment);
        if (r.messages.length) {
          lastId.current = r.messages[r.messages.length - 1].id;
          setMessages(m => [...m, ...r.messages]);
        }
        updateDelivery(current, { status: r.job.status });
        setThreadError('');
      } catch (e) {
        if (stop) return;
        if (e.status === 404) {
          // Deleted from the server (records are kept 30 days after delivery) or never existed: stop asking.
          forgetDelivery(current);
          setThreadError('This delivery is no longer on our system. Records are deleted 30 days after delivery.');
          return;
        }
        setThreadError(e.message);
      }
      if (!stop) timer = window.setTimeout(tick, document.hidden ? 15000 : 3000);
    };
    pull.current = tick;
    tick();
    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [current]);

  // Once paid: if this phone already allowed notifications, subscribe this delivery quietly.
  useEffect(() => {
    if (!job || !['paid', 'pending'].includes(job.status) || !config?.pushKey || !canPush()) return;
    if (Notification.permission === 'granted' && !pushState) {
      setPushState('on');
      subscribePush(config.pushKey)
        .then(sub => sub && deliveriesApi.push(job.id, deliveryToken(job.id), sub))
        .catch(() => setPushState(''));
    }
  }, [job, config, pushState]);

  const turnOnAlerts = async () => {
    setPushState('asking');
    try {
      const sub = await subscribePush(config.pushKey);
      if (!sub) return setPushState('off');
      await deliveriesApi.push(job.id, deliveryToken(job.id), sub);
      setPushState('on');
    } catch {
      setPushState('off');
    }
  };

  // ----- draft actions -----
  const nextAfter = (d, from) => {
    for (let i = from + 1; i < STEPS.length; i += 1) if (!STEPS[i].done(d)) return i;
    return STEPS.length;
  };
  const answer = patch => {
    const d = { ...draft, ...patch };
    if (created) {
      // The details changed after the delivery was created: drop that unpaid one and start clean.
      deliveriesApi.cancel(created.id, created.token).catch(() => {});
      setCreated(null);
    }
    setDraft(d);
    setStep(nextAfter(d, step));
  };
  const submitText = e => {
    e?.preventDefault();
    const v = value.trim();
    if (!v && s.optional) return answer({ [s.key]: '' });
    if (v.length < s.min) return setError(s.min > 2 ? 'A little more detail, please.' : 'Please write a short answer.');
    if (v.length > s.max) return setError(`Please keep it under ${s.max} characters.`);
    return answer({ [s.key]: v });
  };
  const submitPerson = e => {
    e.preventDefault();
    if (!person.name.trim()) return setError('Add a name.');
    if (!person.phone) return setError('Add a phone number.');
    if (!validPhone(person.phone)) return setError(phoneProblem(person.phone));
    return answer({ [s.fields[0]]: person.name.trim().slice(0, 60), [s.fields[1]]: person.phone }); // digits with the country code
  };

  const total = quote && !quote.error && !quote.review ? quote.total : null;
  const needsCheck = Boolean(quote && !quote.error && quote.review);

  // how: 'momo' = direct pay, the prompt goes to the number typed here; 'page' = Fapshi's checkout page;
  // 'card' = Notch Pay's card page (Visa / Mastercard).
  const requestPayment = async (id, token, how) => {
    if (how === 'card') {
      const { link } = await deliveriesApi.pay(id, token, { method: 'card' });
      window.location.assign(link);
      return 'page';
    }
    if (how === 'momo' && config?.direct) {
      keepMomo(momo);
      const r = await deliveriesApi.pay(id, token, { phone: `237${momo}` });
      if (!r.link) return 'direct';
      window.location.assign(r.link); // direct pay not switched on: fall back to the checkout page
      return 'page';
    }
    const { link } = await deliveriesApi.pay(id, token);
    window.location.assign(link);
    return 'page';
  };

  const pay = async (how = 'momo') => {
    setBusy(true);
    setPaying(how);
    setError('');
    try {
      let ref = created;
      if (!ref) {
        const r = await deliveriesApi.create({
          item: draft.item,
          pickup: { zone: draft.pickupZone, address: draft.pickupAddress },
          dropoff: { zone: draft.dropoffZone, address: draft.dropoffAddress },
          sender: { name: draft.senderName, phone: draft.senderPhone },
          recipient: { name: draft.recipientName, phone: draft.recipientPhone },
          notes: draft.notes || '',
          urgency: draft.urgency,
          fragile: draft.fragile,
          bulky: draft.bulky
        });
        ref = { id: r.id, token: r.token };
        setCreated(ref);
        rememberDelivery({ id: r.id, token: r.token, at: Date.now(), route: `${town(draft.pickupZone)} → ${town(draft.dropoffZone)}`, item: draft.item, price: r.job.pricing?.review ? null : r.job.price, status: 'unpaid' });
        saveSender({ name: draft.senderName, phone: draft.senderPhone });
        if (r.job.pricing?.review) {
          // A rider confirms the price first; the thread shows it, then the customer pays.
          setBusy(false);
          setCurrent(ref.id);
          return;
        }
      }
      if ((await requestPayment(ref.id, ref.token, how)) === 'direct') {
        setBusy(false);
        setCurrent(ref.id); // follow the payment (then the rider) in the delivery's own thread
      }
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  // ----- thread actions -----
  const payAgain = async (how = 'momo') => {
    setBusy(true);
    setPaying(how);
    setError('');
    try {
      if ((await requestPayment(job.id, deliveryToken(job.id), how)) === 'direct') {
        setBusy(false);
        setOtherNumber(false);
        await pull.current();
      }
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };
  const cancel = async () => {
    setBusy(true);
    try {
      await deliveriesApi.cancel(job.id, deliveryToken(job.id));
      pull.current();
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  };
  const sendMessage = async e => {
    e.preventDefault();
    const v = value.trim();
    if (!v) return;
    setBusy(true);
    setError('');
    try {
      await deliveriesApi.say(job.id, deliveryToken(job.id), v);
      setValue('');
      await pull.current();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
    input.current?.focus();
  };
  const startNew = () => {
    const me = savedSender();
    setDraft({ ...EMPTY, senderName: me.name || '', senderPhone: me.phone || '' });
    setCreated(null);
    setStep(0);
    setValue('');
    setError('');
    setBusy(false);
    setCurrent(null);
  };

  // ----- render -----
  const sub = current ? (job ? STATUS[job.status]?.label : 'Loading…') : 'Sharp sharp, time no dey. Pay first, then follow your rider here';
  const riderName = job?.rider?.name || 'Rider';

  const net = networkOf(momo);
  // Debit or credit card (Visa / Mastercard) on Notch Pay's secure page: shown when the server has cards on.
  const cardBlock = (amount, onPay) =>
    config?.card && amount >= (config.cardMin || 0) ? (
      <>
        <div className="dc-or" aria-hidden="true">
          <span>or</span>
        </div>
        <button className="dc-cardpay" onClick={() => onPay('card')} disabled={busy || !amount}>
          <CardMarks />
          <span>{busy && paying === 'card' ? 'Opening…' : 'Pay by card'}</span>
          <small>Debit or credit</small>
        </button>
      </>
    ) : null;
  const payBlock = (amount, onPay, extra = null) =>
    config?.direct ? (
      <div className="dc-actions">
        <MoMoField digits={momo} onChange={setMomo} disabled={busy} />
        <button className="dc-primary dc-pay" onClick={() => onPay('momo')} disabled={busy || !amount || !payable(momo)}>
          {busy && paying === 'momo' ? 'Sending the request…' : `Pay ${fcfa(amount)}${payable(momo) ? ` with ${NETWORKS[net].short}` : ''}`}
        </button>
        <button className="dc-ghost" onClick={() => onPay('page')} disabled={busy}>
          Pay on Fapshi's page instead
        </button>
        {cardBlock(amount, onPay)}
        {extra}
      </div>
    ) : (
      <div className="dc-actions">
        <button className="dc-primary" onClick={() => onPay('page')} disabled={busy || !amount}>
          {busy && paying === 'page' ? 'Opening payment…' : `Pay ${fcfa(amount)}`}
        </button>
        <p className="dc-note">MTN Mobile Money or Orange Money, through Fapshi. The rider gets the job as soon as you've paid.</p>
        {cardBlock(amount, onPay)}
        {extra}
      </div>
    );

  let foot = null;
  if (current) {
    if (!job) foot = null;
    else if (job.status === 'unpaid' && payment?.kind === 'direct' && !otherNumber)
      foot = (
        <div className="dc-actions">
          <div className="mm-wait" role="status">
            <span className="mm-wait-logo">{payment.network && NETWORKS[payment.network]?.pays ? <NetworkLogo id={payment.network} /> : <i className="mm-spin" />}</span>
            <div>
              <strong>Approve {fcfa(job.price)} on your phone</strong>
              <p>
                Request sent to {prettyPhone(payment.phone)}
                {payment.network && NETWORKS[payment.network] ? ` (${NETWORKS[payment.network].short})` : ''}. Enter your PIN on the prompt.
              </p>
            </div>
            <i className="mm-spin" aria-hidden="true" />
          </div>
          <button className="dc-ghost" onClick={() => setOtherNumber(true)}>
            No prompt? Use another number
          </button>
        </div>
      );
    else if (job.status === 'unpaid' && job.pricing?.review)
      foot = (
        <div className="dc-actions">
          <p className="dc-note">We're confirming this price with you. The amount shows here before you pay.</p>
          <button className="dc-ghost" onClick={cancel} disabled={busy}>
            Cancel delivery
          </button>
        </div>
      );
    else if (job.status === 'unpaid')
      foot = payBlock(
        job.price,
        payAgain,
        <>
          <PriceLines lines={job.pricing?.lines} />
          {payment?.kind === 'link' && <p className="dc-note">Finished paying on Fapshi's page? It shows here within a minute.</p>}
          {payment?.kind === 'card' && <p className="dc-note">Finished paying by card? It shows here within a minute.</p>}
          <button className="dc-ghost" onClick={cancel} disabled={busy}>
            Cancel delivery
          </button>
        </>
      );
    else if (job.status === 'paid' || job.status === 'pending')
      foot = (
        <form className="dc-compose" onSubmit={sendMessage}>
          <input ref={input} value={value} onChange={e => setValue(e.target.value)} placeholder={job.rider ? `Message ${riderName}` : 'Message your rider'} maxLength={500} aria-label="Message" />
          <button className="dc-send" disabled={busy || !value.trim()} aria-label="Send">
            <SendIcon />
          </button>
        </form>
      );
    else
      foot = (
        <div className="dc-actions">
          <button className="dc-primary" onClick={startNew}>
            New delivery
          </button>
        </div>
      );
  } else if (config && s?.type === 'text') {
    foot = (
      <form className="dc-compose" onSubmit={submitText}>
        <input ref={input} value={value} onChange={e => setValue(e.target.value)} placeholder={s.hint} maxLength={s.max} aria-label={s.ask(draft)} />
        {s.optional && !value.trim() ? (
          <button type="submit" className="dc-skip">
            Skip
          </button>
        ) : (
          <button className="dc-send" aria-label="Send" disabled={!value.trim()}>
            <SendIcon />
          </button>
        )}
      </form>
    );
  } else if (config && s?.type === 'zone') {
    const from = s.key === 'dropoffZone' ? draft.pickupZone : null;
    foot = (
      <div className="dc-chips" role="group" aria-label={s.ask(draft)}>
        {config.zones.map(z => {
          const p = from ? price(from, z.id) : null;
          const off = from && !p;
          return (
            <button key={z.id} className={draft[s.key] === z.id ? 'on' : ''} disabled={off} onClick={() => answer({ [s.key]: z.id })}>
              {z.name}
              {from && <small>{off ? 'not covered yet' : fcfa(p)}</small>}
            </button>
          );
        })}
      </div>
    );
  } else if (config && s?.type === 'person') {
    foot = (
      <form className="dc-person" onSubmit={submitPerson}>
        <input ref={input} value={person.name} onChange={e => setPerson(p => ({ ...p, name: e.target.value }))} placeholder="Name" autoComplete="name" maxLength={60} aria-label="Name" />
        <PhoneField variant="chat" up value={person.phone} onChange={v => setPerson(p => ({ ...p, phone: v }))} label="Phone" />
        <button className="dc-send" aria-label="Send">
          <SendIcon />
        </button>
      </form>
    );
  } else if (config && s?.type === 'choice') {
    foot = (
      <div className="dc-chips" role="group" aria-label={s.ask(draft)}>
        {s.options.map(([v, label]) => (
          <button key={String(v)} className={draft[s.key] === v ? 'on' : ''} onClick={() => answer({ [s.key]: v })}>
            {label}
          </button>
        ))}
      </div>
    );
  } else if (config && !s) {
    foot = needsCheck ? (
      <div className="dc-actions">
        <PriceLines lines={quote.lines} />
        <p className="dc-note">{quote.reasons.join(' ')} Send it now and a Falcon rider confirms the amount in this chat. You pay after that.</p>
        <button className="dc-primary" onClick={() => pay('page')} disabled={busy}>
          {busy ? 'Sending…' : 'Send for price check'}
        </button>
      </div>
    ) : (
      payBlock(total, pay, <PriceLines lines={quote?.lines} />)
    );
  }

  return (
    <div className="dc" data-lenis-prevent>
      <div className="dc-veil" onClick={onClose} />
      <div className="dc-panel" role="dialog" aria-modal="true" aria-labelledby="dc-title">
        <header className="dc-head">
          <Avatar />
          <div className="dc-head-text">
            <h2 id="dc-title">{current ? `Delivery ${current}` : 'Falcon Deliveries'}</h2>
            <p>{sub}</p>
          </div>
          <button className="dc-x" onClick={onClose} aria-label="Close Falcon Deliveries">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </header>
        {job && <Progress status={job.status} />}

        <div className="dc-body" ref={body} aria-live="polite">
          {configError && (
            <div className="dc-sys dc-sys-err">
              {configError}{' '}
              <button onClick={loadConfig}>Try again</button>
            </div>
          )}

          {!current && config && (
            <>
              <div className="dc-msg bot">Hi, this is Falcon Deliveries! I can send almost anything across town or to the next town: parcels, documents, food, shopping, emmvee pieces or yours.</div>
              {STEPS.slice(0, step).map((st, i) => (
                <div key={st.key} className="dc-pair">
                  <div className="dc-msg bot">{st.ask(draft)}</div>
                  <button className="dc-msg me dc-edit" onClick={() => setStep(i)} aria-label={`Change: ${st.answer(draft)}`}>
                    {st.answer(draft)}
                    <small>Edit</small>
                  </button>
                </div>
              ))}
              {s ? (
                <div className="dc-msg bot">{s.ask(draft)}</div>
              ) : (
                <>
                  <div className="dc-msg bot">All set. Check the details, then pay to send it to a rider. Tap any answer above to change it.</div>
                  <div className="dc-card dc-card-sum">
                    <div className="dc-card-top">
                      <strong>
                        {town(draft.pickupZone)} → {town(draft.dropoffZone)}
                      </strong>
                      <span>{fcfa(total)}</span>
                    </div>
                    <p>{draft.item}</p>
                  </div>
                </>
              )}
            </>
          )}

          {current && threadError && <div className="dc-sys dc-sys-err">{threadError}</div>}
          {current && job && <JobCard job={job} />}
          {current &&
            messages.map(m =>
              m.sender === 'system' ? (
                <div key={m.id} className="dc-sys">
                  {m.text}
                  <time>{clock(m.at)}</time>
                </div>
              ) : (
                <div key={m.id} className={`dc-msg ${m.sender === 'customer' ? 'me' : 'rider'}`}>
                  {m.sender === 'rider' && <b>{riderName}</b>}
                  {m.text}
                  <time>{clock(m.at)}</time>
                </div>
              )
            )}
          {current && job && ['paid', 'pending'].includes(job.status) && config?.pushKey && canPush() && Notification.permission === 'default' && pushState !== 'on' && (
            <div className="dc-alert">
              <span>Get a notification when your rider replies?</span>
              <button onClick={turnOnAlerts} disabled={pushState === 'asking'}>
                Turn on
              </button>
            </div>
          )}
        </div>

        {error && (
          <p className="dc-err" role="alert">
            {error}
          </p>
        )}
        {foot && <footer className="dc-foot">{foot}</footer>}
      </div>
    </div>
  );
}

