import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { BRAND } from '@/lib/config';
import { endAllSessionsFor, type Role } from './auth';
import { getDb } from './db';
import { HttpError } from './http';
import { sendMail } from './mailer';
import { hashPassword } from './passwords';

const TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL || BRAND.url).replace(/\/+$/, '');

/**
 * Emails a one-time reset link if an active account with this email exists on this portal.
 * Says nothing either way, so the form can't be used to find out who has an account.
 */
export async function requestPasswordReset(email: string, portal: Role, locale: 'en' | 'cn') {
  const db = getDb();
  const user = db
    .prepare('SELECT id, name, email, role, active FROM users WHERE email = ?')
    .get(email) as { id: number; name: string; email: string; role: Role; active: number } | undefined;
  if (!user || user.active !== 1 || user.role !== portal) return;

  const token = randomBytes(32).toString('base64url');
  db.prepare('DELETE FROM password_resets WHERE user_id = ? OR expires_at < ?').run(user.id, Date.now());
  db.prepare('INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(
    sha256(token),
    user.id,
    Date.now() + TOKEN_TTL_MS,
  );

  const link = `${appUrl()}/${locale}/reset-password?token=${token}`;
  const first = user.name.split(' ')[0] || user.name;
  const cn = locale === 'cn';
  const subject = cn ? `重置您的 ${BRAND.name} 密码` : `Reset your ${BRAND.name} password`;
  const text = cn
    ? `${first}，您好：\n\n我们收到了重置您 ${BRAND.name} 账户密码的请求。请在1小时内打开以下链接设置新密码：\n\n${link}\n\n如果不是您本人操作，请忽略此邮件，您的密码不会改变。\n\n${BRAND.name} · ${BRAND.phone}`
    : `Hi ${first},\n\nWe received a request to reset the password for your ${BRAND.name} account. Open this link within 1 hour to choose a new password:\n\n${link}\n\nIf you didn't ask for this, you can ignore this email and your password won't change.\n\n${BRAND.name} · ${BRAND.phone}`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#2f2f2f;max-width:520px">
<p>${cn ? `${escapeHtml(first)}，您好：` : `Hi ${escapeHtml(first)},`}</p>
<p>${cn ? `我们收到了重置您 ${BRAND.name} 账户密码的请求。请在1小时内点击下方按钮设置新密码。` : `We received a request to reset the password for your ${BRAND.name} account. The link below works for 1 hour.`}</p>
<p><a href="${link}" style="display:inline-block;background:#c94a24;color:#fff;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:999px">${cn ? '设置新密码' : 'Choose a new password'}</a></p>
<p style="color:#666;font-size:14px">${cn ? '如果不是您本人操作，请忽略此邮件，您的密码不会改变。' : "If you didn't ask for this, you can ignore this email and your password won't change."}</p>
<p style="color:#666;font-size:14px">${BRAND.name} · ${BRAND.phone}</p>
</div>`;

  await sendMail({ to: user.email, subject, text, html });
}

/** Sets a new password from a valid reset token and logs the account out everywhere. */
export function completePasswordReset(token: string, newPassword: string): Role {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT r.user_id, u.role FROM password_resets r JOIN users u ON u.id = r.user_id
        WHERE r.token_hash = ? AND r.expires_at > ? AND u.active = 1`,
    )
    .get(sha256(token), Date.now()) as { user_id: number; role: Role } | undefined;
  if (!row) throw new HttpError(400, 'This reset link has expired or was already used. Please ask for a new one.');

  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), row.user_id);
  db.prepare('DELETE FROM password_resets WHERE user_id = ?').run(row.user_id);
  endAllSessionsFor(row.user_id);
  return row.role;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
