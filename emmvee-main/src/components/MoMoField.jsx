import { useId } from 'react';
import { NETWORKS, groupDigits, localDigits, networkOf } from '../deliveries/network';
import { Flag } from './PhoneField';

/** Network badges, drawn in the operators' colours so customers recognise them at a glance. */
export function NetworkLogo({ id }) {
  if (id === 'mtn')
    return (
      <svg className="nw-logo" viewBox="0 0 44 28" role="img" aria-label="MTN">
        <rect width="44" height="28" rx="6" fill="#FFCB05" />
        <ellipse cx="22" cy="14" rx="17.5" ry="9.6" fill="none" stroke="#111" strokeWidth="1.7" />
        <text x="22" y="17.7" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontWeight="900" fontSize="10.6" fill="#111">
          MTN
        </text>
      </svg>
    );
  if (id === 'orange')
    return (
      <svg className="nw-logo" viewBox="0 0 28 28" role="img" aria-label="Orange">
        <rect width="28" height="28" fill="#FF7900" />
        <text x="3.2" y="24.2" fontFamily="Arial, Helvetica, sans-serif" fontWeight="700" fontSize="7.3" fill="#fff">
          orange
        </text>
      </svg>
    );
  return null;
}

/**
 * Mobile Money number with live network detection: the MTN or Orange logo appears inside the field
 * as soon as the first digits give the network away, and other networks are flagged before paying.
 */
export default function MoMoField({ digits, onChange, inputRef, disabled }) {
  const id = useId();
  const net = networkOf(digits);
  const known = NETWORKS[net];
  const complete = digits.length === 9;

  let hint = 'MTN MoMo or Orange Money. We recognise the network as you type.';
  let tone = '';
  if (net === 'unknown') {
    hint = digits[0] !== '6' ? 'Mobile numbers start with 6, like 6 78 77 30 13.' : "This doesn't look like an MTN or Orange number. Check it.";
    tone = 'bad';
  } else if (known && !known.pays) {
    hint = `That's a ${known.name} number. Payments here work with MTN MoMo and Orange Money only.`;
    tone = 'bad';
  } else if (known && complete) {
    hint = `${known.name} number`;
    tone = 'ok';
  } else if (known) {
    hint = known.name;
  }

  return (
    <div className="mm">
      <label className="mm-label" htmlFor={id}>
        Pay from this Mobile Money number
      </label>
      <div className={`mm-box${tone ? ` ${tone}` : ''}`}>
        {/* Mobile Money here is Cameroon only (MTN, Orange), so the country is fixed: no picker. */}
        <span className="mm-cc" title="Cameroon">
          <Flag iso="CM" size={20} />
          +237
        </span>
        <input
          id={id}
          ref={inputRef}
          value={groupDigits(digits)}
          onChange={e => onChange(localDigits(e.target.value))}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="6 78 77 30 13"
          disabled={disabled}
          aria-describedby={`${id}-hint`}
          aria-invalid={tone === 'bad' || undefined}
        />
        <span className={`mm-net${known?.pays ? ' on' : ''}`} key={known?.pays ? net : 'none'}>
          {known?.pays && <NetworkLogo id={net} />}
        </span>
      </div>
      <p id={`${id}-hint`} className={`mm-hint${tone ? ` ${tone}` : ''}`} aria-live="polite">
        {tone === 'ok' && (
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 8.5 6.5 12 13 4.5" />
          </svg>
        )}
        {hint}
      </p>
    </div>
  );
}
