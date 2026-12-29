'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CheckCircle2, MessageCircle, RotateCcw, Send, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import { LogoMark } from '@/components/site/Logo';
import { buttonClass, cx } from '@/components/styles';
import { api, ApiError } from '@/lib/api';
import type { ChatEvent, ChatItem, ChatProposal, ChatState } from '@/lib/chat-types';
import { BRAND, formatMoney } from '@/lib/config';
import { useI18n } from '@/lib/i18n';

const COPY = {
  en: {
    open: 'Book by chat', title: 'Booking assistant', sub: 'AI assistant · replies in seconds', close: 'Close', restart: 'New chat',
    rate: 'Was this chat helpful?', good: 'Yes, satisfied', bad: 'No, not satisfied', thanks: 'Thanks for the feedback',
    hello: "Hi! I can book your clean right here. What needs cleaning, and where's home?",
    starters: ['Book a regular clean', 'How much is a deep clean?', 'End of tenancy clean'],
    placeholder: 'Type your message', send: 'Send', typing: 'Typing', failed: 'That did not go through. Please try again.',
    summary: 'Check your booking', total: 'Total', deposit: 'Deposit to pay now', later: 'Pay after your clean',
    confirm: 'Confirm booking', booked: 'Booked', ref: 'Reference', pay: 'Pay with PayPal', view: 'View my bookings',
    create: 'Create account', login: 'Log in', name: 'Full name', email: 'Email', phone: 'Phone', password: 'Password (8+ characters)',
    createConfirm: 'Create account and book', loginConfirm: 'Log in and book', privacy: 'Your password goes straight to Hoodie, not to the assistant.',
  },
  cn: {
    open: '聊天预约', title: '预约助手', sub: 'AI 助手 · 几秒回复', close: '关闭', restart: '新对话',
    rate: '这次对话对您有帮助吗？', good: '满意', bad: '不满意', thanks: '感谢您的反馈',
    hello: '您好！我可以直接在这里帮您预约保洁。请问需要打扫什么样的房子？',
    starters: ['预约日常保洁', '深度保洁多少钱？', '退租保洁'],
    placeholder: '输入消息', send: '发送', typing: '正在输入', failed: '发送失败，请重试。',
    summary: '请核对预约信息', total: '总价', deposit: '现在支付订金', later: '服务完成后付款',
    confirm: '确认预约', booked: '预约成功', ref: '预约编号', pay: '使用 PayPal 支付', view: '查看我的预约',
    create: '注册账户', login: '登录', name: '姓名', email: '邮箱', phone: '电话', password: '密码（至少8位）',
    createConfirm: '注册并预约', loginConfirm: '登录并预约', privacy: '密码直接发送给 Hoodie，不会经过 AI 助手。',
  },
};
type Copy = (typeof COPY)['en'];

const input = 'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base focus:border-ink';

