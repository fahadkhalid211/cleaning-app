'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Gift, Mail, MessageCircle } from 'lucide-react';
import { api } from '@/lib/api';
import { BRAND, formatMoney, formatMoneyShort } from '@/lib/config';
import { formatDateLong } from '@/lib/dates';
import { Badge, Card } from '@/components/ui';

interface Summary {
  code: string;
  clicks: number;
  balance: number;
  earned: number;
  friendDiscount: number;
  referrerReward: number;
  friends: { name: string; status: 'pending' | 'rewarded' | 'void'; joinedAt: string; rewardedAt: string | null }[];
}

/**
 * "Give £10, get £10" card, on the customer account page and the cleaner dashboard.
 * Customers earn booking credit; cleaners (`cleaner`) earn money the office pays them.
 */
export function ReferralCard({ locale, cleaner = false }: { locale: string; cleaner?: boolean }) {
  const [s, setS] = useState<Summary | null>(null);
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState(BRAND.url);
  const cn = locale === 'cn';
  const cardRef = useRef<HTMLDivElement>(null);

  // The card loads after the page, so follow /account#refer links once it is there.
  useEffect(() => {
    if (s && window.location.hash === '#refer') cardRef.current?.scrollIntoView({ block: 'start' });
  }, [s]);

  useEffect(() => {
    api<Summary>(cleaner ? '/api/cleaner/referrals' : '/api/referrals/me').then(
      (r) => {
        setOrigin(window.location.origin);
        setS(r);
      },
      () => {},
    );
  }, [cleaner]);
  if (!s) return null;

  const link = `${origin}/${locale}/r/${s.code}`;
  const give = formatMoneyShort(s.friendDiscount);
  const get = formatMoneyShort(s.referrerReward);
  const message = cleaner
    ? `I clean with ${BRAND.name}. Get ${give} off your first clean with my link: ${link}`
    : cn
    ? `我在用 ${BRAND.name} 预约上门保洁，用我的链接首次保洁立减 ${give}：${link}`
    : `I use ${BRAND.name} for my cleaning. Get ${give} off your first clean with my link: ${link}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* the link is visible to copy by hand */
    }
  }

  const statusLabel = (st: Summary['friends'][number]['status']) =>
    st === 'rewarded'
      ? cn ? `已获得 ${get}` : `You earned ${get}`
      : st === 'pending'
        ? cn ? '等待首次保洁完成' : 'Waiting for their first clean'
        : cn ? '不符合奖励条件' : 'Not eligible';

  return (
    <Card id="refer" ref={cardRef} className="mt-12 scroll-mt-24 overflow-hidden">
      <div className="bg-brand-tint p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white text-brand-strong">
            <Gift className="size-6" aria-hidden />
          </span>
          <div>
            <h2 className="text-2xl font-bold text-ink">{cn ? `送好友 ${give}，您也得 ${get}` : `Give ${give}, get ${get}`}</h2>
            <p className="mt-1 text-muted">
              {cn
                ? `好友通过您的链接预约，首次保洁立减 ${give}。首次保洁完成后，您将获得 ${get} 账户余额，下次预约自动抵扣。`
                : cleaner
                  ? `Friends get ${give} off their first clean with your link. Once their first clean is done, you earn ${get}, paid to you by the office.`
                  : `Friends get ${give} off their first clean with your link. Once their first clean is done, you get ${get} credit, taken off your next booking automatically.`}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <div className="flex min-h-12 flex-1 items-center overflow-hidden rounded-full border-2 border-line bg-white px-4">
            <span className="truncate font-medium" title={link}>
              {link.replace(/^https?:\/\//, '')}
            </span>
          </div>
          <button
            type="button"
            onClick={copy}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-ink px-6 font-semibold text-white hover:bg-black"
          >
            {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {copied ? (cn ? '已复制' : 'Copied') : cn ? '复制链接' : 'Copy link'}
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">
            {cn ? '您的推荐码：' : 'Your code:'} <strong className="tracking-wide text-ink">{s.code}</strong>
          </span>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 font-semibold ring-1 ring-line hover:ring-ink/40"
          >
            <MessageCircle className="size-4" aria-hidden /> WhatsApp
          </a>
          <a
            href={`mailto:?subject=${encodeURIComponent(cn ? `${give} 保洁优惠` : `${give} off your first clean`)}&body=${encodeURIComponent(message)}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 font-semibold ring-1 ring-line hover:ring-ink/40"
          >
            <Mail className="size-4" aria-hidden /> {cn ? '邮件' : 'Email'}
          </a>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-px border-t border-line bg-line text-center sm:grid-cols-4">
        {[
          { label: cn ? '链接点击' : 'Link clicks', value: String(s.clicks) },
          { label: cn ? '推荐好友' : 'Friends joined', value: String(s.friends.length) },
          { label: cleaner ? 'Waiting to be paid' : cn ? '可用余额' : 'Credit to use', value: formatMoney(s.balance) },
          { label: cn ? '累计获得' : 'Earned so far', value: formatMoney(s.earned) },
        ].map((x) => (
          <div key={x.label} className="bg-white p-4">
            <p className="text-2xl font-semibold tabular-nums">{x.value}</p>
            <p className="text-sm text-muted">{x.label}</p>
          </div>
        ))}
      </div>

      {s.friends.length > 0 && (
        <ul className="divide-y divide-line border-t border-line">
          {s.friends.map((f, i) => (
            <li key={i} className="flex flex-wrap items-center justify-between gap-2 px-6 py-3">
              <span>
                <span className="font-semibold">{f.name}</span>
                <span className="text-sm text-muted"> · {formatDateLong(f.joinedAt.slice(0, 10))}</span>
              </span>
              <Badge tone={f.status === 'rewarded' ? 'success' : f.status === 'pending' ? 'warn' : 'neutral'}>{statusLabel(f.status)}</Badge>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
