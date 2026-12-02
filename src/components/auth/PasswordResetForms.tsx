'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { CircleCheck, KeyRound, MailCheck } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { Alert, Button, TextField } from '@/components/ui';
import { useI18n } from '@/lib/i18n';

type Portal = 'customer' | 'cleaner' | 'admin';
const PORTALS: Portal[] = ['customer', 'cleaner', 'admin'];

const COPY = {
  en: {
    forgotTitle: 'Forgot your password?',
    forgotSub: "Enter the email you use to log in and we'll send you a link to choose a new password.",
    email: 'Email address',
    send: 'Send reset link',
    sentTitle: 'Check your email',
    sentText: (e: string) =>
      `If an account exists for ${e}, we've sent a link to reset your password. It works for 1 hour. Check your spam folder if you can't see it.`,
    backToLogin: 'Back to log in',
    resetTitle: 'Choose a new password',
    resetSub: 'Use at least 8 characters. You will be logged out on all your devices.',
    newPassword: 'New password',
    confirmPassword: 'Repeat new password',
    save: 'Save new password',
    mismatch: 'The two passwords do not match.',
    tooShort: 'Password must be at least 8 characters.',
    doneTitle: 'Password changed',
    doneText: 'Your new password is saved. You can now log in with it.',
    logIn: 'Log in',
    missingToken: 'This reset link is not valid. Please ask for a new one.',
    askAgain: 'Ask for a new link',
    enterEmail: 'Please enter your email address.',
    area: { customer: 'Customer account', cleaner: 'Cleaner area', admin: 'Admin area' },
  },
  cn: {
    forgotTitle: '忘记密码？',
    forgotSub: '请输入您登录所用的电子邮箱，我们会发送一个设置新密码的链接。',
    email: '电子邮箱',
    send: '发送重置链接',
    sentTitle: '请查收邮件',
    sentText: (e: string) => `如果 ${e} 已注册账户，我们已发送密码重置链接，1小时内有效。如未收到，请检查垃圾邮件文件夹。`,
    backToLogin: '返回登录',
    resetTitle: '设置新密码',
    resetSub: '至少8位字符。设置后，您的所有设备都将退出登录。',
    newPassword: '新密码',
    confirmPassword: '再次输入新密码',
    save: '保存新密码',
    mismatch: '两次输入的密码不一致。',
    tooShort: '密码至少需要8位字符。',
    doneTitle: '密码已修改',
    doneText: '新密码已保存，现在可以使用新密码登录。',
    logIn: '登录',
    missingToken: '该重置链接无效，请重新申请。',
    askAgain: '重新申请链接',
    enterEmail: '请输入您的电子邮箱。',
    area: { customer: '客户账户', cleaner: '保洁员入口', admin: '管理后台' },
  },
};

function useCopy() {
  const { locale, l } = useI18n();
  return { c: COPY[locale === 'cn' ? 'cn' : 'en'], locale, l };
}

function loginHref(portal: Portal, l: (p: string) => string) {
  return portal === 'customer' ? l('/login') : `/${portal}/login`;
}

function Shell({ icon: Icon, title, sub, children }: { icon: typeof KeyRound; title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-md rounded-[2rem] bg-white p-6 sm:p-9 shadow-pop">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-tint text-brand-strong">
        <Icon className="size-7" aria-hidden />
      </span>
      <h1 className="mt-5 text-3xl font-bold">{title}</h1>
      {sub && <p className="mt-2 text-lg text-muted">{sub}</p>}
      <div className="mt-7">{children}</div>
    </div>
  );
}

export function ForgotPasswordForm() {
  const params = useSearchParams();
  const { c, locale, l } = useCopy();
  const raw = params.get('portal') as Portal | null;
  const portal: Portal = raw && PORTALS.includes(raw) ? raw : 'customer';

  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim()) {
      setError(c.enterEmail);
      return;
    }
    setBusy(true);
    try {
      await api('/api/auth/forgot-password', { body: { email: email.trim(), portal, locale } });
      setSentTo(email.trim());
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <Shell icon={MailCheck} title={c.sentTitle}>
        <Alert tone="success">{c.sentText(sentTo)}</Alert>
        <Link href={loginHref(portal, l)} className="mt-6 inline-block font-semibold text-brand-strong underline underline-offset-4">
          {c.backToLogin}
        </Link>
      </Shell>
    );
  }

  return (
    <Shell icon={KeyRound} title={c.forgotTitle} sub={c.forgotSub}>
      <p className="-mt-3 mb-5 inline-block rounded-full bg-soft px-3 py-1 text-sm font-semibold text-muted">
        {c.area[portal]}
      </p>
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <TextField
          label={c.email}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          maxLength={254}
          autoFocus
        />
        <Button type="submit" size="lg" loading={busy} className="w-full">
          {c.send}
        </Button>
        <p className="text-center">
          <Link href={loginHref(portal, l)} className="font-semibold text-ink underline underline-offset-4">
            {c.backToLogin}
          </Link>
        </p>
      </form>
    </Shell>
  );
}

export function ResetPasswordForm() {
  const params = useSearchParams();
  const { c, l } = useCopy();
  const token = params.get('token') ?? '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [doneRole, setDoneRole] = useState<Portal | null>(null);

  if (!token) {
    return (
      <Shell icon={KeyRound} title={c.resetTitle}>
        <Alert tone="error">{c.missingToken}</Alert>
        <Link href={l('/forgot-password')} className="mt-6 inline-block font-semibold text-brand-strong underline underline-offset-4">
          {c.askAgain}
        </Link>
      </Shell>
    );
  }

  if (doneRole) {
    return (
      <Shell icon={CircleCheck} title={c.doneTitle} sub={c.doneText}>
        <Link
          href={loginHref(doneRole, l)}
          className="inline-flex min-h-14 w-full items-center justify-center rounded-full bg-ink px-8 text-lg font-semibold text-white hover:bg-black"
        >
          {c.logIn}
        </Link>
      </Shell>
    );
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError(c.tooShort);
    if (password !== confirm) return setError(c.mismatch);
    setBusy(true);
    try {
      const res = await api<{ role: Portal }>('/api/auth/reset-password', { body: { token, password } });
      setDoneRole(res.role);
    } catch (err) {
      setError((err as ApiError).message);
      setBusy(false);
    }
  }

  return (
    <Shell icon={KeyRound} title={c.resetTitle} sub={c.resetSub}>
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <TextField
          label={c.newPassword}
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus
        />
        <TextField
          label={c.confirmPassword}
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        <Button type="submit" size="lg" loading={busy} className="w-full">
          {c.save}
        </Button>
      </form>
    </Shell>
  );
}
