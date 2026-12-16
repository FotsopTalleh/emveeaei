import webpush from 'web-push';

/** Web push to riders (new jobs) and customers (rider replies). Off when no VAPID keys are set. */
export function makePush({ publicKey, privateKey, subject }) {
  if (!publicKey || !privateKey) return { enabled: false, publicKey: '', send: async () => 'off' };
  webpush.setVapidDetails(subject, publicKey, privateKey);
  return {
    enabled: true,
    publicKey,
    // Resolves to 'sent', 'gone' (subscription no longer valid: forget it), 'none' or 'error'.
    async send(subscriptionJson, payload) {
      if (!subscriptionJson) return 'none';
      try {
        await webpush.sendNotification(JSON.parse(subscriptionJson), JSON.stringify(payload), { TTL: 3600, urgency: 'high' });
        return 'sent';
      } catch (e) {
        return e.statusCode === 404 || e.statusCode === 410 ? 'gone' : 'error';
      }
    }
  };
}
