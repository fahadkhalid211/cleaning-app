// Copy for the single-service landing pages (/[locale]/services/[slug]).
// Prices and minimum hours are NOT written here: they come live from the
// catalogue so the admin's price edits show up straight away.

import type { Locale } from './types';
import type { ServiceId } from '@/lib/service-slugs';

export interface ServicePageCopy {
  metaTitle: string;
  metaDesc: string;
  tagline: string;
  points: string[];
  included: string[];
  idealFor: string[];
  hoursGuide: { size: string; hours: string }[];
  faqs: { q: string; a: string }[];
}

export interface ServicePageUi {
  rating: string;
  fromPerHour: (price: string) => string;
  minHours: (h: number) => string;
  bookCta: string;
  callCta: string;
  loveTitle: string;
  love: { title: string; text: string }[];
  otherTitle: string;
  includedTitle: string;
  includedSub: string;
  idealForTitle: string;
  hoursTitle: string;
  hoursSub: string;
  priceTitle: string;
  priceText: (price: string, hours: number) => string;
  howTitle: string;
  howSteps: string[];
  reviewsTitle: string;
  faqTitle: string;
  ctaTitle: string;
  ctaSub: string;
  extrasTitle: string;
  breadcrumbHome: string;
  breadcrumbServices: string;
}

const EN_UI: ServicePageUi = {
  rating: 'Loved by London families',
  fromPerHour: (p) => `From ${p}/hr`,
  minHours: (h) => `Minimum ${h} hours`,
  bookCta: 'Book now',
  callCta: 'Call us',
  loveTitle: "You're going to love us",
  love: [
    { title: 'Vetted & insured', text: 'Every cleaner is interviewed in person, reference-checked and insured in your home.' },
    { title: 'Flexible', text: 'Move or cancel for free up to 24 hours before your clean, right from your account.' },
    { title: 'Pay after the clean', text: 'No card needed to book. You see the full price first and pay once the job is done.' },
  ],
  otherTitle: 'Looking for something different?',
  includedTitle: "What's included",
  includedSub: 'Our cleaners follow the same checklist every visit, so you always know what you are getting.',
  idealForTitle: 'Ideal for',
  hoursTitle: 'How many hours do I need?',
  hoursSub: 'A rough guide. When you book, we work out the time from your rooms and show it before you confirm.',
  priceTitle: 'How much does it cost?',
  priceText: (p, h) =>
    `Prices start from ${p} per hour, with a minimum of ${h} hours. Your exact total is shown before you book, with no hidden fees, and you pay after the clean.`,
  howTitle: 'How to book',
  howSteps: [
    'Tell us how many bedrooms, bathrooms and other rooms you have.',
    'Add any extras, like inside the oven or fridge.',
    'Pick a day and a start time that suits you.',
    'Enter your address and confirm. No card needed.',
  ],
  reviewsTitle: 'What our customers say',
  faqTitle: 'Frequently asked questions',
  ctaTitle: 'Ready when you are',
  ctaSub: 'See your exact price in under a minute.',
  extrasTitle: 'Popular extras',
  breadcrumbHome: 'Home',
  breadcrumbServices: 'Services',
};

const CN_UI: ServicePageUi = {
  rating: '深受伦敦家庭喜爱',
  fromPerHour: (p) => `${p}/小时起`,
  minHours: (h) => `最少 ${h} 小时`,
  bookCta: '立即预订',
  callCta: '致电我们',
  loveTitle: '选择我们的理由',
  love: [
    { title: '严格背调 · 全额投保', text: '每位保洁师均经过面试与背景核查，上门服务期间全程投保。' },
    { title: '灵活改约', text: '保洁开始前24小时以上，可在账户中免费改期或取消。' },
    { title: '完成后再付款', text: '预约无需银行卡，先看到完整价格，服务完成后再付款。' },
  ],
  otherTitle: '想看看其他服务？',
  includedTitle: '服务包含',
  includedSub: '保洁师每次上门都按同一份清单执行，服务内容清清楚楚。',
  idealForTitle: '适合人群',
  hoursTitle: '我需要预约多少小时？',
  hoursSub: '以下为参考。预约时系统会根据房间数量计算所需时长，并在确认前展示给您。',
  priceTitle: '价格是多少？',
  priceText: (p, h) => `每小时 ${p} 起，最少 ${h} 小时。预约前即可看到完整总价，无隐形费用，服务完成后再付款。`,
  howTitle: '如何预约',
  howSteps: ['告诉我们卧室、卫生间及其他房间的数量。', '按需添加增值项目，例如烤箱或冰箱内部清洁。', '选择合适的日期与开始时间。', '填写地址并确认预约，无需银行卡。'],
  reviewsTitle: '客户评价',
  faqTitle: '常见问题',
  ctaTitle: '随时为您服务',
  ctaSub: '1分钟内即可看到准确报价。',
  extrasTitle: '热门增值项目',
  breadcrumbHome: '首页',
  breadcrumbServices: '服务',
};