export function ChatWidget() {
  const { locale, l } = useI18n();
  const c = COPY[locale === 'cn' ? 'cn' : 'en'];
  const [state, setState] = useState<ChatState | null>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [streaming, setStreaming] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const logRef = useRef<HTMLDivElement>(null);

  const load = () => api<ChatState>('/api/chat').then(setState, () => {});
  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [state?.items.length, streaming, open, busy]);

  if (!state?.enabled) return null;

  const add = (...items: ChatItem[]) => setState((s) => (s ? { ...s, items: [...s.items, ...items] } : s));

  async function send(message: string) {
    message = message.trim();
    if (!message || busy) return;
    setBusy(true);
    setError(null);
    setText('');
    add({ type: 'user', text: message });
    let said = '';
    const flush = () => {
      if (said) add({ type: 'assistant', text: said });
      said = '';
      setStreaming('');
    };
    const handle = (line: string) => {
      if (!line) return;
      const e = JSON.parse(line) as ChatEvent;
      if (e.t === 'delta') setStreaming((said += e.text));
      else if (e.t === 'item') {
        flush();
        add(e.item);
      } else setError(e.message);
    };
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, locale }),
      });
      if (!res.ok || !res.body) throw new ApiError(res.status, ((await res.json().catch(() => ({}))) as { error?: string }).error ?? c.failed);
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        const lines = (buffer + value).split('\n');
        buffer = lines.pop()!;
        lines.forEach(handle);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : c.failed);
      setText(message);
    } finally {
      flush();
      setBusy(false);
    }
  }

  async function rate(good: boolean) {
    setState((s) => (s ? { ...s, rating: good } : s));
    await api('/api/chat/feedback', { body: { good } }).catch(() => setState((s) => (s ? { ...s, rating: null } : s)));
  }

  async function restart() {
    if (busy) return;
    await api('/api/chat', { method: 'DELETE' }).catch(() => {});
    setError(null);
    load();
  }

  // Only the newest summary card can still be confirmed.
  const lastProposal = state.items.findLastIndex((i) => i.type === 'proposal');
  const lastBooked = state.items.findLastIndex((i) => i.type === 'booked');

  // Ask once there is something to judge: a booking, or a few replies (so people who give up can say so too).
  const askRating = lastBooked >= 0 || state.items.filter((i) => i.type === 'assistant').length >= 2;

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={buttonClass('dark', 'md', 'fixed bottom-4 right-4 z-50 shadow-pop')}>
        <MessageCircle className="size-5 text-brand" aria-hidden />
        {c.open}
      </button>
    );
  }

  return (
    <section
      role="dialog"
      aria-label={c.title}
      onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
      className="fixed inset-0 z-50 flex flex-col bg-page sm:inset-auto sm:bottom-4 sm:right-4 sm:h-[min(680px,calc(100dvh-2rem))] sm:w-[400px] sm:rounded-3xl sm:border sm:border-line sm:shadow-pop"
    >
      <header className="flex items-center gap-3 border-b border-line bg-white px-4 py-3 sm:rounded-t-3xl">
        <LogoMark size={36} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-tight">{c.title}</p>
          <p className="text-xs text-muted">{c.sub}</p>
        </div>
        <button type="button" onClick={restart} disabled={busy} aria-label={c.restart} title={c.restart} className="rounded-full p-2 hover:bg-soft">
          <RotateCcw className="size-5" aria-hidden />
        </button>
        <button type="button" onClick={() => setOpen(false)} aria-label={c.close} className="rounded-full p-2 hover:bg-soft">
          <X className="size-5" aria-hidden />
        </button>
      </header>

      <div ref={logRef} aria-live="polite" className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-[0.95rem]">
        <Bubble from="assistant">{c.hello}</Bubble>
        {state.items.length === 0 && (
          <div className="flex flex-wrap gap-2">
            {c.starters.map((s) => (
              <button key={s} type="button" onClick={() => send(s)} className="rounded-full border border-line bg-white px-3.5 py-2 text-sm font-medium hover:border-ink">
                {s}
              </button>
            ))}
          </div>
        )}
        {state.items.map((item, i) => {
          if (item.type === 'user' || item.type === 'assistant') {
            return (
              <Bubble key={i} from={item.type}>
                {item.text}
              </Bubble>
            );
          }
          if (item.type === 'proposal') {
            return (
              <Summary
                key={i}
                c={c}
                locale={locale}
                proposal={item.proposal}
                active={i === lastProposal && i > lastBooked}
                signedIn={state.signedIn}
                onSignedIn={() => setState((s) => (s ? { ...s, signedIn: true } : s))}
                onResult={(items) => add(...items)}
              />
            );
          }
          if (item.type === 'booked') {
            return (
              <div key={i} className="rounded-2xl border-2 border-success/40 bg-success-soft p-4">
                <p className="flex items-center gap-2 font-semibold text-success">
                  <CheckCircle2 className="size-5" aria-hidden />
                  {c.booked}
                </p>
                <p className="mt-1">
                  {c.ref} <strong>{item.ref}</strong> · {c.total} {formatMoney(item.total)}
                </p>
                {item.checkoutUrl && (
                  <a href={item.checkoutUrl} className={buttonClass('primary', 'md', 'mt-3 w-full')}>
                    {c.pay} · {formatMoney(item.deposit)}
                  </a>
                )}
                <Link href={l('/account')} className="mt-2 inline-block text-sm font-semibold text-brand-strong underline">
                  {c.view}
                </Link>
              </div>
            );
          }
          return (
            <a key={i} href={item.checkoutUrl} className={buttonClass('primary', 'md', 'w-full')}>
              {c.pay} · {formatMoney(item.amount)} ({item.ref})
            </a>
          );
        })}
        {streaming && <Bubble from="assistant">{streaming}</Bubble>}
        {busy && !streaming && <p className="animate-pulse text-sm text-muted">{c.typing}…</p>}
        {askRating && !busy && (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-sm text-muted">
            <span>{state.rating === null ? c.rate : c.thanks}</span>
            {([true, false] as const).map((good) => (
              <button
                key={String(good)}
                type="button"
                onClick={() => rate(good)}
                aria-label={good ? c.good : c.bad}
                title={good ? c.good : c.bad}
                aria-pressed={state.rating === good}
                className={cx('rounded-full border p-2', state.rating === good ? 'border-forest bg-forest text-white' : 'border-line bg-white text-ink hover:border-ink')}
              >
                {good ? <ThumbsUp className="size-4" aria-hidden /> : <ThumbsDown className="size-4" aria-hidden />}
              </button>
            ))}
          </div>
        )}
        {error && (
          <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
            {error} ({BRAND.phone})
          </p>
        )}
      </div>

      <form
        className="flex gap-2 border-t border-line bg-white p-3 sm:rounded-b-3xl"
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
      >
        <input
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={1000}
          placeholder={c.placeholder}
          aria-label={c.placeholder}
          className={input}
        />
        <button type="submit" disabled={busy || !text.trim()} aria-label={c.send} className={buttonClass('primary', 'sm', 'px-3.5')}>
          <Send className="size-5" aria-hidden />
        </button>
      </form>
    </section>
  );
}

