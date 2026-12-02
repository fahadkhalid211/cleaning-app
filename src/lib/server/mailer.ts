import 'server-only';
import nodemailer, { type Transporter } from 'nodemailer';
import { BRAND } from '@/lib/config';

// Outgoing email over SMTP (e.g. a Hostinger mailbox).
// Configure with SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and optionally MAIL_FROM.
// When SMTP is not configured, emails are written to the server log instead,
// so password resets can still be tested locally.

let transporter: Transporter | null | undefined;

function getTransporter(): Transporter | null {
  if (transporter !== undefined) return transporter;
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    transporter = null;
    return null;
  }
  const port = Number(SMTP_PORT) || 465;
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  return transporter;
}

export function isMailConfigured() {
  return getTransporter() !== null;
}

export async function sendMail(msg: { to: string; subject: string; text: string; html: string }) {
  const t = getTransporter();
  if (!t) {
    console.warn(`[mail] SMTP not configured. Would have sent to ${msg.to}: ${msg.subject}\n${msg.text}`);
    return;
  }
  const from = process.env.MAIL_FROM || `${BRAND.name} <${process.env.SMTP_USER}>`;
  await t.sendMail({ from, to: msg.to, subject: msg.subject, text: msg.text, html: msg.html });
}