const EN: Record<ServiceId, ServicePageCopy> = {
  regular: {
    metaTitle: 'Regular Home Cleaning in London | Weekly & Fortnightly Cleaners',
    metaDesc: 'Book a vetted, insured regular cleaner in London. Weekly or fortnightly, fixed prices, and pay after the clean.',
    tagline: 'Keep your home fresh every week with a trusted, insured cleaner.',
    points: ['Weekly, fortnightly or one-off', 'The same cleaner where possible', 'Pay after the clean'],
    included: ['Dusting of reachable surfaces', 'Hoovering and mopping all floors', 'Kitchen worktops, hob, sink and outside of appliances', 'Bathroom, toilet, shower and mirrors', 'Bins emptied and beds made', 'Tidying of living areas'],
    idealFor: ['Busy families and professionals', 'Keeping on top of things between deep cleans', 'Flats and houses of any size'],
    hoursGuide: [
      { size: 'Studio or 1 bedroom', hours: '2.5 – 3 hours' },
      { size: '2 bedrooms', hours: '3 – 3.5 hours' },
      { size: '3 bedrooms', hours: '4 – 5 hours' },
      { size: '4+ bedrooms', hours: '5+ hours' },
    ],
    faqs: [
      { q: 'Will I get the same cleaner each time?', a: 'For regular bookings we send the same cleaner wherever possible, so they get to know your home.' },
      { q: 'How often should I book?', a: 'Most customers choose weekly or fortnightly. Weekly keeps dust from building up; fortnightly suits homes that stay fairly tidy.' },
      { q: 'Can I move or cancel a clean?', a: 'Yes. You can move or cancel for free up to 24 hours before the start time, from your account.' },
    ],
  },
  deep: {
    metaTitle: 'Deep Cleaning in London | Top-to-Bottom Home Clean',
    metaDesc: 'Book a deep clean in London: grout, limescale, skirting boards and behind furniture. Vetted cleaners, fixed price, pay after.',
    tagline: 'A top-to-bottom reset for the spots a regular clean does not reach.',
    points: ['Everything in a regular clean, and more', 'Limescale, grout and skirting boards', 'Great before guests or a new season'],
    included: ['Everything in a regular clean', 'Limescale and grout scrubbing in kitchen and bathrooms', 'Doors, frames and light switches wiped', 'Behind and under movable furniture', 'Skirting boards and radiators', 'Cobwebs and high corners'],
    idealFor: ['A spring or seasonal refresh', 'Homes that have not been cleaned for a while', 'Before starting regular cleaning'],
    hoursGuide: [
      { size: 'Studio or 1 bedroom', hours: '3.5 – 4.5 hours' },
      { size: '2 bedrooms', hours: '4.5 – 5.5 hours' },
      { size: '3 bedrooms', hours: '6 – 7 hours' },
      { size: '4+ bedrooms', hours: '7+ hours' },
    ],
    faqs: [
      { q: 'How is a deep clean different from a regular clean?', a: 'A deep clean covers everything in a regular clean plus the detailed jobs: grout, limescale, skirting boards, doors and behind furniture.' },
      { q: 'Should I add inside the oven or fridge?', a: 'They are optional extras, so you only pay for them if you need them. Add them when you book.' },
      { q: 'How often do I need a deep clean?', a: 'Most homes benefit from one every few months, or before starting a regular cleaning plan.' },
    ],
  },
  end_of_tenancy: {
    metaTitle: 'End of Tenancy Cleaning in London | Get Your Deposit Back',
    metaDesc: 'Landlord-standard end of tenancy cleaning in London, inside cupboards and appliances, with a 72-hour free re-clean. Pay after.',
    tagline: 'A landlord-standard clean of your empty property, so you can get your deposit back.',
    points: ['Inside cupboards, oven and appliances', '72-hour free re-clean', 'Fixed price before you book'],
    included: ['Inside all cupboards and drawers', 'Oven, hob and extractor degreased', 'Descaling of taps and shower screens', 'Inside windows and sills', 'Skirting boards, doors and switches', 'Floors hoovered and mopped throughout'],
    idealFor: ['Tenants moving out', 'Landlords between tenants', 'Estate agents preparing viewings'],
    hoursGuide: [
      { size: 'Studio or 1 bedroom', hours: '4.5 – 6 hours' },
      { size: '2 bedrooms', hours: '6 – 7.5 hours' },
      { size: '3 bedrooms', hours: '8 – 9 hours' },
      { size: '4+ bedrooms', hours: '9+ hours' },
    ],
    faqs: [
      { q: 'Does the property need to be empty?', a: 'Yes, an empty property lets the cleaner reach inside every cupboard and behind where furniture stood.' },
      { q: 'What if the agent finds something we missed?', a: 'Tell us within 72 hours and we will come back to re-clean those areas free of charge.' },
      { q: 'Is the oven included?', a: 'Yes. Oven, hob and extractor are part of every end of tenancy clean.' },
    ],
  },
  airbnb: {
    metaTitle: 'Airbnb Cleaning in London | Fast Guest Turnovers',
    metaDesc: 'Airbnb and short-let turnover cleaning in London: beds made, kitchen and bathrooms reset, left-behind items checked.',
    tagline: 'Fast, reliable changeovers so your place is guest-ready between every stay.',
    points: ['Beds made and bathrooms reset', 'Left-behind items and damage noted', 'Book around your check-out times'],
    included: ['Beds stripped and made with your linen', 'Kitchen reset and dishwasher emptied', 'Bathrooms cleaned and towels laid out', 'Floors hoovered and mopped', 'Left-behind items check', 'Any damage noted for you'],
    idealFor: ['Airbnb and short-let hosts', 'Serviced apartment owners', 'Holiday lets in London'],
    hoursGuide: [
      { size: 'Studio', hours: '2 hours' },
      { size: '1 bedroom', hours: '2 – 2.5 hours' },
      { size: '2 bedrooms', hours: '3 – 3.5 hours' },
      { size: '3+ bedrooms', hours: '4+ hours' },
    ],
    faqs: [
      { q: 'Do you provide bed linen?', a: 'We make the beds with the linen you provide. Leave clean sets in the property and we will use them.' },
      { q: 'How do cleaners get in?', a: 'Tell us your access method when booking, such as a key safe or smart lock, and add any codes in the notes.' },
      { q: 'Will you tell me about damage?', a: 'Yes. The cleaner notes any damage or missing items so you can follow up with your guest.' },
    ],
  },
  after_builders: {
    metaTitle: 'After Builders Cleaning in London | Post-Construction Clean',
    metaDesc: 'After builders cleaning in London: fine dust, paint flecks and plaster residue removed. Vetted cleaners, fixed price, pay after.',
    tagline: 'Gets rid of fine building dust, paint and plaster so you can enjoy your new space.',
    points: ['Fine dust removed from every surface', 'Paint and tape residue cleaned', 'Floors washed until haze-free'],
    included: ['Fine dust vacuumed from every surface', 'Paint, plaster and tape residue removed', 'Light fittings, vents and sockets dusted', 'Inside cupboards wiped', 'Windows and sills cleaned', 'Floors washed until haze-free'],
    idealFor: ['After a renovation or extension', 'New kitchens and bathrooms', 'Freshly decorated rooms'],
    hoursGuide: [
      { size: 'One room', hours: '4 hours' },
      { size: '1 – 2 bedrooms', hours: '5 – 7 hours' },
      { size: '3 bedrooms', hours: '8 – 9 hours' },
      { size: 'Whole house', hours: '9+ hours' },
    ],
    faqs: [
      { q: 'When should I book?', a: 'Once the builders have finished and removed their materials, so the dust has settled and nothing new is added.' },
      { q: 'Do you remove rubble or waste?', a: 'No. We clean surfaces and floors; large waste and rubble need to be cleared by your builder first.' },
      { q: 'Why does it take longer than a normal clean?', a: 'Building dust settles everywhere and often needs more than one pass, so we allow extra time.' },
    ],
  },
};

