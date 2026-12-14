import nodemailer from 'nodemailer';
import { EMAIL_ENABLED, SMTP } from './config.js';

const transport = EMAIL_ENABLED
  ? nodemailer.createTransport({
      host: SMTP.host,
      port: SMTP.port,
      secure: SMTP.port === 465,
      auth: SMTP.user ? { user: SMTP.user, pass: SMTP.pass } : undefined,
    })
  : null;

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/**
 * Sends the password reset link. With no email server configured, prints it in the
 * terminal instead, so the person running the app can pass it on.
 */
export async function sendResetEmail(to: string, name: string, link: string) {
  if (!transport) {
    console.log(`\n  Password reset requested for ${to}. Email isn't set up, so here is the link`);
    console.log(`  (valid for 1 hour): ${link}\n`);
    return;
  }
  await transport.sendMail({
    from: `PG23 Jersey Collection <${SMTP.from}>`,
    to,
    subject: 'Reset your PG23 Jersey Collection password',
    text: `Hi ${name},\n\nSomeone asked to reset the password for your PG23 Jersey Collection account. To choose a new password, open this link (it works once and expires in 1 hour):\n\n${link}\n\nIf you didn't ask for this, you can ignore this email. Your password won't change.\n`,
    html: `<div style="font-family:Segoe UI,Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#1d2536">
      <h2 style="margin:0 0 12px">Reset your password</h2>
      <p>Hi ${escape(name)},</p>
      <p>Someone asked to reset the password for your PG23 Jersey Collection account. Click the button to choose a new one. The link works once and expires in 1 hour.</p>
      <p style="margin:28px 0"><a href="${escape(link)}" style="background:#16b86a;color:#07090e;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:600">Choose a new password</a></p>
      <p style="color:#7d879c;font-size:13px">If you didn't ask for this, you can ignore this email. Your password won't change.</p>
    </div>`,
  });
}

/** Sends the link that confirms a new email address (to that new address). */
export async function sendEmailChangeEmail(to: string, name: string, link: string) {
  if (!transport) {
    console.log(`\n  Email change to ${to} requested. Email isn't set up, so here is the confirmation`);
    console.log(`  link (valid for 1 hour): ${link}\n`);
    return;
  }
  await transport.sendMail({
    from: `PG23 Jersey Collection <${SMTP.from}>`,
    to,
    subject: 'Confirm your new email for PG23 Jersey Collection',
    text: `Hi ${name},\n\nYou asked to use this address for your PG23 Jersey Collection account. To confirm, open this link (it works once and expires in 1 hour):\n\n${link}\n\nIf you didn't ask for this, you can ignore this email. Nothing will change.\n`,
    html: `<div style="font-family:Segoe UI,Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#1d2536">
      <h2 style="margin:0 0 12px">Confirm your new email</h2>
      <p>Hi ${escape(name)},</p>
      <p>You asked to use this address for your PG23 Jersey Collection account. Click the button to confirm. The link works once and expires in 1 hour.</p>
      <p style="margin:28px 0"><a href="${escape(link)}" style="background:#16b86a;color:#07090e;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:600">Confirm new email</a></p>
      <p style="color:#7d879c;font-size:13px">If you didn't ask for this, you can ignore this email. Nothing will change.</p>
    </div>`,
  });
}
