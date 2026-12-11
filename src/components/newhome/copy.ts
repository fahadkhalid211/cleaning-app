// Home page text in English and Chinese. Prices are filled in by the page from the live catalogue.

export type HomeLocale = 'en' | 'cn';

interface CompareCaseCopy {
  tab: string;
  ask: string;
  otherReply: string;
  otherNote: string;
  working: string;
  done: string;
  seconds: number;
}

interface WeekCopy {
  time: string;
  title: string;
  tag: string;
  win: string;
  ask: string;
  reply: string;
}

const en = {
  hero: {
    sticker: 'Just book.',
    lead: 'Your home,',
    highlight: 'spotless',
    end: '.',
    sub: 'Vetted, insured London cleaners at a fixed price. Tell us about your home, pick a time, and we handle the rest.',
    book: 'Book a clean',
    how: 'See how it works',
    loved: 'Loved by London homes',
    rated: 'Rated 5 stars',
    points: ['Fixed price before you book', 'Pay after the clean', 'Free re-clean within 72h'],
  },
  beforeAfter: {
    diyLabel: 'Doing it yourself',
    badge: (brand: string) => `The same week, with ${brand}`,
    title: 'Same week. A lot less',
    words: ['scrubbing.', 'ironing.', 'chasing quotes.', 'deposit worry.', 'rushing.', 'guilt.'],
    withLabel: (brand: string) => `With ${brand}`,
    diy: [
      { t: 'Weekly clean', d: 'Your whole Saturday morning, gone' },
      { t: 'Ironing pile', d: 'Growing in the corner since Sunday' },
      { t: 'Oven', d: 'You keep meaning to get to it' },
      { t: 'Finding a cleaner', d: 'Three quote forms, no replies' },
      { t: 'Moving out', d: 'Worried about the deposit' },
      { t: 'Airbnb changeover', d: 'Rushing between guests' },
    ],
    with: [
      { t: 'Weekly clean', d: 'Booked once, repeats on its own' },
      { t: 'Ironing pile', d: 'Two hours added to your clean' },
      { t: 'Oven', d: 'Racks soaked, door glass clean' },
      { t: 'Finding a cleaner', d: 'Vetted and booked in two minutes' },
      { t: 'Moving out', d: 'Agent-ready, with a 72h re-clean promise' },
      { t: 'Airbnb changeover', d: 'Done before the next check-in' },
    ],
  },
  services: {
    eyebrow: 'What you can hand over',
    title: 'Hand us the mess, not the to-do list.',
    sub: 'From a weekly tidy to a full move-out clean. You tell us what you need. We send the right cleaner, with the right time booked.',
    from: (price: string) => `from ${price}/hr`,
    details: 'See details',
  },
  compare: {
    eyebrow: (brand: string) => `Quote forms vs ${brand}`,
    title: 'Others send a quote.',
    titleBrand: (brand: string) => `${brand} books the clean.`,
    labels: {
      examples: 'Examples',
      otherName: 'Typical cleaning site',
      otherSub: 'Request a quote',
      waiting: 'Waiting for a reply…',
      brandSub: 'Books it for you',
      booked: 'Booked',
      doneIn: 'Done in',
      seconds: (n: number) => `${n} seconds`,
      prompt: 'Tell us about your home…',
    },
    cases: [
      {
        tab: 'Regular clean',
        ask: '2 bed flat in Islington, every Friday morning',
        otherReply: 'Thanks for your enquiry! A member of our team will get back to you with a quote within 2–3 working days.',
        otherNote: 'You still have to chase it yourself.',
        working: 'Finding a free cleaner…',
        done: 'Fridays at 9:00, about 3.5 hours. Same cleaner each week where possible.',
        seconds: 41,
      },
      {
        tab: 'End of tenancy',
        ask: 'Moving out Saturday, 3 bed house',
        otherReply: 'We will need to arrange a survey visit before we can price this job.',
        otherNote: 'Survey slots available next week.',
        working: 'Checking Saturday…',
        done: 'Saturday 8:00, two cleaners, fixed price shown before you confirmed.',
        seconds: 52,
      },
      {
        tab: 'Ironing',
        ask: 'Add 2 hours of ironing to my clean',
        otherReply: 'Ironing is a separate service. Please fill in our ironing form.',
        otherNote: 'Another form, another wait.',
        working: 'Adding it to your booking…',
        done: '2 hours of ironing added. Your new total is shown before you pay.',
        seconds: 18,
      },
      {
        tab: 'Airbnb turnover',
        ask: 'Guests leave 11am Sunday, next ones at 3pm',
        otherReply: 'Please email us your calendar and we will see what we can do.',
        otherNote: 'No promise on timing.',
        working: 'Fitting it between guests…',
        done: 'Sunday 11:30, beds made and bathrooms reset before 3pm check-in.',
        seconds: 37,
      },
    ] as CompareCaseCopy[],
  },
  week: {
    eyebrow: (brand: string) => `A week with ${brand}`,
    title: 'A whole week of chores, gone before the weekend.',
    prev: 'Previous',
    next: 'Next',
    items: [
      { time: 'Mon', title: 'Weekly reset', tag: '0 scrubbing', win: 'Floors, kitchen, bathroom', ask: 'Same as last week please', reply: 'Booked. Your usual cleaner, 9:00 till 12:00.' },
      { time: 'Tue', title: 'Ironing pile', tag: '2 hours', win: 'Shirts pressed and hung', ask: 'Add 2 hours of ironing', reply: 'Added. Your price updated before you confirmed.' },
      { time: 'Wed', title: 'Windows', tag: 'Priced per window', win: 'Glass, frames and sills', ask: 'Inside windows, 12 of them', reply: '12 windows added. No guessing, you pay per window.' },
      { time: 'Thu', title: 'Key handover', tag: 'You stay at work', win: 'Key safe or concierge', ask: 'I won’t be home, key is with the concierge', reply: 'Noted. Only your cleaner and our team can see it.' },
      { time: 'Fri', title: 'Guests coming', tag: 'Deep clean', win: 'Oven and fridge inside', ask: 'Deep clean before my parents visit', reply: 'Friday 10:00 with oven and fridge. All set.' },
      { time: 'Sat', title: 'Moving out', tag: 'Deposit-ready', win: 'End of tenancy clean', ask: 'Move-out clean, 2 bed flat', reply: 'Saturday 8:00. Free re-clean if the agent flags anything within 72h.' },
      { time: 'Sun', title: 'Change of plan', tag: '10 seconds', win: 'Move or cancel online', ask: 'Can we do next week instead?', reply: 'Moved to next Monday. Free up to 24h before.' },
    ] as WeekCopy[],
  },
  pricing: {
    badge: 'Pricing',
    title: 'Your weekend back, at a fixed price.',
    sub: 'No quotes, no surveys, no surprises. You see the exact total before you book.',
    popular: 'Most popular!',
    perHour: (price: string) => `${price}/hr`,
    fromPerHour: (price: string) => `from ${price}/hr`,
    askUs: 'Ask us',
    diy: {
      name: 'Doing it yourself',
      price: 'Your weekend',
      sub: 'Hours of scrubbing, every week.',
      points: ['Lose 3–4 hours of your weekend', 'Buy and store your own products', 'No one to fix what was missed', 'Ironing pile keeps growing', 'Deposit at risk when you move out'],
    },
    regular: {
      fallbackName: 'Regular cleaning',
      sub: 'Weekly or fortnightly, same cleaner where possible.',
      points: ['Fixed price before you book', 'Vetted and insured cleaner', 'Regular discount on repeat cleans', 'Add ironing by the hour, windows per window', 'Pay after the clean'],
      cta: 'Book a clean',
    },
    deep: {
      name: 'Deep & move-out',
      sub: 'Top-to-bottom cleans and end of tenancy.',
      points: ['Everything in regular cleaning', 'Inside oven, fridge and cupboards', 'Free re-clean within 72 hours', 'After-builders and Airbnb too'],
      eot: (price: string) => `End of tenancy from ${price}/hr`,
      eotFallback: 'End of tenancy cleans',
      cta: 'Get a price',
    },
  },
  trust: {
    eyebrow: 'Why you can trust us',
    title: 'Less cleaning. More living. Every week.',
    phoneTitle: 'Real people, real phone line',
    phoneQuote: '“Hi, I’d like to move Friday’s clean to the afternoon…” “Done, 1pm works. You’ll get an email now.”',
    skipTitle: 'Skip the back-and-forth.',
    skipSub: 'Book, move or cancel online in seconds. Prefer to talk? Call us and a real person sorts it.',
    peaceTitle: 'Peace of mind, built in.',
    peacePoints: ['Every cleaner interviewed in person and reference-checked', 'Insured while working in your home', 'No card needed to book. Pay after the clean'],
    badges: ['Vetted', 'Insured', 'Secure payments', '72h re-clean'],
    riskChips: ['Free re-clean', 'Change up to 24h before', 'Fixed price', 'No card to book'],
    riskTitle: 'Zero risk to try it.',
    riskSub: 'Not happy with something? Tell us within 72 hours and we come back to re-clean it, free.',
    quote: '“I know exactly who is coming and what it costs. Moving a booking takes ten seconds.”',
    quoteName: 'Priya',
    quoteWho: 'Fortnightly clean, Hackney',
  },
  closing: {
    chipsA: ['Weekly clean, Fridays 9am', 'Deep clean before guests', 'End of tenancy on Saturday', 'Inside the oven too', '2 hours of ironing', 'Airbnb between check-ins'],
    chipsB: ['12 inside windows', 'Key is with the concierge', 'After the builders left', 'Same cleaner as last time', 'Eco products please', 'Move my clean to Monday'],
    sub: 'Vetted, insured cleaners across London. See your exact price in under a minute.',
  },
};

