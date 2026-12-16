import { useEffect, useState } from 'react';

/** Register the service worker (production builds only, so dev never serves stale files). */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* offline support is a bonus: the site works without it */
    });
  });
}

// The browser fires this once, often before React mounts, so catch it at module load.
let deferred = null;
const listeners = new Set();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferred = e;
    listeners.forEach(fn => fn(true));
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    listeners.forEach(fn => fn(false));
  });
}

/** "Install the app" support: `canInstall` is true when the browser offers installation (Chrome, Edge, Android). */
export function useInstallPrompt() {
  const [canInstall, setCanInstall] = useState(Boolean(deferred));
  useEffect(() => {
    listeners.add(setCanInstall);
    return () => listeners.delete(setCanInstall);
  }, []);
  // Resolves to 'accepted', 'dismissed' or null (nothing to show).
  const install = async () => {
    if (!deferred) return null;
    deferred.prompt();
    const choice = await deferred.userChoice.catch(() => null);
    deferred = null;
    setCanInstall(false);
    return choice?.outcome || null;
  };
  return { canInstall, install };
}

/** True when the site is already running as the installed app. */
export const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true);

/**
 * Which install instructions fit this browser:
 * - 'inapp': Instagram, Facebook, TikTok... built-in browsers, which cannot install apps at all
 * - 'ios': iPhone/iPad (no install button exists there: Share, then Add to Home Screen)
 * - 'android': Android browsers (Chrome's own install prompt when it is ready, else its menu)
 * - 'other': desktop and anything else
 */
export function installPlatform() {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent || '';
  if (/FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|Snapchat|LinkedInApp|Line\/|; wv\)/i.test(ua)) return 'inapp';
  const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'other';
}
