import type { Metadata } from 'next';
import { Check, Gift, Send, Sparkles, UserPlus } from 'lucide-react';
import { BRAND, formatMoneyShort, REFERRAL } from '@/lib/config';
import { ReferralCta } from '@/components/account/ReferralCta';

type Props = { params: Promise<{ locale: string }> };

const give = formatMoneyShort(REFERRAL.friendDiscount);
const get = formatMoneyShort(REFERRAL.referrerReward);

const COPY = {
  en: {
    metaTitle: `Refer a Friend: Give ${give}, Get ${get}`,
    metaDesc: `Share your ${BRAND.name} link. Friends get ${give} off their first clean, and you get ${get} credit once it is done.`,
    badge: 'Refer a friend',
    title: `Give ${give},`,
    titleHighlight: `get ${get}`,
    sub: `Share your link. Your friend gets ${give} off their first clean, and you get ${get} credit once it's done.`,
    howTitle: 'How it works',
    steps: [
      { t: 'Get your link', d: 'Create a free account or log in. Your personal link is on your account page. You don’t need to have booked with us first.' },
      { t: 'Share it', d: `Send it by WhatsApp or email. Your friend sees ${give} off as soon as they open it.` },
      { t: `Earn ${get}`, d: `When their first clean is completed, ${get} credit is added to your account and comes off your next booking automatically.` },
    ],
    termsTitle: 'The small print',
    terms: [
      'For new customers’ first booking only.',
      'One referral discount per household. You can’t refer yourself.',
      `You can earn up to ${REFERRAL.monthlyRewardCap} rewards a month.`,
      'Credit can be used on cleaning bookings. It can’t be exchanged for cash.',
    ],
  },
  cn: {
    metaTitle: `推荐好友：送 ${give}，得 ${get}`,
    metaDesc: `分享您的 ${BRAND.name} 链接。好友首次保洁立减 ${give}，完成后您获得 ${get} 账户余额。`,
    badge: '推荐好友',
    title: `送好友 ${give}，`,
    titleHighlight: `您也得 ${get}`,
    sub: `分享您的专属链接。好友首次保洁立减 ${give}，保洁完成后您将获得 ${get} 账户余额。`,
    howTitle: '如何参与',
    steps: [
      { t: '获取链接', d: '免费注册或登录，专属链接就在您的账户页面。无需先预约保洁。' },
      { t: '分享给好友', d: `通过 WhatsApp 或邮件发送。好友打开链接即可看到 ${give} 优惠。` },
      { t: `获得 ${get}`, d: `好友首次保洁完成后，${get} 余额将存入您的账户，下次预约自动抵扣。` },
    ],
    termsTitle: '活动细则',
    terms: [
      '仅限新客户首次预约使用。',
      '每个住址限用一次推荐优惠，不可推荐自己。',
      `每月最多可获得 ${REFERRAL.monthlyRewardCap} 次奖励。`,
      '余额可用于保洁预约，不可兑换现金。',
    ],
  },
};

const pick = (locale: string) => (locale === 'cn' ? COPY.cn : COPY.en);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const c = pick(locale);
  return {
    title: c.metaTitle,
    description: c.metaDesc,
    alternates: {
      canonical: `${BRAND.url}/${locale === 'cn' ? 'cn' : 'en'}/refer`,
      languages: { en: `${BRAND.url}/en/refer`, zh: `${BRAND.url}/cn/refer`, 'zh-CN': `${BRAND.url}/cn/refer` },
    },
  };
}

export default async function ReferPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw === 'cn' ? 'cn' : 'en';
  const c = pick(locale);
  const look = [
    { icon: UserPlus, tone: 'bg-cream' },
    { icon: Send, tone: 'bg-sky' },
    { icon: Sparkles, tone: 'bg-brand-tint' },
  ];

  return (
    <>
      <section className="bg-[radial-gradient(60%_60%_at_50%_0%,var(--color-brand-tint),transparent)] px-4 pt-16 pb-20 sm:pt-24 text-center">
        <p className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 font-semibold ring-1 ring-line">
          <Gift className="size-4 text-brand-strong" aria-hidden /> {c.badge}
        </p>
        <h1 className="mx-auto mt-6 max-w-4xl text-5xl sm:text-7xl">
          {c.title}{' '}
          <span className="inline-block -rotate-2 rounded-2xl border-[3px] border-ink bg-brand px-3 pb-1 shadow-[0_6px_0_var(--color-ink)]">
            {c.titleHighlight}
          </span>
        </h1>
        <p className="mx-auto mt-8 max-w-xl text-lg sm:text-xl text-muted">{c.sub}</p>
        <ReferralCta locale={locale} />
      </section>

      <section className="mx-auto max-w-6xl px-4 sm:px-6 pb-20">
        <h2 className="text-center text-4xl sm:text-5xl">{c.howTitle}</h2>
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {c.steps.map((step, n) => {
            const { icon: Icon, tone } = look[n];
            return (
              <li key={step.t} className={`rounded-[32px] p-7 ${tone}`}>
                <span className="flex size-12 items-center justify-center rounded-2xl bg-white">
                  <Icon className="size-6" aria-hidden />
                </span>
                <h3 className="mt-8 text-2xl">
                  {n + 1}. {step.t}
                </h3>
                <p className="mt-2 text-muted">{step.d}</p>
              </li>
            );
          })}
        </ol>

        <div className="mx-auto mt-14 max-w-3xl rounded-[32px] bg-white p-7 sm:p-9 ring-1 ring-line">
          <h2 className="text-2xl">{c.termsTitle}</h2>
          <ul className="mt-4 space-y-2.5 text-muted">
            {c.terms.map((term) => (
              <li key={term} className="flex gap-3">
                <Check className="mt-1 size-4 shrink-0 text-brand-strong" aria-hidden /> {term}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
