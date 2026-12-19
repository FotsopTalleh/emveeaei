import nodemailer from 'nodemailer';

/**
 * Email to the business inbox (completed-delivery receipts).
 * Off when SMTP_HOST is not set: sends then resolve to 'off' and the caller retries later.
 * Gmail: SMTP_HOST=smtp.gmail.com, SMTP_PORT=465, SMTP_USER=<the Gmail address>, SMTP_PASS=<an app password>.
 */
export function makeMail(env) {
  const to = env.BUSINESS_EMAIL || 'emmveeaei@gmail.com';
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) return { enabled: false, to, send: async () => 'off' };
  const port = Number(env.SMTP_PORT || 465);
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    connectionTimeout: 15_000,
    socketTimeout: 20_000
  });
  const from = env.MAIL_FROM || `Falcon Deliveries <${env.SMTP_USER}>`;
  return {
    enabled: true,
    to,
    // `to` defaults to the business inbox.
    async send({ subject, text, html, to: dest }) {
      await transport.sendMail({ from, to: dest || to, subject, text, html, disableFileAccess: true, disableUrlAccess: true });
      return 'sent';
    }
  };
}