function Bubble({ from, children }: { from: 'user' | 'assistant'; children: string }) {
  return (
    <p
      className={cx(
        'w-fit max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5',
        from === 'user' ? 'ml-auto rounded-br-md bg-forest text-white' : 'rounded-bl-md border border-line bg-white',
      )}
    >
      {children}
    </p>
  );
}

function Summary(props: {
  c: Copy;
  locale: string;
  proposal: ChatProposal;
  active: boolean;
  signedIn: boolean;
  onSignedIn: () => void;
  onResult: (items: ChatItem[]) => void;
}) {
  const { c, proposal, active, signedIn } = props;
  const [mode, setMode] = useState<'create' | 'login'>('create');
  const [form, setForm] = useState({ ...proposal.contact, password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (!signedIn) {
        if (mode === 'create') await api('/api/auth/register', { body: form });
        else await api('/api/auth/login', { body: { portal: 'customer', email: form.email, password: form.password } });
        props.onSignedIn();
      }
      const res = await fetch('/api/chat/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proposalId: proposal.id, locale: props.locale }),
      });
      const data = (await res.json()) as { items?: ChatItem[]; error?: string };
      if (data.items) props.onResult(data.items);
      else setError(data.error ?? c.failed);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : c.failed);
    } finally {
      setBusy(false);
    }
  }

  const field = (key: keyof typeof form, label: string, type: string, autoComplete: string) => (
    <input
      required
      type={type}
      autoComplete={autoComplete}
      placeholder={label}
      aria-label={label}
      value={form[key]}
      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      className={input}
    />
  );

  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <p className="font-semibold">{c.summary}</p>
      <dl className="mt-2 space-y-1 text-sm">
        {proposal.lines.map((row) => (
          <div key={row.label} className="flex justify-between gap-3">
            <dt className="text-muted">{row.label}</dt>
            <dd className="text-right font-medium">{row.value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 flex justify-between border-t border-line pt-2 text-lg font-bold">
        <span>{c.total}</span>
        <span>{formatMoney(proposal.total)}</span>
      </div>
      <p className="text-sm text-muted">{proposal.paymentsEnabled ? `${c.deposit}: ${formatMoney(proposal.deposit)}` : c.later}</p>

      {active && (
        <form onSubmit={confirm} className="mt-3 space-y-2">
          {!signedIn && (
            <>
              <div className="flex gap-2 text-sm font-semibold">
                {(['create', 'login'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={mode === m}
                    onClick={() => setMode(m)}
                    className={cx('rounded-full px-3 py-1.5', mode === m ? 'bg-forest text-white' : 'bg-soft')}
                  >
                    {c[m]}
                  </button>
                ))}
              </div>
              {mode === 'create' && field('name', c.name, 'text', 'name')}
              {field('email', c.email, 'email', 'email')}
              {mode === 'create' && field('phone', c.phone, 'tel', 'tel')}
              {field('password', c.password, 'password', mode === 'create' ? 'new-password' : 'current-password')}
              <p className="text-xs text-muted">{c.privacy}</p>
            </>
          )}
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy} className={buttonClass('primary', 'md', 'w-full')}>
            {busy ? '…' : signedIn ? c.confirm : mode === 'create' ? c.createConfirm : c.loginConfirm}
          </button>
        </form>
      )}
    </div>
  );
}
