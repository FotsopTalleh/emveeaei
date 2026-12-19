import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { BY_ISO, COUNTRIES, DEFAULT_COUNTRY, SUGGESTED, cleanNational, examplePhone, flagUrl, formatNational, splitPhone } from '../phone';

/** The country's flag in a small circle. */
export function Flag({ iso, size = 22 }) {
  return <img className="pf-flag" src={flagUrl(iso)} width={size} height={size} alt="" loading="lazy" decoding="async" draggable="false" />;
}

const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Phone number with a country picker: the customer picks the country from a list (its flag shows in a
 * small circle, its calling code is filled in) and types only their own number. A pasted "+33 6…" or
 * "00237 6…" switches the country by itself.
 * value / onChange: digits with the calling code and no "+" ("237678773013"), or "" while empty.
 * variant: 'field' (forms) or 'chat' (rounded, delivery chat). up: open the list above (fields at the bottom).
 */
export default function PhoneField({ value, onChange, variant = 'field', up = false, inputRef, label = 'Phone number', invalid, describedBy, autoFocus, id }) {
  const auto = useId();
  const inputId = id || `${auto}-in`;
  const listId = `${auto}-list`;
  const [iso, setIso] = useState(() => splitPhone(value).iso);
  const [national, setNational] = useState(() => splitPhone(value).national);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const box = useRef(null);
  const trigger = useRef(null);
  const search = useRef(null);
  const list = useRef(null);
  const ownInput = useRef(null);
  const numberRef = inputRef || ownInput;
  const country = BY_ISO[iso] || BY_ISO[DEFAULT_COUNTRY];

  // Follow the value when the parent changes it (prefill, reset), not when it only echoes our own change.
  const sent = useRef(value);
  useEffect(() => {
    if (value === sent.current) return;
    sent.current = value;
    const p = splitPhone(value, iso);
    if (value) setIso(p.iso);
    setNational(p.national);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const emit = (nextIso, nextNational) => {
    const v = nextNational ? `${BY_ISO[nextIso].dial}${nextNational}` : '';
    sent.current = v;
    onChange(v);
  };

  const onType = e => {
    const raw = e.target.value;
    let d = raw.replace(/\D/g, '');
    let nextIso = iso;
    if (/^\s*(\+|00)/.test(raw)) {
      // A full international number was typed or pasted: take the country from it.
      const p = splitPhone(raw, iso);
      nextIso = p.iso;
      d = p.national;
    } else if (d.startsWith(country.dial) && d.length > country.max) {
      d = d.slice(country.dial.length); // "237 6 78…" typed without the +
    }
    d = cleanNational(nextIso, d);
    if (nextIso !== iso) setIso(nextIso);
    setNational(d);
    emit(nextIso, d);
  };

  // ----- the country list -----
  const shown = useMemo(() => {
    const q = fold(query.trim()).replace(/^\+/, '');
    if (!q) {
      const top = SUGGESTED.map(i => BY_ISO[i]);
      return [...top, ...COUNTRIES.filter(c => !SUGGESTED.includes(c.iso))];
    }
    return COUNTRIES.filter(c => fold(c.name).includes(q) || c.iso.toLowerCase() === q || c.dial.startsWith(q));
  }, [query]);
  const splitAt = query.trim() ? -1 : SUGGESTED.length;

  const openList = () => {
    setQuery('');
    setActive(Math.max(0, SUGGESTED.indexOf(iso)));
    setOpen(true);
  };
  const close = (focusNumber = false) => {
    setOpen(false);
    (focusNumber ? numberRef.current : trigger.current)?.focus({ preventScroll: true });
  };
  const pick = c => {
    const n = cleanNational(c.iso, national);
    setIso(c.iso);
    setNational(n);
    emit(c.iso, n);
    close(true);
  };

  useEffect(() => {
    if (!open) return undefined;
    // Only bring up the keyboard for search on devices with a real one.
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) search.current?.focus({ preventScroll: true });
    const away = e => !box.current?.contains(e.target) && setOpen(false);
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  useEffect(() => {
    if (open) list.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open, shown]);

  const onListKey = e => {
    if (e.key === 'ArrowDown') setActive(a => Math.min(shown.length - 1, a + 1));
    else if (e.key === 'ArrowUp') setActive(a => Math.max(0, a - 1));
    else if (e.key === 'Enter' && shown[active]) pick(shown[active]);
    else if (e.key === 'Escape') close();
    else return;
    e.preventDefault();
    e.stopPropagation(); // Escape closes the list, not the whole checkout / chat
  };

  return (
    <div
      ref={box}
      className={`pf pf-${variant}${invalid ? ' bad' : ''}${open ? ' open' : ''}`}
      onKeyDown={e => {
        // Escape closes the list only: the checkout / chat around it listen for Escape too.
        if (open && e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          close();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="pf-country"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`Country: ${country.name}, +${country.dial}. Change country`}
        onClick={() => (open ? close() : openList())}
        onKeyDown={e => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault();
            openList();
          }
        }}
      >
        <Flag iso={country.iso} />
        <span className="pf-dial">+{country.dial}</span>
        <svg className="pf-chev" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 4.5 6 7.5 9 4.5" />
        </svg>
      </button>
      <input
        ref={numberRef}
        id={inputId}
        className="pf-number"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder={examplePhone(country.iso)}
        value={formatNational(country.iso, national)}
        onChange={onType}
        onFocus={() => setOpen(false)}
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        autoFocus={autoFocus}
      />
      {open && (
        <div className={`pf-pop${up ? ' up' : ''}`} onKeyDown={onListKey}>
          <input
            ref={search}
            className="pf-search"
            type="search"
            placeholder="Search country or code"
            value={query}
            onChange={e => {
              setQuery(e.target.value);
              setActive(0);
            }}
            aria-label="Search country or code"
            aria-controls={listId}
            aria-activedescendant={shown[active] ? `${listId}-${shown[active].iso}` : undefined}
            autoComplete="off"
            enterKeyHint="go"
          />
          <ul ref={list} id={listId} className="pf-list" role="listbox" aria-label="Country" data-lenis-prevent>
            {shown.map((c, i) => (
              <li
                key={c.iso}
                id={`${listId}-${c.iso}`}
                data-i={i}
                role="option"
                aria-selected={c.iso === iso}
                className={`${i === active ? 'act' : ''}${i === splitAt ? ' first-all' : ''}`}
                onPointerMove={() => setActive(i)}
                onClick={() => pick(c)}
              >
                <Flag iso={c.iso} size={24} />
                <span className="pf-name">{c.name}</span>
                <span className="pf-code">+{c.dial}</span>
              </li>
            ))}
            {!shown.length && <li className="pf-none">No country matches “{query}”</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
