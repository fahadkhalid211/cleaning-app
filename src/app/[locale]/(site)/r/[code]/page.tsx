import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { connection } from 'next/server';
import { BadgeCheck, CalendarCheck, Gift, ShieldCheck } from 'lucide-react';
import { formatMoneyShort } from '@/lib/config';
import { getDb } from '@/lib/server/db';
import { normalizeCode, resolveCode } from '@/lib/server/referrals';
import { ReferralClick } from '@/components/account/ReferralClick';
import { buttonClass } from '@/components/styles';

export const metadata: Metadata = {
  title: 'Money off your first clean',
  robots: { index: false, follow: false },
};

type Props = { params: Promise<{ locale: string; code: string }> };

// One sample code lets the page shell prerender; real codes render on request (the lookup is inside Suspense).
export function generateStaticParams() {
  return [{ code: 'WELCOME' }];
}

export default function ReferralLanding({ params }: Props) {
  return (
    <section className="bg-brand-tint/40 py-16 sm:py-24">
      <div className="mx-auto max-w-2xl px-4 sm:px-6">
        <Suspense fallback={<div className="h-96 rounded-[2rem] bg-white" />}>
          <Invite params={params} />
        </Suspense>
      </div>
    </section>
  );
}

async function Invite({ params }: Props) {
  const { locale: raw, code: rawCode } = await params;
  await connection();
  const locale = raw === 'cn' ? 'cn' : 'en';
  const cn = locale === 'cn';
  const code = normalizeCode(rawCode);
  const found = resolveCode(getDb(), code);
  const amount = formatMoneyShort(found?.discount ?? 0);
  const firstName = found?.referrer?.name.split(' ')[0];

  return (
    <div className="rounded-[2rem] bg-white p-7 sm:p-10 shadow-pop text-center">
      <span className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-brand-tint text-brand-strong">
        <Gift className="size-8" aria-hidden />
      </span>
      {found ? (
        <>
          <ReferralClick code={code!} />
          <h1 className="mt-6 text-4xl sm:text-5xl font-bold tracking-tight">
            {firstName
              ? cn ? `${firstName} 送您首次保洁立减 ${amount}` : `${firstName} gave you ${amount} off your first clean`
              : cn ? `首次保洁立减 ${amount}` : `${amount} off your first clean`}
          </h1>
          <p className="mt-4 text-lg text-muted">
            {cn
              ? '预约经过审核、有保险的伦敦保洁师，固定价格，预约前即可看到总价。'
              : 'Book a vetted, insured London cleaner at a fixed price. You see the total before you book.'}
          </p>
          <Link href={`/${locale}/book?ref=${code}`} className={buttonClass('primary', 'lg', 'mt-8 w-full sm:w-auto px-10')}>
            {cn ? `领取 ${amount} 优惠并预约` : `Claim ${amount} and book`}
          </Link>
          <p className="mt-3 text-sm text-muted">
            {cn ? `推荐码 ${code} 将自动使用` : `Code ${code} is applied for you`}
          </p>
        </>
      ) : (
        <>
          <h1 className="mt-6 text-3xl sm:text-4xl font-bold tracking-tight">
            {cn ? '该推荐链接无效' : "This referral link isn't valid"}
          </h1>
          <p className="mt-4 text-lg text-muted">
            {cn ? '链接可能输入有误。您仍可以直接预约保洁。' : 'It may have been copied wrongly. You can still book a clean.'}
          </p>
          <Link href={`/${locale}/book`} className={buttonClass('primary', 'lg', 'mt-8 px-10')}>
            {cn ? '预约保洁' : 'Book a clean'}
          </Link>
        </>
      )}
      <ul className="mt-10 grid gap-3 text-left sm:grid-cols-3">
        {[
          { icon: ShieldCheck, t: cn ? '审核并投保' : 'Vetted & insured' },
          { icon: BadgeCheck, t: cn ? '预约前显示固定总价' : 'Fixed price upfront' },
          { icon: CalendarCheck, t: cn ? '提前24小时免费改期' : 'Free changes up to 24h' },
        ].map(({ icon: Icon, t }) => (
          <li key={t} className="flex items-center gap-2 rounded-2xl bg-soft px-4 py-3 font-medium">
            <Icon className="size-5 shrink-0 text-brand-strong" aria-hidden /> {t}
          </li>
        ))}
      </ul>
      {found && (
        <p className="mt-6 text-xs text-muted">
          {cn
            ? '仅限新客户首次预约使用，每个地址限用一次。'
            : 'For new customers’ first booking only. One referral discount per household.'}
        </p>
      )}
    </div>
  );
}