export type HomeCopy = typeof en;

const cn: HomeCopy = {
  hero: {
    sticker: '一键预约。',
    lead: '您的家，',
    highlight: '焕然一新',
    end: '。',
    sub: '经过审核、全程投保的伦敦保洁师，价格固定透明。告诉我们您家的情况，选个时间，剩下的交给我们。',
    book: '立即预约保洁',
    how: '看看怎么运作',
    loved: '深受伦敦家庭喜爱',
    rated: '五星好评',
    points: ['预约前即知固定总价', '保洁完成后再付款', '72小时内免费返工'],
  },
  beforeAfter: {
    diyLabel: '自己动手',
    badge: (brand) => `同样一周，有 ${brand}`,
    title: '同样一周，少了很多',
    words: ['擦洗。', '熨烫。', '追问报价。', '押金焦虑。', '手忙脚乱。', '内疚。'],
    withLabel: (brand) => `有 ${brand}`,
    diy: [
      { t: '每周清洁', d: '整个周六上午都没了' },
      { t: '待熨衣物', d: '从周日起就在角落越堆越高' },
      { t: '烤箱', d: '一直想清理却总没时间' },
      { t: '找保洁师', d: '填了三份报价表，没人回复' },
      { t: '退租搬家', d: '担心押金拿不回来' },
      { t: 'Airbnb 换房', d: '在两批房客之间手忙脚乱' },
    ],
    with: [
      { t: '每周清洁', d: '预约一次，自动按周重复' },
      { t: '待熨衣物', d: '在保洁中加两小时熨烫' },
      { t: '烤箱', d: '烤架浸泡，门玻璃洁净' },
      { t: '找保洁师', d: '两分钟内找到并预约已审核的保洁师' },
      { t: '退租搬家', d: '达到中介验收标准，72小时免费返工' },
      { t: 'Airbnb 换房', d: '下批房客入住前全部完成' },
    ],
  },
  services: {
    eyebrow: '可以交给我们的事',
    title: '把脏乱交给我们，不必列待办清单。',
    sub: '从每周日常打扫到退租全面清洁。告诉我们您的需求，我们安排合适的保洁师和时间。',
    from: (price) => `${price}/小时起`,
    details: '查看详情',
  },
  compare: {
    eyebrow: (brand) => `报价表 vs ${brand}`,
    title: '别家只发报价。',
    titleBrand: (brand) => `${brand} 直接帮您约好。`,
    labels: {
      examples: '示例',
      otherName: '普通保洁网站',
      otherSub: '申请报价',
      waiting: '等待回复中…',
      brandSub: '直接帮您预约',
      booked: '已预约',
      doneIn: '用时',
      seconds: (n) => `${n} 秒`,
      prompt: '告诉我们您家的情况…',
    },
    cases: [
      {
        tab: '日常保洁',
        ask: 'Islington 两居室公寓，每周五上午',
        otherReply: '感谢您的咨询！我们的工作人员将在 2–3 个工作日内回复报价。',
        otherNote: '您还得自己去催。',
        working: '正在寻找有空的保洁师…',
        done: '每周五 9:00，约 3.5 小时。尽量安排同一位保洁师。',
        seconds: 41,
      },
      {
        tab: '退租清洁',
        ask: '周六搬走，三居室独栋',
        otherReply: '我们需要先安排上门勘察，才能为这项工作报价。',
        otherNote: '勘察要等到下周。',
        working: '正在查看周六的档期…',
        done: '周六 8:00，两位保洁师，确认前已显示固定价格。',
        seconds: 52,
      },
      {
        tab: '熨烫',
        ask: '在我的保洁里加两小时熨烫',
        otherReply: '熨烫是单独的服务，请填写我们的熨烫申请表。',
        otherNote: '又一张表，又要等。',
        working: '正在加入您的预约…',
        done: '已加两小时熨烫，付款前显示新的总价。',
        seconds: 18,
      },
      {
        tab: 'Airbnb 换房',
        ask: '房客周日 11 点退房，下一批 3 点入住',
        otherReply: '请把您的日历发邮件给我们，我们看看能否安排。',
        otherNote: '时间无法保证。',
        working: '正在安排在两批房客之间…',
        done: '周日 11:30，3 点入住前铺好床、整理好浴室。',
        seconds: 37,
      },
    ],
  },
  week: {
    eyebrow: (brand) => `${brand} 的一周`,
    title: '一整周的家务，周末前全部搞定。',
    prev: '上一个',
    next: '下一个',
    items: [
      { time: '周一', title: '每周整理', tag: '无需擦洗', win: '地板、厨房、浴室', ask: '和上周一样就好', reply: '已预约。还是您熟悉的保洁师，9:00 到 12:00。' },
      { time: '周二', title: '待熨衣物', tag: '2 小时', win: '衬衫熨好挂起', ask: '加两小时熨烫', reply: '已添加。确认前已更新价格。' },
      { time: '周三', title: '窗户', tag: '按扇计价', win: '玻璃、窗框和窗台', ask: '室内窗户，共 12 扇', reply: '已添加 12 扇窗户。不用估算，按扇付费。' },
      { time: '周四', title: '钥匙交接', tag: '您照常上班', win: '钥匙盒或前台', ask: '我不在家，钥匙放在前台', reply: '已记录。只有您的保洁师和我们团队能看到。' },
      { time: '周五', title: '客人要来', tag: '深度清洁', win: '烤箱和冰箱内部', ask: '父母来访前做一次深度清洁', reply: '周五 10:00，含烤箱和冰箱。全部安排好了。' },
      { time: '周六', title: '退租搬家', tag: '押金无忧', win: '退租清洁', ask: '退租清洁，两居室公寓', reply: '周六 8:00。72 小时内中介提出问题可免费返工。' },
      { time: '周日', title: '计划有变', tag: '10 秒搞定', win: '在线改期或取消', ask: '能改到下周吗？', reply: '已改到下周一。提前 24 小时内免费改期。' },
    ],
  },
  pricing: {
    badge: '价格',
    title: '固定价格，把周末还给您。',
    sub: '无需报价，无需勘察，没有意外费用。预约前就能看到准确总价。',
    popular: '最受欢迎！',
    perHour: (price) => `${price}/小时`,
    fromPerHour: (price) => `${price}/小时起`,
    askUs: '欢迎咨询',
    diy: {
      name: '自己动手',
      price: '您的周末',
      sub: '每周花上好几个小时擦洗。',
      points: ['每个周末少了 3–4 小时', '自己购买和存放清洁用品', '漏掉的地方没人补救', '待熨衣物越堆越多', '退租时押金有风险'],
    },
    regular: {
      fallbackName: '日常保洁',
      sub: '每周或每两周一次，尽量安排同一位保洁师。',
      points: ['预约前即知固定总价', '经过审核并投保的保洁师', '定期保洁享折扣', '熨烫按小时加，窗户按扇加', '保洁完成后再付款'],
      cta: '立即预约保洁',
    },
    deep: {
      name: '深度与退租清洁',
      sub: '从上到下的彻底清洁和退租清洁。',
      points: ['包含日常保洁的所有项目', '烤箱、冰箱和橱柜内部', '72 小时内免费返工', '也提供装修后和 Airbnb 清洁'],
      eot: (price) => `退租清洁 ${price}/小时起`,
      eotFallback: '退租清洁',
      cta: '查看价格',
    },
  },
  trust: {
    eyebrow: '为什么值得信赖',
    title: '少做家务，多享生活，每一周。',
    phoneTitle: '真人客服，真实电话',
    phoneQuote: '“您好，我想把周五的保洁改到下午…” “好的，下午 1 点可以，确认邮件马上发给您。”',
    skipTitle: '省去来回沟通。',
    skipSub: '几秒钟就能在线预约、改期或取消。想打电话？真人客服帮您处理。',
    peaceTitle: '安心，从一开始就有保障。',
    peacePoints: ['每位保洁师都经过当面面试和背景核查', '在您家工作期间全程投保', '预约无需绑卡，保洁完成后再付款'],
    badges: ['已审核', '已投保', '安全支付', '72小时返工'],
    riskChips: ['免费返工', '提前24小时可改期', '固定价格', '预约无需绑卡'],
    riskTitle: '零风险试一试。',
    riskSub: '有不满意的地方？72 小时内告诉我们，我们免费上门返工。',
    quote: '“我清楚知道谁会来、要花多少钱。改一次预约只要十秒钟。”',
    quoteName: 'Priya',
    quoteWho: '每两周保洁，Hackney',
  },
  closing: {
    chipsA: ['每周五上午 9 点日常保洁', '客人来前深度清洁', '周六退租清洁', '连烤箱内部也清洁', '两小时熨烫', 'Airbnb 换房清洁'],
    chipsB: ['12 扇室内窗户', '钥匙在前台', '装修完工后清洁', '还是上次那位保洁师', '请用环保清洁剂', '把保洁改到周一'],
    sub: '伦敦各区经过审核、全程投保的保洁师。不到一分钟就能看到准确价格。',
  },
};

export const HOME_COPY: Record<HomeLocale, HomeCopy> = { en, cn };
