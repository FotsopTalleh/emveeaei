import { useEffect, useMemo, useState } from 'react';
import { useCart } from '../cart';
import { installPlatform, isStandalone, useInstallPrompt } from '../pwa';

// Remembers "not now" (for a week) and "installed" (for good) so the card never nags.
const KEY = 'emmvee-install-prompt';
const SNOOZE_DAYS = 7;
const DELAY_MS = 2500;

const read = () => {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) || 'null');
  } catch {
    return null;
  }
};
const write = value => {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    /* private mode: the card just shows again next visit */
  }
};
const snooze = () => write({ until: Date.now() + SNOOZE_DAYS * 864e5 });
const blocked = () => {
  const saved = read();
  return saved?.installed || (saved?.until && saved.until > Date.now());
};

const ShareIcon = () => (
  <svg className="inst-glyph" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
  </svg>
);

const STEPS = {
  ios: [
    <>
      Tap <b>Share</b> <ShareIcon /> in Safari's toolbar (on newer iPhones it sits under <b>•••</b>).
    </>,
    <>
      Scroll down and tap <b>Add to Home Screen</b>.
    </>
  ],
  android: [
    <>
      Tap <b>⋮</b> at the top right of your browser.
    </>,
    <>
      Tap <b>Install app</b> or <b>Add to Home screen</b>.
    </>
  ],
  inapp: [
    <>
      This browser can't install apps. Tap <b>•••</b> or <b>⋮</b> at the top.
    </>,
    <>
      Choose <b>Open in browser</b>, then install from Chrome or Safari.
    </>
  ],
  other: [
    <>
      Click the install icon at the right of your address bar,
    </>,
    <>
      or open your browser menu and choose <b>Install</b>.
    </>
  ]
};

/**
 * "Install the app" card shown once, a moment after a phone first opens the site.
 * Android: the Install button opens Chrome's own install prompt. iPhone: no such prompt exists,
 * so the card walks through Share, then Add to Home Screen. Add ?install to the address to see it again.
 */
export default function InstallPrompt() {
  const { canInstall, install } = useInstallPrompt();
  const { open, searchOpen, menuOpen, checkoutOpen } = useCart();
  const platform = useMemo(installPlatform, []);
  const [show, setShow] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [steps, setSteps] = useState(false);
  // Step aside while the bag, search, menu or checkout is open; come back when it closes.
  const hidden = open || searchOpen || menuOpen || checkoutOpen;

  useEffect(() => {
    const force = new URLSearchParams(window.location.search).has('install');
    if (!force && (isStandalone() || platform === 'other' || blocked())) return undefined;
    const t = window.setTimeout(() => setShow(true), DELAY_MS);
    return () => window.clearTimeout(t);
  }, [platform]);

  useEffect(() => {
    const done = () => {
      write({ installed: true });
      setShow(false);
    };
    window.addEventListener('appinstalled', done);
    return () => window.removeEventListener('appinstalled', done);
  }, []);

  const close = () => {
    setLeaving(true);
    window.setTimeout(() => {
      setShow(false);
      setLeaving(false);
    }, 280);
  };

  const later = () => {
    snooze();
    close();
  };

  // Escape dismisses the card, but only when no panel is open (there, Escape belongs to the panel).
  useEffect(() => {
    if (!show || hidden) return undefined;
    const onKey = e => e.key === 'Escape' && later();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [show, hidden]);

  const onInstall = async () => {
    if (canInstall) {
      const outcome = await install();
      if (outcome === 'accepted') write({ installed: true });
      else snooze();
      close();
      return;
    }
    setSteps(true);
  };

  if (!show) return null;

  return (
    <div
      className={`inst${leaving ? ' leaving' : ''}${hidden ? ' hidden' : ''}`}
      role="dialog"
      aria-modal="false"
      aria-labelledby="inst-title"
    >
      <div className="inst-top">
        <img className="inst-icon" src="/icons/icon-192-v3.png" alt="" width="44" height="44" />
        <div className="inst-copy">
          <p className="inst-title" id="inst-title">
            Install the emmvee app
          </p>
          {!steps && <p className="inst-text">Opens in one tap from your home screen, full screen, even on a weak connection.</p>}
        </div>
        <button className="inst-x" onClick={later} aria-label="Close">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>

      {steps ? (
        <>
          <ol className="inst-steps">
            {STEPS[platform].map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
          <div className="inst-actions">
            {canInstall ? (
              <button className="inst-go" onClick={onInstall}>
                Install now
              </button>
            ) : (
              <button className="inst-go" onClick={later}>
                Got it
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="inst-actions">
          <button className="inst-later" onClick={later}>
            Not now
          </button>
          <button className="inst-go" onClick={onInstall}>
            Install
          </button>
        </div>
      )}
    </div>
  );
}