const CN: Record<ServiceId, ServicePageCopy> = {
  regular: {
    metaTitle: '伦敦日常家庭保洁 | 每周或隔周上门',
    metaDesc: '在伦敦预约经过背调、全额投保的日常保洁师。每周或隔周，固定价格，服务完成后付款。',
    tagline: '由值得信赖的保洁师每周为您保持家中清爽整洁。',
    points: ['每周、隔周或单次', '尽量安排同一位保洁师', '完成后再付款'],
    included: ['可触及表面除尘', '全屋地面吸尘与拖地', '厨房台面、灶台、水槽及电器外部', '卫生间、马桶、淋浴间与镜面', '清倒垃圾并整理床铺', '起居区域整理'],
    idealFor: ['忙碌的家庭与上班族', '两次大扫除之间的日常维护', '各种面积的公寓与住宅'],
    hoursGuide: [
      { size: '开间或一居室', hours: '2.5 – 3 小时' },
      { size: '两居室', hours: '3 – 3.5 小时' },
      { size: '三居室', hours: '4 – 5 小时' },
      { size: '四居室及以上', hours: '5 小时以上' },
    ],
    faqs: [
      { q: '每次都是同一位保洁师吗？', a: '定期预约时我们会尽量安排同一位保洁师，让对方熟悉您的家。' },
      { q: '多久预约一次合适？', a: '大多数客户选择每周或隔周。每周可避免积尘；隔周适合平时比较整洁的家庭。' },
      { q: '可以改期或取消吗？', a: '可以。开始时间前24小时以上，可在账户中免费改期或取消。' },
    ],
  },
  deep: {
    metaTitle: '伦敦深度保洁 | 全屋彻底大扫除',
    metaDesc: '在伦敦预约深度保洁：瓷砖缝、水垢、踢脚线及家具后方。保洁师经过背调，固定价格，完成后付款。',
    tagline: '全屋自上而下的彻底焕新，覆盖日常保洁顾及不到的角落。',
    points: ['包含日常保洁全部项目及更多', '水垢、瓷砖缝与踢脚线', '适合迎客或换季前'],
    included: ['包含日常保洁全部项目', '厨房与卫生间水垢及瓷砖缝刷洗', '门、门框与开关擦拭', '可移动家具后方及下方', '踢脚线与暖气片', '蛛网与高处角落'],
    idealFor: ['春季或换季大扫除', '较长时间未打扫的住所', '开始定期保洁之前'],
    hoursGuide: [
      { size: '开间或一居室', hours: '3.5 – 4.5 小时' },
      { size: '两居室', hours: '4.5 – 5.5 小时' },
      { size: '三居室', hours: '6 – 7 小时' },
      { size: '四居室及以上', hours: '7 小时以上' },
    ],
    faqs: [
      { q: '深度保洁和日常保洁有什么区别？', a: '深度保洁包含日常保洁的全部内容，另外处理瓷砖缝、水垢、踢脚线、门及家具后方等细节。' },
      { q: '需要加选烤箱或冰箱内部清洁吗？', a: '这些是可选增值项目，需要时在预约中添加即可，不需要则无需付费。' },
      { q: '多久需要做一次深度保洁？', a: '大多数家庭每隔几个月做一次即可，或在开始定期保洁前做一次。' },
    ],
  },
  end_of_tenancy: {
    metaTitle: '伦敦退租保洁 | 顺利拿回押金',
    metaDesc: '伦敦退租保洁，达到房东验收标准，包含橱柜与电器内部，并提供72小时免费返工。完成后付款。',
    tagline: '按房东验收标准清洁空置房屋，帮助您顺利拿回押金。',
    points: ['橱柜、烤箱与电器内部', '72小时免费返工', '预约前固定报价'],
    included: ['所有橱柜与抽屉内部', '烤箱、灶台与抽油烟机除油', '水龙头与淋浴屏除垢', '窗户内侧与窗台', '踢脚线、门与开关', '全屋地面吸尘与拖地'],
    idealFor: ['即将搬走的租客', '租客交接期间的房东', '准备看房的中介'],
    hoursGuide: [
      { size: '开间或一居室', hours: '4.5 – 6 小时' },
      { size: '两居室', hours: '6 – 7.5 小时' },
      { size: '三居室', hours: '8 – 9 小时' },
      { size: '四居室及以上', hours: '9 小时以上' },
    ],
    faqs: [
      { q: '房屋需要清空吗？', a: '需要。空置房屋便于保洁师清洁每个橱柜内部及原先家具摆放的位置。' },
      { q: '如果中介发现遗漏怎么办？', a: '请在72小时内告诉我们，我们会免费上门返工相应区域。' },
      { q: '包含烤箱清洁吗？', a: '包含。每次退租保洁都包含烤箱、灶台与抽油烟机。' },
    ],
  },
  airbnb: {
    metaTitle: '伦敦 Airbnb 保洁 | 快速换客清洁',
    metaDesc: '伦敦 Airbnb 与短租换客保洁：整理床铺、重置厨房与卫生间、检查遗留物品。',
    tagline: '快速可靠的换客清洁，让每一位房客入住前都焕然一新。',
    points: ['整理床铺、重置卫浴', '记录遗留物品与损坏', '按您的退房时间安排'],
    included: ['使用您提供的床品拆换并铺床', '厨房重置并清空洗碗机', '卫生间清洁并摆放毛巾', '地面吸尘与拖地', '遗留物品检查', '记录任何损坏情况'],
    idealFor: ['Airbnb 与短租房东', '服务式公寓业主', '伦敦度假出租房'],
    hoursGuide: [
      { size: '开间', hours: '2 小时' },
      { size: '一居室', hours: '2 – 2.5 小时' },
      { size: '两居室', hours: '3 – 3.5 小时' },
      { size: '三居室及以上', hours: '4 小时以上' },
    ],
    faqs: [
      { q: '你们提供床品吗？', a: '我们使用您提供的床品铺床。请在房内留好干净的床品套件。' },
      { q: '保洁师如何进门？', a: '预约时请告知进门方式，例如钥匙盒或智能锁，并在备注中填写密码。' },
      { q: '发现损坏会告诉我吗？', a: '会。保洁师会记录任何损坏或缺失物品，方便您与房客沟通。' },
    ],
  },
  after_builders: {
    metaTitle: '伦敦装修后开荒保洁 | 施工后清洁',
    metaDesc: '伦敦装修后保洁：清除细微粉尘、油漆点与石膏残留。保洁师经过背调，固定价格，完成后付款。',
    tagline: '清除装修留下的粉尘、油漆与石膏残留，让您尽情享受新空间。',
    points: ['清除各表面的细微粉尘', '清理油漆与胶带残留', '地面清洗至无反白'],
    included: ['各表面细微粉尘吸除', '清除油漆、石膏与胶带残留', '灯具、通风口与插座除尘', '橱柜内部擦拭', '窗户与窗台清洁', '地面清洗至无反白'],
    idealFor: ['翻新或扩建之后', '新厨房与新卫生间', '刚完成粉刷的房间'],
    hoursGuide: [
      { size: '单个房间', hours: '4 小时' },
      { size: '一至两居室', hours: '5 – 7 小时' },
      { size: '三居室', hours: '8 – 9 小时' },
      { size: '整栋住宅', hours: '9 小时以上' },
    ],
    faqs: [
      { q: '什么时候预约合适？', a: '在施工方完工并清走材料之后，粉尘已经沉降，也不会再产生新的灰尘。' },
      { q: '你们清运建筑垃圾吗？', a: '不清运。我们负责清洁表面与地面，大件垃圾和碎石需由施工方先行清理。' },
      { q: '为什么比普通保洁耗时更长？', a: '装修粉尘会落到各处，通常需要反复清洁，因此需要预留更多时间。' },
    ],
  },
};

export function getServicePageCopy(locale: Locale, id: ServiceId) {
  return { ui: locale === 'cn' ? CN_UI : EN_UI, copy: (locale === 'cn' ? CN : EN)[id] };
}
