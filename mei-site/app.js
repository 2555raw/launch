/* MEI 梅 — one script for the whole site.
   Views (hash routes): #/ home · #/indexes explorer · #/launch · #/create
   Language: Chinese first, English second; the choice is kept in localStorage. */
(() => {
'use strict';

/* ------------------------------------------------------------------ config */
const CONFIG = {
  brand: 'MEI',
  xHandle: 'mei_markets',            // placeholder: put the real X account here
};
const X_URL = 'https://x.com/' + CONFIG.xHandle;

/* ------------------------------------------------------------------ i18n */
const T = {
  zh: {
    banner: `我们的新 X 账号：<b>@${CONFIG.xHandle}</b>，请认准此账号。`,
    'nav.trade': '交易', 'nav.markets': '行情', 'nav.indexes': '指数', 'nav.calls': '喊单', 'nav.launch': '发射', 'nav.revenue': '收入',
    search: '搜索股票、指数', createIndex: '创建指数', connect: '连接钱包',
    follow: `关注 @${CONFIG.xHandle}，获取最新上线消息`,
    'hero.t': '构建你<br>相信的市场。',
    'hero.s': '创建自定义股票指数，并把你的策略发布到链上。沪市、深市、港股与美股上市中概股——一站式追踪、交易与喊单。',
    browse: '浏览指数', tracking: '仅追踪', investable: '可投资',
    'tick.sse': '上证指数', 'tick.szse': '深证成指', 'tick.hsi': '恒生指数', 'tick.hscei': '恒生中国企业', 'tick.kweb': '中概互联', 'tick.cnh': '美元/离岸人民币',
    'strip.lbl': '65 家中国公司与 ETF · 实时涨跌',
    'place.t': '一站式<br>读懂中国市场。',
    'place.s1': 'A 股（沪 · 深）', 'place.s2': '港股', 'place.s3': '美股上市中概', 'place.s4': '可在 BNB Chain 交易',
    'place.p1': '人民币、港币与美元价格实时换算到同一尺度。',
    'place.p2': '把你看好的公司打包成任何人都能追踪的指数——当每个成分股都有链上代币时，直接买入整个篮子。',
    'tri.t': '追踪。投资。喊单。',
    'tri.s': '一份数据，三种用法。每一个收益率都由真实行情计算，每一笔链上操作都可以在链上验证。',
    'tri.1': '指数追踪', 'tri.1s': '把沪、深、港、美任意股票组合成指数，每日以美元计算实时、月度收益与回撤。',
    'tri.2': '链上投资', 'tri.2s': '当每个成分股在 BNB Chain 上都有代币化版本时，用 USDT 一键买入整个篮子。',
    'tri.3': '可验证喊单', 'tri.3s': '发布做多或做空观点。服务器在你发布的瞬间记录入场价，结果按真实收盘价结算。',
    'tri.f1': '追踪', 'tri.f2': '交易', 'tri.f3': '验证',
    'term.1n': '港币与美元成分股按每日收盘汇率换算',
    'term.2n': '先预览，再签名', 'term.2s': '确认前会显示每一笔的价格、滑点与费用。失败的一笔不会影响已成交的部分。',
    'term.3n': '排行榜只统计结果', 'term.3s': '平均收益、胜率与命中率全部由服务器自动计算。',
    'term.buy': '买入中概 ADR · 链上', 'term.rec': '喊单记录', 'term.lock': '已锁定', 'term.long': '做多', 'term.entry': '入场', 'term.now': '现在',
    'mk.t': '四个市场，一块看板',
    'mk.SH': '上海', 'mk.SZ': '深圳', 'mk.HK': '香港', 'mk.US': '美股上市',
    'mk.SHd': '上海证券交易所 · 主板 / 科创板', 'mk.SZd': '深圳证券交易所 · 主板 / 创业板', 'mk.HKd': '香港交易所 · 主板', 'mk.USd': '美股上市中国公司 · ADR / ETF',
    stocks: n => `${n} 只`,
    'off.t': '官方主题指数', 'off.s': '成分股固定且公开。上线前的表现为回测，以虚线绘制。', allIdx: '全部指数',
    'calls.t': '公开你的观点，<br>或让数据替你说话。',
    'calls.s': '选择一只股票或指数，设定方向、目标与期限。服务器记录你的入场并自动结算，每一次喊单都会登上公开排行榜。',
    makeCall: '发起喊单', leaderboard: '排行榜',
    'board.t': '喊单看板', 'board.f': '近 30 天 · 错误 · 持有', 'board.who': '2 天前 · 链上已验证',
    'board.tgt': '目标 3,960.00 · 30 天', 'board.cur': '当前', 'board.cm': '慢牛行情，耐心持有。',
    'cta.k': `让 ${CONFIG.brand} 追踪你的每一次喊单`, 'cta.t': '相信主题。<br>不信噪音。', start: '开始构建',
    official: `${CONFIG.brand} 官方`, constituents: n => `${n} 个成分股`, view: '查看', backtest: '含回测',
    per: { '1Y': '1年', '3M': '3个月' },
    'ex.t': '指数浏览', 'ex.s': '每个指数都由真实行情计算。官方指数与用户指数并列展示；上线前的表现标注为回测。',
    'tab.trending': '热门', 'tab.followed': '最多关注', 'tab.returns': '最高收益', 'tab.investable': '可投资', 'tab.newest': '最新',
    'sec.all': '全部板块', 'mkt.all': '全部市场', 'ex.q': '搜索指数名称或代码', 'ex.none': '没有符合条件的指数',
    sectors: { ai: '人工智能', ev: '电动车', robotics: '机器人', semis: '半导体', tech: '科技', consumer: '消费', financials: '金融', mixed: '综合' },
    'la.t': '发射代币',
    'la.s': '选择一只港股，你的代币将与它的链上股票代币配对交易。发射无需流动性资金：10 亿总量全部注入 PancakeSwap V3 池，从发射价向上单边提供，并永久锁定。',
    'la.1': '1 · 选择要配对的港股', 'la.1h': '你的代币将与这家公司的链上股票代币配对',
    onchain: '链上',
    'la.2': '2 · 代币信息', upload: '上传图片', uploadS: '正方形 · 自动压缩',
    name: '名称', ticker: '代码', desc: '简介', optional: '选填', 'la.nameph': '例如 阿里云宇宙',
    'la.3': '3 · 首次买入', 'la.3o': '（选填）', 'la.3h': '与发射在同一笔交易中执行，无法被抢跑',
    pay: '支付', balance: '余额', 'la.get': (sym, nm) => `没有 ${sym}？在 <a class="paylink" href="#/indexes">${nm}交易页</a> 用 USDT 获取。`,
    'pv.t': '发射预览', untitled: '未命名', supply: '总供应量', mcap: '起始市值', fee: '发射费用', share: '创作者分成',
    'pv.b1': s => `全部供应注入 代币/${s} 池——无预留，无团队分配。`,
    'pv.b2': '流动性 NFT 永久锁定在发射台合约中——任何人都无法提取。',
    'pv.b3': '价格永远不会跌破发射价（地板价）。',
    'pv.b4': '池子费率 1%；50% 的流动性手续费归创作者，任何人都可以触发领取。',
    launchBtn: '发射代币',
    'cr.t': '创建指数',
    'cr.s': '挑选成分股、分配权重并写下你的逻辑。发布后任何人都能追踪它的表现；当所有成分股都能在链上交易时，它会自动变为可投资。',
    'cr.1': '1 · 基本信息', sector: '板块', summary: '一句话简介', thesis: '投资逻辑',
    'cr.nameph': '例如 中国 AI 应用', 'cr.thph': '为什么选这些公司？为什么是这些权重？',
    'cr.2': '2 · 挑选成分股', 'cr.2h': n => `${n}/20 · 点击添加`, 'cr.tradable': '链上可交易', 'cr.q': '搜索', all: '全部',
    'cr.3': '3 · 分配权重', equal: '等权重', normalize: '归一化到 100%', 'cr.3e': '请先在上方挑选 2–20 个成分股。',
    preview: '预览', total: '合计',
    'pv.w': (t, d) => d === 0 ? `权重合计 ${t}%` : `权重合计 ${t}%，${d > 0 ? '还差' : '超出'} ${Math.abs(d)}%`,
    'pv.n': n => `· ${n} 个成分股（2–20）`,
    'pv.c': (a, b, inv) => `${a}/${b} 可链上交易 → ${inv ? '可投资' : '仅追踪'}`,
    'bt.t': '回测（按当前权重重建，美元计）', 'bt.e': '挑选成分股后显示', vol: '波动率（年化）',
    publish: '发布指数', 'pub.need': '填写名称、代码，并让权重合计 100% 后即可发布',
    'foot.tag': '构建你相信的市场。<br>沪 · 深 · 港 · 美股上市，一个入口。',
    'foot.product': '产品', 'foot.account': '账户', 'foot.docs': '文档', 'foot.community': '社区',
    'foot.markets': '行情', 'foot.explorer': '指数浏览', 'foot.launchpad': '发射台',
    'foot.holdings': '我的持仓', 'foot.watchlist': '自选', 'foot.mycalls': '我的喊单',
    'foot.rules': '规则与风险', 'foot.fees': '费用', 'foot.assets': '资产类型', 'foot.contracts': '合约', 'foot.lprules': '发射台规则',
    'foot.disc': `${CONFIG.brand} 提供构建指数、追踪市场与链上交易的工具；本站内容不构成投资建议。仅追踪指数（标注“仅追踪”）无法买入，其表现由公开市场数据计算。可投资指数只包含已在 BNB Chain 上线的代币化证券，由其发行方承担法律结构与赎回义务。代币化证券不向美国人士或受限地区提供。行情数据可能有延迟。`,
    'foot.chain': 'BNB Smart Chain · Chain ID 56 · <span class="u">红 = 涨</span> · <span class="d">绿 = 跌</span>',
    soon: '即将上线', noWallet: '未检测到钱包，请安装 MetaMask 等浏览器钱包',
    connected: '钱包已连接', rejected: '已取消连接', needWallet: '请先连接钱包',
    detailSoon: '指数详情页即将上线', launched: '交易已准备好，请在钱包中确认', published: '指数已准备好，请在钱包中签名发布',
    maxPick: '最多 20 个成分股',
  },
  en: {
    banner: `Our new X account: <b>@${CONFIG.xHandle}</b> — make sure it's this one.`,
    'nav.trade': 'Trade', 'nav.markets': 'Markets', 'nav.indexes': 'Indexes', 'nav.calls': 'Calls', 'nav.launch': 'Launch', 'nav.revenue': 'Revenue',
    search: 'Search stocks, indexes', createIndex: 'Create index', connect: 'Connect wallet',
    follow: `Follow @${CONFIG.xHandle} — for new launches`,
    'hero.t': 'Build the market<br>you believe in.',
    'hero.s': 'Create custom stock indexes and publish your strategy on-chain. Shanghai, Shenzhen, Hong Kong and US-listed China stocks — track, trade and make calls in one place.',
    browse: 'Browse indexes', tracking: 'Tracking only', investable: 'Investable',
    'tick.sse': 'SSE Composite', 'tick.szse': 'SZSE Component', 'tick.hsi': 'Hang Seng', 'tick.hscei': 'HS China Ent.', 'tick.kweb': 'China Internet', 'tick.cnh': 'USD/CNH',
    'strip.lbl': '65 CHINESE COMPANIES & ETFS · LIVE MOVES',
    'place.t': 'One place<br>to understand China’s<br>markets.',
    'place.s1': 'A-shares (SH · SZ)', 'place.s2': 'Hong Kong', 'place.s3': 'US-listed ADRs', 'place.s4': 'Tradable on BNB Chain',
    'place.p1': 'Prices in CNY, HKD and USD are converted live onto one scale.',
    'place.p2': 'Bundle the companies you believe in into an index anyone can track — and when every constituent has an on-chain token, buy the whole basket directly.',
    'tri.t': 'Track. Invest. Call it.',
    'tri.s': 'One dataset, three ways to use it. Every return is computed from real market data, and every on-chain action can be verified on-chain.',
    'tri.1': 'Index tracking', 'tri.1s': 'Combine any Shanghai, Shenzhen, Hong Kong or US stocks into an index, with live, monthly and drawdown computed daily in USD.',
    'tri.2': 'On-chain investing', 'tri.2s': 'When every constituent has a tokenized version on BNB Chain, buy the whole basket with USDT in one click.',
    'tri.3': 'Verified calls', 'tri.3s': 'Post a long or short call. The server records the entry price the moment you post, and results settle on real closing prices.',
    'tri.f1': 'Track', 'tri.f2': 'Trade', 'tri.f3': 'Verify',
    'term.1n': 'USD and HKD constituents convert daily at the closing rate',
    'term.2n': 'Preview first, then sign', 'term.2s': 'Price, slippage and fees for every leg are shown before you confirm. A failed leg never affects the legs already filled.',
    'term.3n': 'The leaderboard only counts results', 'term.3s': 'Average return, win rate and hit rate are all computed automatically from the server.',
    'term.buy': 'Buy China ADRs · On-chain', 'term.rec': 'Call record', 'term.lock': 'Locked', 'term.long': 'Long', 'term.entry': 'Entry', 'term.now': 'Now',
    'mk.t': 'Four markets, one board',
    'mk.SH': 'Shanghai', 'mk.SZ': 'Shenzhen', 'mk.HK': 'Hong Kong', 'mk.US': 'US-listed',
    'mk.SHd': 'Shanghai Stock Exchange · Main Board / STAR', 'mk.SZd': 'Shenzhen Stock Exchange · Main Board / ChiNext', 'mk.HKd': 'Hong Kong Exchange · Main Board', 'mk.USd': 'US-listed Chinese companies · ADR / ETF',
    stocks: n => `${n} stocks`,
    'off.t': 'Official theme indexes', 'off.s': 'Fixed, public constituents. Performance before launch is a backtest, drawn as a dashed line.', allIdx: 'All indexes',
    'calls.t': 'Make your calls public,<br>or let the data<br>speak for you.',
    'calls.s': 'Pick a stock or index and set direction, target and horizon. The server records your entry, settles automatically, and every call goes on the public leaderboard.',
    makeCall: 'Make a call', leaderboard: 'Leaderboard',
    'board.t': 'Calls board', 'board.f': 'Past 30d · Errors · Hold', 'board.who': '2d ago · On-chain verified',
    'board.tgt': 'Target 3,960.00 · 30d', 'board.cur': 'Current', 'board.cm': 'Slow bull. Holding with patience.',
    'cta.k': `LET ${CONFIG.brand} TRACK EVERY CALL YOU MAKE`, 'cta.t': 'Trust the theme.<br>Not the noise.', start: 'Start building',
    official: `${CONFIG.brand} Official`, constituents: n => `${n} constituents`, view: 'View', backtest: 'incl. backtest',
    per: { '1Y': '1Y', '3M': '3M' },
    'ex.t': 'Index explorer', 'ex.s': 'Every index is computed from real market data. Official and user indexes sit side by side; performance before launch is marked as backtest.',
    'tab.trending': 'Trending', 'tab.followed': 'Most followed', 'tab.returns': 'Top returns', 'tab.investable': 'Investable', 'tab.newest': 'Newest',
    'sec.all': 'All sectors', 'mkt.all': 'All markets', 'ex.q': 'Search index name or ticker', 'ex.none': 'No index matches these filters',
    sectors: { ai: 'AI', ev: 'EV', robotics: 'Robotics', semis: 'Semiconductors', tech: 'Tech', consumer: 'Consumer', financials: 'Financials', mixed: 'Mixed' },
    'la.t': 'Launch a token',
    'la.s': 'Pick a Hong Kong stock and your token will trade against its on-chain stock token. Launching needs no liquidity capital: the full 1B supply goes into a PancakeSwap V3 pool, provided one-sided upward from the launch price, and is locked forever.',
    'la.1': '1 · Choose a Hong Kong stock to pair with', 'la.1h': 'Your token will be paired with this company’s on-chain stock token',
    onchain: 'on-chain',
    'la.2': '2 · Token details', upload: 'Upload image', uploadS: 'Square · auto-compressed',
    name: 'Name', ticker: 'Ticker', desc: 'Description', optional: 'Optional', 'la.nameph': 'e.g. Aliyun Universe',
    'la.3': '3 · Initial buy', 'la.3o': '(optional)', 'la.3h': 'Executes in the same transaction as the launch, so it can’t be front-run',
    pay: 'Pay', balance: 'Balance', 'la.get': (sym, nm) => `Don’t have ${sym}? Get it with USDT on the <a class="paylink" href="#/indexes">${nm} trading page</a>.`,
    'pv.t': 'Launch preview', untitled: 'Untitled', supply: 'Total supply', mcap: 'Starting market cap', fee: 'Launch fee', share: 'Creator share',
    'pv.b1': s => `The entire supply goes into the Token/${s} pool — no reserve, no team allocation.`,
    'pv.b2': 'The liquidity NFT is locked forever in the launchpad contract — no one can withdraw it.',
    'pv.b3': 'The price can never fall below the launch price (the floor).',
    'pv.b4': 'The pool fee is 1%; 50% of the liquidity fees go to the creator, and anyone can trigger collection.',
    launchBtn: 'Launch token',
    'cr.t': 'Create index',
    'cr.s': 'Pick constituents, assign weights and write down your thesis. Once published, anyone can track its performance; when every constituent trades on-chain it automatically becomes investable.',
    'cr.1': '1 · Basics', sector: 'Sector', summary: 'One-line summary', thesis: 'Thesis',
    'cr.nameph': 'e.g. China AI Apps', 'cr.thph': 'Why these companies? Why these weights?',
    'cr.2': '2 · Pick constituents', 'cr.2h': n => `${n}/20 · click to add`, 'cr.tradable': 'Tradable on-chain', 'cr.q': 'Search', all: 'All',
    'cr.3': '3 · Assign weights', equal: 'Equal weight', normalize: 'Normalize to 100%', 'cr.3e': 'Pick 2–20 constituents above first.',
    preview: 'Preview', total: 'Total',
    'pv.w': (t, d) => d === 0 ? `Weights total ${t}%` : `Weights total ${t}%, ${Math.abs(d)}% ${d > 0 ? 'short' : 'over'}`,
    'pv.n': n => `· ${n} constituents (2–20)`,
    'pv.c': (a, b, inv) => `${a}/${b} tradable on-chain → ${inv ? 'Investable' : 'Tracking only'}`,
    'bt.t': 'Backtest (reconstructed from current weights, USD)', 'bt.e': 'Shown once you pick constituents', vol: 'Volatility (ann.)',
    publish: 'Publish index', 'pub.need': 'Add a name and ticker and bring weights to 100% to publish',
    'foot.tag': 'Build the market you believe in.<br>SH · SZ · HK · US-listed, one entry point.',
    'foot.product': 'Product', 'foot.account': 'Account', 'foot.docs': 'Docs', 'foot.community': 'Community',
    'foot.markets': 'Markets', 'foot.explorer': 'Index explorer', 'foot.launchpad': 'Launchpad',
    'foot.holdings': 'My holdings', 'foot.watchlist': 'Watchlist', 'foot.mycalls': 'My calls',
    'foot.rules': 'Rules & risks', 'foot.fees': 'Fees', 'foot.assets': 'Asset types', 'foot.contracts': 'Contracts', 'foot.lprules': 'Launchpad rules',
    'foot.disc': `${CONFIG.brand} provides tools for building indexes, tracking markets and trading on-chain; nothing here is investment advice. Tracking-only indexes (marked “Tracking only”) cannot be bought; their performance is computed from public market data. Investable indexes contain only tokenized securities already live on BNB Chain, whose issuers bear the legal structure and redemption obligations. Tokenized securities are not offered to US persons or restricted regions. Market data may be delayed.`,
    'foot.chain': 'BNB Smart Chain · Chain ID 56 · <span class="u">Red = up</span> · <span class="d">Green = down</span>',
    soon: 'Coming soon', noWallet: 'No wallet found — install a browser wallet such as MetaMask',
    connected: 'Wallet connected', rejected: 'Connection cancelled', needWallet: 'Connect your wallet first',
    detailSoon: 'Index detail pages are coming soon', launched: 'Transaction ready — confirm it in your wallet', published: 'Index ready — sign in your wallet to publish',
    maxPick: 'At most 20 constituents',
  },
};

let lang = localStorage.getItem('mei.lang') || 'zh';
if (!T[lang]) lang = 'zh';
const t = (k, ...a) => { const v = T[lang][k] ?? T.en[k] ?? k; return typeof v === 'function' ? v(...a) : v; };
const L = o => (o && typeof o === 'object') ? (o[lang] ?? o.en) : o;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ------------------------------------------------------------------ data */
// [id, en, zh, code, market, logo colour, mark, on-chain token, price, change %, sector]
const S = [
  ['moutai','Kweichow Moutai','贵州茅台','600519','SH','#c8102e','茅台',null,1452.00,-0.42,'consumer'],
  ['pingan','Ping An Insurance','中国平安','601318','SH','#f26522','平安',null,56.30,0.65,'financials'],
  ['cmb','China Merchants Bank','招商银行','600036','SH','#c8161d','招行',null,42.18,-0.31,'financials'],
  ['icbc','ICBC','工商银行','601398','SH','#c7000b','ICBC',null,7.35,0.27,'financials'],
  ['cyp','China Yangtze Power','长江电力','600900','SH','#d9534f','长电',null,28.40,0.11,'mixed'],
  ['longi','LONGi Green Energy','隆基绿能','601012','SH','#e60012','LONGi',null,18.62,-1.12,'mixed'],
  ['smic','SMIC','中芯国际','688981','SH','#1f3f99','SMIC',null,98.50,2.35,'semis'],
  ['camb','Cambricon','寒武纪','688256','SH','#3a7bd5','寒武纪',null,1210.00,-3.20,'ai'],
  ['hygon','Hygon Information','海光信息','688041','SH','#c1272d','HYGON',null,205.60,1.10,'semis'],
  ['seres','Seres','赛力斯','601127','SH','#4a6fa5','SERES',null,128.90,-2.05,'ev'],
  ['hengrui','Hengrui Medicine','恒瑞医药','600276','SH','#1d4f91','恒瑞',null,61.20,0.48,'mixed'],
  ['zijin','Zijin Mining','紫金矿业','601899','SH','#e0a800','紫金',null,25.10,1.65,'mixed'],
  ['citic','CITIC Securities','中信证券','600030','SH','#c8102e','中信',null,27.80,-0.36,'financials'],
  ['wuxi','WuXi AppTec','药明康德','603259','SH','#0072bc','WuXi',null,92.30,-0.95,'mixed'],
  ['kingsoft','Kingsoft Office','金山办公','688111','SH','#d71920','WPS',null,288.00,0.88,'tech'],
  ['fii','Foxconn Industrial Internet','工业富联','601138','SH','#0b5ed7','FII',null,58.40,3.12,'ai'],
  ['cmobile','China Mobile','中国移动','600941','SH','#0085d0','移动',null,104.50,0.19,'tech'],
  ['amec','AMEC','中微公司','688012','SH','#2b5ca8','AMEC',null,245.00,1.95,'semis'],
  ['catl','CATL','宁德时代','300750','SZ','#1b5faa','CATL',null,268.00,-1.40,'ev'],
  ['byd','BYD','比亚迪','002594','SZ','#d71920','BYD',null,98.30,-2.10,'ev'],
  ['midea','Midea Group','美的集团','000333','SZ','#0092d8','Midea',null,78.20,0.54,'consumer'],
  ['wly','Wuliangye','五粮液','000858','SZ','#a8781a','五粮液',null,118.40,-0.70,'consumer'],
  ['iflytek','iFLYTEK','科大讯飞','002230','SZ','#1677ff','讯飞',null,52.30,-1.85,'ai'],
  ['luxshare','Luxshare Precision','立讯精密','002475','SZ','#005bac','立讯',null,48.60,0.93,'tech'],
  ['innolight','Zhongji Innolight','中际旭创','300308','SZ','#0c6cb8','旭创',null,412.00,4.20,'ai'],
  ['eoptolink','Eoptolink','新易盛','300502','SZ','#1a73e8','EOP',null,286.00,3.65,'ai'],
  ['inovance','Inovance','汇川技术','300124','SZ','#e60012','汇川',null,72.40,-0.62,'robotics'],
  ['siasun','Siasun Robot','新松机器人','300024','SZ','#00539b','新松',null,18.90,-1.20,'robotics'],
  ['mindray','Mindray','迈瑞医疗','300760','SZ','#2a4d9b','迈瑞',null,226.00,-0.44,'mixed'],
  ['eastmoney','East Money','东方财富','300059','SZ','#e60012','东财',null,22.15,1.27,'financials'],
  ['tencent','Tencent','腾讯控股','0700','HK','#1e5bd6','Tencent','TENCENTB (bStocks)',350.00,-2.56,'tech'],
  ['alibaba','Alibaba','阿里巴巴','9988','HK','#ff6a00','阿里','BABAB (bStocks)',87.35,-1.85,'tech'],
  ['meituan','Meituan','美团','3690','HK','#ffc300','美团',null,98.60,-3.10,'tech'],
  ['xiaomi','Xiaomi','小米集团','1810','HK','#ff6900','mi',null,41.20,-2.35,'tech'],
  ['jd','JD.com','京东集团','9618','HK','#e1251b','JD','JDon (Ondo)',102.50,-3.39,'tech'],
  ['baidu','Baidu','百度集团','9888','HK','#2932e1','百度','BIDUon (Ondo)',64.00,0.39,'ai'],
  ['kuaishou','Kuaishou','快手','1024','HK','#ff4906','快手',null,52.80,-1.75,'tech'],
  ['liauto','Li Auto','理想汽车','2015','HK','#111111','LI','LIon (Ondo)',47.18,-3.75,'ev'],
  ['nio','NIO','蔚来','9866','HK','#111111','NIO',null,28.40,-4.10,'ev'],
  ['xpeng','XPeng','小鹏汽车','9868','HK','#111111','XP',null,62.30,-2.90,'ev'],
  ['hkex','HKEX','香港交易所','0388','HK','#003a70','HKEX',null,352.80,-0.85,'financials'],
  ['ubtech','UBTech Robotics','优必选','9880','HK','#222222','UBT',null,98.00,-4.60,'robotics'],
  ['horizon','Horizon Robotics','地平线机器人','9660','HK','#f39800','地平线',null,7.12,2.30,'robotics'],
  ['minimax','MiniMax','MiniMax','0100','HK','#ff3d6e','MM','MINIMAXB (bStocks)',111.30,-2.54,'ai'],
  ['zhipu','Zhipu AI (Z.ai)','智谱 (Z.ai)','2513','HK','#1d1d1d','Z.AI','ZHIPUB (bStocks)',364.20,1.68,'ai'],
  ['bili','Bilibili','哔哩哔哩','9626','HK','#00a1d6','B站','BILIon (Ondo)',92.20,-2.23,'tech'],
  ['sunny','Sunny Optical','舜宇光学','2382','HK','#005eb8','舜宇',null,64.30,1.10,'ai'],
  ['wuxibio','WuXi Biologics','药明生物','2269','HK','#0072bc','WXB',null,22.40,2.85,'mixed'],
  ['trip','Trip.com','携程集团','9961','HK','#287dfa','Trip',null,512.00,0.62,'consumer'],
  ['pdd','PDD Holdings','拼多多','PDD','US','#e02e24','PDD','PDDon (Ondo)',118.60,-1.20,'consumer'],
  ['baba','Alibaba ADR','阿里巴巴 ADR','BABA','US','#ff6a00','阿里','BABAon (Ondo)',152.40,-1.60,'tech'],
  ['jdus','JD.com ADR','京东 ADR','JD','US','#e1251b','JD','JDon (Ondo)',33.10,-2.80,'tech'],
  ['bidu','Baidu ADR','百度 ADR','BIDU','US','#2932e1','百度','BIDUon (Ondo)',116.20,0.30,'ai'],
  ['lius','Li Auto ADR','理想汽车 ADR','LI','US','#111111','LI','LIon (Ondo)',24.30,-3.50,'ev'],
  ['bilius','Bilibili ADR','哔哩哔哩 ADR','BILI','US','#00a1d6','B站','BILIon (Ondo)',23.70,-2.10,'tech'],
  ['tcom','Trip.com ADR','携程 ADR','TCOM','US','#287dfa','Trip',null,66.10,0.48,'consumer'],
  ['vips','Vipshop','唯品会','VIPS','US','#f10180','VIP',null,17.40,-0.95,'consumer'],
  ['ymm','Full Truck Alliance','满帮集团','YMM','US','#ff7a00','满帮',null,11.20,0.72,'tech'],
  ['qfin','Qfin','奇富科技','QFIN','US','#6a3df0','奇富',null,32.10,-1.15,'financials'],
  ['futu','Futu','富途控股','FUTU','US','#0b6cff','FUTU',null,96.40,1.85,'financials'],
  ['hsai','Hesai','禾赛科技','HSAI','US','#1d1d1d','禾赛',null,21.60,3.20,'robotics'],
  ['mchi','MSCI China ETF','MSCI 中国 ETF','MCHI','US','#1d1d1d','ETF',null,58.90,-0.82,'mixed'],
  ['kweb','China Internet ETF','中概互联 ETF','KWEB','US','#6b2fa0','KWEB',null,35.88,-1.37,'tech'],
  ['ashr','CSI 300 ETF','沪深 300 ETF','ASHR','US','#c8102e','300',null,28.70,-0.60,'mixed'],
];
const STOCKS = S.map(([id, en, zh, code, mkt, color, mark, chain, price, chg, sector]) => ({ id, name: { en, zh }, code, mkt, color, mark, chain, price, chg, sector }));
const SB = Object.fromEntries(STOCKS.map(s => [s.id, s]));
const MKT_LABEL = { SH: { en: 'Shanghai', zh: '上海' }, SZ: { en: 'Shenzhen', zh: '深圳' }, HK: { en: 'Hong Kong', zh: '香港' }, US: { en: 'US-listed', zh: '美股上市' } };
const codeLabel = s => s.mkt === 'HK' ? s.code + '.HK' : s.code;

const INDEXES = [
  { id: 'sci6900', name: { en: 'Shanghai Composite Index', zh: '上证综合指数' }, tk: 'SCI6900', issuer: '0x5a7e…ee3f', ret: 8.32, per: '1Y', bt: false,
    desc: { en: 'Shanghai Composite Index 6900', zh: '上证综合指数 6900' }, m: ['moutai','pingan','icbc','cmb','camb','smic','cyp','longi','hygon','seres','hengrui','zijin','citic','wuxi','kingsoft','fii','cmobile','amec'], n: 19,
    mk: ['SH'], sector: 'mixed', inv: false, fol: 412, made: 20, lvl: 1091.4 },
  { id: 'cnai', name: { en: 'China AI', zh: '中国 AI' }, tk: 'CNAI', ret: -45.25, per: '3M', bt: true,
    desc: { en: 'Foundation models, AI chips and app platforms across Shanghai, Shenzhen and Hong Kong.', zh: '横跨沪、深、港的大模型、AI 芯片与应用平台。' },
    m: ['tencent','alibaba','baidu','camb','iflytek','minimax','zhipu','hygon','kingsoft'], n: 9, mk: ['HK','SH','SZ'], sector: 'ai', inv: false, fol: 1880, made: 9, lvl: 809.07 },
  { id: 'cnev', name: { en: 'China EV', zh: '中国电动车' }, tk: 'CNEV', ret: -39.06, per: '1Y', bt: true,
    desc: { en: 'Leading EV makers and battery suppliers: BYD, CATL, Li Auto, XPeng, NIO.', zh: '领先的电动车厂商与电池供应商：比亚迪、宁德时代、理想、小鹏、蔚来。' },
    m: ['byd','catl','liauto','xpeng','nio','seres','xiaomi'], n: 7, mk: ['SZ','HK','SH'], sector: 'ev', inv: false, fol: 1320, made: 8, lvl: 610.94 },
  { id: 'cnbot', name: { en: 'China Robotics', zh: '中国机器人' }, tk: 'CNBOT', ret: -25.08, per: '1Y', bt: true,
    desc: { en: 'Humanoid robots, servos and actuators, lidar and vision.', zh: '人形机器人、伺服与执行器、激光雷达与视觉。' },
    m: ['ubtech','hsai','inovance','siasun','horizon','sunny','fii','xpeng'], n: 8, mk: ['HK','SZ','US'], sector: 'robotics', inv: false, fol: 990, made: 7, lvl: 749.2 },
  { id: 'cnchip', name: { en: 'China Semiconductors', zh: '中国半导体' }, tk: 'CNCHIP', ret: 20.56, per: '1Y', bt: true,
    desc: { en: 'Foundries, equipment makers and domestic compute chips.', zh: '晶圆代工、设备厂商与国产算力芯片。' },
    m: ['smic','hygon','amec','camb','luxshare','innolight','eoptolink'], n: 7, mk: ['SH','SZ','HK'], sector: 'semis', inv: false, fol: 1540, made: 6, lvl: 2313.17 },
  { id: 'cnopt', name: { en: 'AI Compute · Optics', zh: 'AI 算力 · 光模块' }, tk: 'CNOPT', ret: -10.35, per: '1Y', bt: true,
    desc: { en: 'Data-center optical modules, servers and networking gear.', zh: '数据中心光模块、服务器与网络设备。' },
    m: ['innolight','eoptolink','fii','luxshare','cmobile'], n: 5, mk: ['SZ','SH'], sector: 'ai', inv: false, fol: 760, made: 5, lvl: 896.5 },
  { id: 'hktech6', name: { en: 'HK Tech Big Six', zh: '港股科技六巨头' }, tk: 'HKTECH6', ret: -43.23, per: '1Y', bt: true,
    desc: { en: 'Tencent, Alibaba, Meituan, Xiaomi, JD.com, Kuaishou.', zh: '腾讯、阿里巴巴、美团、小米、京东、快手。' },
    m: ['tencent','alibaba','meituan','xiaomi','jd','kuaishou'], n: 6, mk: ['HK'], sector: 'tech', inv: false, fol: 1710, made: 4, lvl: 567.7 },
  { id: 'cncons', name: { en: 'Consumer Blue Chips', zh: '消费蓝筹' }, tk: 'CNCONS', ret: 2.30, per: '1Y', bt: true,
    desc: { en: 'Baijiu, home appliances and travel.', zh: '白酒、家电与出行。' },
    m: ['moutai','wly','midea','tcom','trip','pdd','vips'], n: 7, mk: ['SH','SZ','US'], sector: 'consumer', inv: false, fol: 640, made: 3, lvl: 1023.0 },
  { id: 'cnfin', name: { en: 'China Financials', zh: '中国金融' }, tk: 'CNFIN', ret: -3.41, per: '1Y', bt: true,
    desc: { en: 'Banks, insurers, brokers and exchanges.', zh: '银行、保险、券商与交易所。' },
    m: ['pingan','icbc','cmb','citic','eastmoney','hkex','qfin','futu'], n: 8, mk: ['SH','SZ','HK','US'], sector: 'financials', inv: false, fol: 520, made: 2, lvl: 965.9 },
  { id: 'adr6', name: { en: 'China ADR Six · On-chain', zh: '中概 ADR 六强 · 链上' }, tk: 'ADR6', ret: -37.95, per: '1Y', bt: true,
    desc: { en: 'Every constituent can be bought on BNB Chain close to its real share price.', zh: '每个成分股都能在 BNB Chain 上以接近真实股价的价格买入。' },
    m: ['baba','pdd','jdus','bidu','lius','bilius'], n: 6, mk: ['US'], sector: 'mixed', inv: true, fol: 1260, made: 1, lvl: 823.48 },
];
const LAUNCH_IDS = ['alibaba','jd','baidu','liauto','bili','tencent','minimax','zhipu'];

/* ------------------------------------------------------------------ helpers */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fmt = (n, d = 2) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (n, d = 2) => (n > 0 ? '+' : '') + n.toFixed(d) + '%';
const cls = n => n >= 0 ? 'up' : 'down';
const hash = str => { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
const gauss = r => { const u = r() || 1e-9, v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

function lum(hex) { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; }
function logo(s) {
  const dark = lum(s.color) > 0.72;
  const len = [...s.mark].reduce((a, c) => a + (c.charCodeAt(0) > 255 ? 1.7 : 1), 0);
  const fs = `--k:${Math.min(1.25, 3.2 / Math.max(len, 2.4)).toFixed(2)}`;
  return `<span class="lg" title="${esc(L(s.name))}" style="background:${s.color};color:${dark ? '#222' : '#fff'};${fs}">${esc(s.mark)}</span>`;
}
function logos(ids, total, show = 6) {
  const list = ids.slice(0, show).map(id => logo(SB[id])).join('');
  const more = total - Math.min(show, ids.length);
  return `<div class="logos">${list}${more > 0 ? `<span class="lg more">+${more}</span>` : ''}</div>`;
}

/* random walk that lands exactly on the target return */
function series(seed, ret, n = 72, vol = 0.035) {
  const r = rng(hash(String(seed)));
  const steps = []; let acc = 0;
  for (let i = 0; i < n; i++) { acc += gauss(r) * vol; steps.push(acc); }
  const target = Math.log(1 + ret / 100);
  return [1, ...steps.map((v, i) => Math.exp(v + (target - acc) * (i + 1) / n))];
}
function spark(vals, up, h = 56, opt = {}) {
  const w = 400, min = Math.min(...vals), max = Math.max(...vals), pad = 4;
  const x = i => (i / (vals.length - 1)) * w;
  const y = v => pad + (1 - (v - min) / ((max - min) || 1)) * (h - pad * 2);
  const pts = vals.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  const line = 'M' + pts.join('L');
  const col = up ? 'var(--up)' : 'var(--down)', fill = up ? 'var(--up-fill)' : 'var(--down-fill)';
  let dashed = '';
  if (opt.split) { // backtest part drawn dashed, the live part solid
    const k = Math.floor(vals.length * opt.split);
    dashed = `<path d="M${pts.slice(0, k + 1).join('L')}" fill="none" stroke="${col}" stroke-width="1.6" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>`;
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" style="height:${h}px"><path d="${line}L${w},${h}L0,${h}Z" fill="${fill}"/>${dashed}<path d="M${pts.slice(k).join('L')}" fill="none" stroke="${col}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
  }
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" style="height:${h}px"><path d="${line}L${w},${h}L0,${h}Z" fill="${fill}"/><path d="${line}" fill="none" stroke="${col}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
}

/* ------------------------------------------------------------------ pixel art (brand colours) */
const BF_MASK = [
  '..XXX.........',
  '.XXXXXX.......',
  'XXXXXXXXX.....',
  'XXXXXXXXXXX...',
  '.XXXXXXXXXXXX.',
  '..XXXXXXXXXXXX',
  '...XXXXXXXXXXX',
  '.....XXXXXXXX.',
  '....XXXXXXXXX.',
  '..XXXXXXXXXXX.',
  '.XXXXXXXXXXX..',
  '.XXXXXXXXX....',
  '..XXXXXX......',
  '...XXX........',
];
const BF_PAL = ['#ffffff', '#ffe3ee', '#ffb8d2', '#ff86b1', '#ff4f93', '#ff2d6f', '#e0173f', '#b5113a', '#7d0c2a'];
function butterfly(cv, seed, px) {
  const r = rng(seed), W = BF_MASK[0].length, H = BF_MASK.length, cols = W * 2 + 1;
  cv.width = cols * px; cv.height = H * px;
  const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
  const shift = r() * 0.4 - 0.1;
  const edge = (x, y) => { for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const row = BF_MASK[y + dy]; if (!row || row[x + dx] !== 'X') return true; } return false; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (BF_MASK[y][x] !== 'X') continue;
    for (const side of [0, 1]) {
      if (edge(x, y) && r() < 0.28) continue;              // ragged outline
      const dist = (W - x) / W, t = Math.min(.999, Math.max(0, dist * .65 + (y / H) * .35 + shift + (r() - .5) * .45));
      g.fillStyle = BF_PAL[Math.floor(t * BF_PAL.length)];
      g.globalAlpha = r() < .12 ? .55 : 1;
      const cx = side ? W + 1 + (W - 1 - x) : x;
      g.fillRect(cx * px, y * px, px, px);
    }
  }
  g.globalAlpha = 1; g.fillStyle = '#4a0a1c';
  for (let y = 3; y < 12; y++) g.fillRect(W * px, y * px, px, px);  // body
  for (let i = 0; i < 6; i++) { // a few stray pixels around the wings
    g.fillStyle = BF_PAL[2 + Math.floor(r() * 5)]; g.globalAlpha = .7;
    g.fillRect(Math.floor(r() * cols) * px, Math.floor(r() * H) * px, px, px);
  }
  g.globalAlpha = 1;
}
function bfly(seed, px, style) { return `<canvas class="bf pix" data-bf="${seed}" data-px="${px}" style="${style}"></canvas>`; }

function pixelPanel(cv) {
  const box = cv.getBoundingClientRect(); if (!box.width) return;
  const s = 14, cw = Math.ceil(box.width / s), ch = Math.ceil(box.height / s);
  cv.width = cw * s; cv.height = ch * s;
  const g = cv.getContext('2d'), r = rng(77);
  const stops = [[255, 214, 230], [255, 140, 182], [255, 61, 139], [224, 23, 63], [158, 15, 47]];
  const mix = tt => { tt = Math.max(0, Math.min(.999, tt)); const f = tt * (stops.length - 1), i = Math.floor(f), k = f - i, a = stops[i], b = stops[i + 1]; return `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * k)).join(',')})`; };
  for (let y = 0; y < ch; y++) {
    const start = Math.floor(r() * 3);
    for (let x = 0; x < cw; x++) {
      if (x < start) continue;
      g.fillStyle = mix(x / cw * .55 + y / ch * .45 + (r() - .5) * .22);
      g.fillRect(x * s, y * s, s, s);
    }
  }
}

/* market glyphs: dark pixels on white, red accent (R) */
const GLYPH = {
  SH: ['.......R........','.......X........','......XXX.......','.....XXRXX......','......XXX.......','.......X........','....X..X..X.....','....XXXRXXX.....','.....XXXXX......','......XXX.......','.......X........','......XXX.......','.....XX.XX......','....XX...XX.....','...XXXXXXXXX....'],
  SZ: ['..........R.....','..XX......X.....','..XX......XX....','..XX..R...XX.XX.','..XX..X...XX.XX.','..XX.XXX..XX.XX.','..XX.XXX..XX.XX.','..XX.XXX..XX.XX.','R.XX.XXX..XX.XX.','X.XX.XXX..XX.XX.','X.XX.XXX..XX.XX.','X.XX.XXX..XX.XX.','X.XX.XXX..XX.XX.','XXXXXXXXXXXXXXXX'],
  HK: ['.......R........','......XX........','......XXX.......','.....X.XX.......','.....XX.XX......','....XXX..X......','....X.XX.XX.....','....XX.XX.X.....','...XXXX.XX.X....','...X.XXX.XX.X...','...XX.XXX.XXX...','...XXX.XXX.XX...','...XXXXXXXXXX...','..XXXXXXXXXXXX..'],
  US: ['..R..........R..','..XX........XX..','...XX..XX..XX...','....XXXXXXXX....','.....XXXXXX.....','..XXXXXXXXXXXX..','.XXXXXXRRXXXXXX.','XXX..XXXXXX..XXX','.....XXXXXX.....','.....XX..XX.....','....XX....XX....','....X......X....','...XX......XX...','...X........X...'],
};
function glyph(k, size = 46) {
  const g = GLYPH[k], h = g.length, w = g[0].length; let r = '';
  g.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') r += `<rect x="${x}" y="${y}" width="1" height="1" fill="${c === 'R' ? '#e0173f' : '#1d1d1d'}"/>`; }));
  return `<svg width="${size}" height="${size}" viewBox="-1 -1 ${w + 2} ${h + 2}" shape-rendering="crispEdges">${r}</svg>`;
}

/* ------------------------------------------------------------------ views */
const brandMark = `<span class="logo-mark"><span class="br">[</span><i>梅</i><span class="br">]</span></span>`;

function indexCard(ix) {
  const issuer = ix.issuer ? ix.issuer : t('official');
  const per = t('per')[ix.per] + (ix.bt ? ' · ' + t('backtest') : '');
  const mk = ix.mk.map(m => L(MKT_LABEL[m])).join(' · ');
  return `<article class="icard" data-ix="${ix.id}" tabindex="0">
    <div class="top">
      <div><h3>${esc(L(ix.name))}</h3><div class="tk">$${ix.tk} · ${esc(issuer)}</div></div>
      <div><div class="pct ${cls(ix.ret)}">${pct(ix.ret)}</div><div class="per">${per}</div></div>
    </div>
    <div class="desc">${esc(L(ix.desc))}</div>
    <div class="ch">${spark(series(ix.id, ix.ret), ix.ret >= 0, 56)}</div>
    <div class="row">${logos(ix.m, ix.n)}<span class="badge ${ix.inv ? 'inv' : ''}">${ix.inv ? t('investable') : t('tracking')}</span></div>
    <div class="ft"><span>${mk}<span class="cnt">${t('constituents', ix.n)}</span></span><span class="v">${t('view')} →</span></div>
  </article>`;
}

function viewHome() {
  const heroIx = ['cnai', 'adr6', 'cnchip'].map(id => INDEXES.find(i => i.id === id));
  const ticks = [['tick.sse', 3882.82, -0.56], ['tick.szse', 12491.46, -1.27], ['tick.hsi', 25388.85, -0.44], ['tick.hscei', 8874.86, -0.46], ['tick.kweb', 35.88, -1.37], ['tick.cnh', 7.086, 0.02]];
  const pool = STOCKS.filter((_, i) => i % 2 === 0), pool2 = STOCKS.filter((_, i) => i % 2 === 1);
  const chip = s => `<div class="chip">${logo(s)}<div><span class="n">${esc(L(s.name))}</span><span class="c">${codeLabel(s)} · ${L(MKT_LABEL[s.mkt])}</span></div><span class="p ${cls(s.chg)}">${pct(s.chg)}</span></div>`;
  const row = arr => { const h = arr.map(chip).join(''); return h + h; };
  const counts = m => STOCKS.filter(s => s.mkt === m).length;
  const off = ['cnai', 'cnev', 'cnbot', 'cnchip', 'cnopt', 'hktech6'].map(id => INDEXES.find(i => i.id === id));
  return `
  <section class="hero noise">
    <div class="grid-v"></div>
    ${bfly(11, 9, 'left:calc(50% + 170px);top:150px;width:110px;transform:rotate(-18deg)')}
    ${bfly(23, 7, 'right:calc(50% - 640px);top:520px;width:96px;transform:rotate(14deg);opacity:.95')}
    <div class="wrap hero-in">
      <div>
        <a class="pill" href="${X_URL}" target="_blank" rel="noopener"><svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M18.9 2H22l-7.2 8.2L23 22h-6.6l-5.1-6.7L5.4 22H2.3l7.7-8.8L1.6 2h6.8l4.6 6.1L18.9 2Z"/></svg>${esc(t('follow'))} <span class="arr">↗</span></a>
        <h1>${t('hero.t')}</h1>
        <p class="sub">${t('hero.s')}</p>
        <div class="ctas"><a class="btn btn-light" href="#/indexes">${t('browse')} <span class="arr">↗</span></a><a class="btn btn-ghost" href="#/create">${t('createIndex')}</a></div>
      </div>
      <div class="hero-cards">
        ${heroIx.map(ix => `<a class="hcard" href="#/indexes">
          <div class="t"><span>${esc(L(ix.name))}</span><span class="badge ${ix.inv ? 'inv' : ''}">${ix.inv ? t('investable') : t('tracking')}</span></div>
          <div class="v"><span>${fmt(ix.lvl)}</span><small class="${cls(ix.ret)}">${pct(ix.ret)}</small></div>
          <div class="ch">${spark(series(ix.id + 'h', ix.ret), ix.ret >= 0, 44)}</div>
          ${logos(ix.m, ix.n, 7)}
        </a>`).join('')}
      </div>
    </div>
    <div class="tick-row"><div class="wrap">${ticks.map(([k, v, c]) => `<span>${t(k)}<b>${fmt(v, v < 10 ? 4 : 2)}</b><span class="${cls(c)}">${pct(c)}</span></span>`).join('')}</div></div>
  </section>

  <section class="strip" id="markets">
    <div class="wrap"><div class="lbl">${t('strip.lbl')}</div></div>
    <div class="marq">${row(pool)}</div>
    <div class="marq rev">${row(pool2)}</div>
  </section>

  <section class="band band-1 noise">
    <div class="place-card">
      ${bfly(31, 10, 'right:60px;top:30px;width:150px;transform:rotate(16deg)')}
      ${bfly(47, 8, 'right:150px;top:170px;width:110px;transform:rotate(-12deg)')}
      ${bfly(5, 9, 'right:40px;top:300px;width:130px;transform:rotate(8deg)')}
      <h2>${t('place.t')}</h2>
      <div class="stats">
        <div><b>37</b><span>${t('place.s1')}</span></div>
        <div><b>29</b><span>${t('place.s2')}</span></div>
        <div><b>29</b><span>${t('place.s3')}</span></div>
        <div><b>10</b><span>${t('place.s4')}</span></div>
      </div>
      <p>${t('place.p1')}</p>
      <p>${t('place.p2')}</p>
    </div>
  </section>

  <section class="sec">
    <div class="wrap">
      <div class="sec-h"><h2>${t('tri.t')}</h2><p>${t('tri.s')}</p></div>
      <div class="tri">
        <div class="tcard"><h3>${t('tri.1')}</h3><p>${t('tri.1s')}</p>
          <div class="term"><div class="th"><span>$ cn-ai.index</span><span class="dim">●●●</span></div>
            <div><span class="k">index</span> ${esc(L(INDEXES[1].name))} <span class="dim">($CNAI)</span> <span class="r">●</span></div>
            <div>&nbsp; ${esc(L(SB.tencent.name))} <span class="r">15%</span> <span class="dim">│ ${L(MKT_LABEL.HK)}</span></div>
            <div>&nbsp; ${esc(L(SB.camb.name))} <span class="r">15%</span> <span class="dim">│ STAR</span></div>
            <div>&nbsp; ${esc(L(SB.zhipu.name))} <span class="r">10%</span> <span class="dim">│ ${L(MKT_LABEL.HK)}</span></div>
            <div>&nbsp; ${esc(L(SB.iflytek.name))} <span class="r">10%</span> <span class="dim">│ ${L(MKT_LABEL.SZ)}</span></div>
            <div class="dim">&nbsp; + 5 …</div>
            <div class="note">980 → 1000<small>${t('term.1n')}</small></div>
          </div>
          <div class="tfoot"><span class="logo">${brandMark} MEI</span><span>${t('tri.f1')}</span></div></div>
        <div class="tcard"><h3>${t('tri.2')}</h3><p>${t('tri.2s')}</p>
          <div class="term"><div class="th"><span>● ${t('term.buy')}</span><span class="tag">$ADR6</span></div>
            <div>USDT <span class="k">→</span> BABAon <span class="r">25%</span> <span class="dim">~$38.10</span></div>
            <div>USDT <span class="k">→</span> PDDon &nbsp;<span class="r">25%</span> <span class="dim">~$29.65</span></div>
            <div>USDT <span class="k">→</span> JDon &nbsp;&nbsp;<span class="r">15%</span> <span class="dim">~$8.28</span></div>
            <div>USDT <span class="k">→</span> BIDUon <span class="r">15%</span> <span class="dim">~$17.43</span></div>
            <div class="note">${t('term.2n')}<small>${t('term.2s')}</small></div>
          </div>
          <div class="tfoot"><span class="logo">${brandMark} MEI</span><span>${t('tri.f2')}</span></div></div>
        <div class="tcard"><h3>${t('tri.3')}</h3><p>${t('tri.3s')}</p>
          <div class="term"><div class="th"><span>✓ ${t('term.rec')}</span><span class="tag">⊕ ${t('term.lock')}</span></div>
            <div><span class="k">${t('term.long')}</span> ${esc(L(INDEXES[0].name))} · 30d</div>
            <div>${t('term.entry')} <span class="dim">3,882.74</span></div>
            <div>${t('term.now')} <span class="r">+2.18%</span></div>
            <div class="dim">────────────</div>
            <div class="note">${t('term.3n')}<small>${t('term.3s')}</small></div>
          </div>
          <div class="tfoot"><span class="logo">${brandMark} MEI</span><span>${t('tri.f3')}</span></div></div>
      </div>
    </div>
  </section>

  <section class="band band-2 noise">
    <div class="grid-v"></div>
    <div class="wrap">
      <h2>${t('mk.t')}</h2>
      <div class="mkts">
        ${['SH', 'SZ', 'HK', 'US'].map(m => `<div class="mkt"><span class="ic">${glyph(m)}</span><div><div class="nm">${t('mk.' + m)}<small>${t('stocks', counts(m))}</small></div><div class="ds">${t('mk.' + m + 'd')}</div></div></div>`).join('')}
      </div>
    </div>
  </section>

  <section class="sec home-idx">
    <div class="wrap">
      <div class="sec-h"><h2>${t('off.t')}</h2><div class="r"><p>${t('off.s')}</p><a class="allbtn" href="#/indexes">${t('allIdx')} ↗</a></div></div>
      <div class="grid3">${off.map(indexCard).join('')}</div>
    </div>
  </section>

  <section class="wrap" id="calls" style="padding-bottom:60px">
    <div class="calls">
      <div class="l">
        <h2>${t('calls.t')}</h2>
        <p>${t('calls.s')}</p>
        <div class="b"><button class="btn btn-dark" data-soon>${t('makeCall')}</button><button class="btn btn-out" data-soon>${t('leaderboard')}</button></div>
      </div>
      <div class="r"><canvas class="pix" id="callsPix"></canvas>
        <div class="board">
          <div class="bh"><span>${t('board.t')}</span><span>${t('board.f')}</span></div>
          <div class="br2">
            <canvas class="pix" data-bf="91" data-px="2" style="width:34px"></canvas>
            <div><div class="who">0x3e1b…7d2a · ${t('board.who')}</div>
              <div class="what"><span class="lbl2 long">${t('term.long')}</span><span class="lbl2 idx">${esc(L(INDEXES[0].name))}</span><span class="lbl2 ty">${t('nav.indexes')}</span><span class="who">${t('term.entry')} 3,882.74</span></div>
              <div class="tgt">${t('board.tgt')}</div></div>
            <div class="res down">-1.95%<small>${t('board.cur')}</small></div>
          </div>
          <div class="cm">${t('board.cm')}</div>
        </div>
      </div>
    </div>
  </section>

  <section class="wrap" style="padding:60px 0 100px">
    <div class="cta">
      ${bfly(61, 10, 'left:40px;top:20px;width:160px;transform:rotate(-14deg)')}
      ${bfly(73, 9, 'right:30px;bottom:20px;width:140px;transform:rotate(18deg)')}
      <div class="k">${brandMark} ${t('cta.k')}</div>
      <h2>${t('cta.t')}</h2>
      <a class="btn btn-dark" href="#/create">${t('start')} →</a>
    </div>
  </section>`;
}

/* explorer */
const ex = { tab: 'trending', sector: 'all', mkt: 'all', q: '' };
function viewExplorer() {
  const tabs = ['trending', 'followed', 'returns', 'investable', 'newest'];
  return `<section class="page"><div class="wrap">
    <div class="page-h"><div><h1>${t('ex.t')}</h1><p class="lead">${t('ex.s')}</p></div><a class="btn btn-light" href="#/create">${t('createIndex')} <span class="arr">↗</span></a></div>
    <div class="tools">
      <div class="tabs">${tabs.map(k => `<button data-tab="${k}" class="${ex.tab === k ? 'on' : ''}">${t('tab.' + k)}</button>`).join('')}</div>
      <select class="sel" id="exSector" style="width:150px"><option value="all">${t('sec.all')}</option>${Object.entries(t('sectors')).map(([k, v]) => `<option value="${k}" ${ex.sector === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <select class="sel" id="exMkt"><option value="all">${t('mkt.all')}</option>${['SH', 'SZ', 'HK', 'US'].map(m => `<option value="${m}" ${ex.mkt === m ? 'selected' : ''}>${L(MKT_LABEL[m])}</option>`).join('')}</select>
      <label class="isearch"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="exQ" placeholder="${esc(t('ex.q'))}" value="${esc(ex.q)}"></label>
    </div>
    <div class="grid3" id="exGrid"></div>
  </div></section>`;
}
function renderExplorerGrid() {
  const q = ex.q.trim().toLowerCase();
  let list = INDEXES.filter(ix =>
    (ex.sector === 'all' || ix.sector === ex.sector) &&
    (ex.mkt === 'all' || ix.mk.includes(ex.mkt)) &&
    (!q || [ix.name.en, ix.name.zh, ix.tk, ix.desc.en, ix.desc.zh].some(v => v.toLowerCase().includes(q)) || ix.m.some(id => [SB[id].name.en, SB[id].name.zh, SB[id].code].some(v => v.toLowerCase().includes(q)))));
  if (ex.tab === 'followed') list = [...list].sort((a, b) => b.fol - a.fol);
  if (ex.tab === 'returns') list = [...list].sort((a, b) => b.ret - a.ret);
  if (ex.tab === 'investable') list = list.filter(i => i.inv);
  if (ex.tab === 'newest') list = [...list].sort((a, b) => b.made - a.made);
  $('#exGrid').innerHTML = list.length ? list.map(indexCard).join('') : `<div class="empty">${t('ex.none')}</div>`;
}

/* launch */
const la = { sel: 'alibaba', name: '', tk: '', desc: '', x: '', tg: '', web: '', img: '', buy: '' };
const tokOf = s => s.chain.split(' ')[0];
function viewLaunch() {
  return `<section class="page"><div class="wrap">
    <div class="page-h"><div><h1>${t('la.t')}</h1><p class="lead">${t('la.s')}</p></div></div>
    <div class="two">
      <div>
        <div class="panel"><div class="ph"><h2>${t('la.1')}</h2><span class="hint">${t('la.1h')}</span></div>
          <div id="laList">${LAUNCH_IDS.map(id => { const s = SB[id]; return `<button class="srow ${la.sel === id ? 'on' : ''}" data-pick="${id}">${logo(s)}<div><div class="nm">${esc(L(s.name))}</div><div class="cd">${codeLabel(s)} · ${t('onchain')} ${esc(s.chain)}</div></div><div class="pr"><div>HK$${fmt(s.price)}</div><div class="${cls(s.chg)}">${pct(s.chg)}</div></div></button>`; }).join('')}</div>
        </div>
        <div class="panel"><div class="ph"><h2>${t('la.2')}</h2></div>
          <div style="display:flex;gap:14px;align-items:flex-start">
            <label class="upl" id="upl">${la.img ? `<img src="${la.img}" alt="">` : ''}<span>${t('upload')}<small>${t('uploadS')}</small></span><input type="file" accept="image/*" id="laImg" hidden></label>
            <div style="flex:1">
              <div class="f-row" style="grid-template-columns:1fr 140px">
                <div><div class="f-lbl">${t('name')}<span id="laNameC">${la.name.length}/64</span></div><input class="fld" id="laName" maxlength="64" placeholder="${esc(t('la.nameph'))}" value="${esc(la.name)}"></div>
                <div><div class="f-lbl">${t('ticker')}</div><input class="fld mono" id="laTk" maxlength="10" placeholder="ALIYUN" value="${esc(la.tk)}"></div>
              </div>
              <div class="f-row"><div><div class="f-lbl">${t('desc')}<span id="laDescC">${la.desc.length}/280</span></div><textarea class="fld" id="laDesc" maxlength="280">${esc(la.desc)}</textarea></div></div>
            </div>
          </div>
          <div class="f-row" style="grid-template-columns:repeat(3,1fr);margin:4px 0 0">
            <div><div class="f-lbl">X<span>${t('optional')}</span></div><input class="fld" data-la="x" placeholder="https://x.com/…" value="${esc(la.x)}"></div>
            <div><div class="f-lbl">Telegram<span>${t('optional')}</span></div><input class="fld" data-la="tg" placeholder="https://t.me/…" value="${esc(la.tg)}"></div>
            <div><div class="f-lbl">Website<span>${t('optional')}</span></div><input class="fld" data-la="web" placeholder="https://…" value="${esc(la.web)}"></div>
          </div>
        </div>
        <div class="panel"><div class="ph"><h2>${t('la.3')} <small>${t('la.3o')}</small></h2><span class="hint">${t('la.3h')}</span></div>
          <div class="f-lbl"><span style="color:var(--ink)" id="laPay"></span><span id="laBal"></span></div>
          <input class="fld" id="laBuy" inputmode="decimal" placeholder="0" style="font-size:20px;padding:14px" value="${esc(la.buy)}">
          <p class="note2" id="laGet" style="margin:14px 0 0"></p>
        </div>
      </div>
      <aside class="panel prev" id="laPrev"></aside>
    </div>
  </div></section>`;
}
function renderLaunchDyn() {
  const s = SB[la.sel], sym = tokOf(s);
  $('#laPay').textContent = `${t('pay')} ${sym}`;
  $('#laBal').textContent = `${t('balance')} ${wallet ? '0' : '—'} · 1 ${sym} ≈ $${fmt(s.price * 1.0078)}`;
  $('#laGet').innerHTML = t('la.get', sym, L(s.name));
  const nm = la.name.trim() || t('untitled'), tk = la.tk.trim() || 'SYMBOL';
  $('#laPrev').innerHTML = `<h2>${t('pv.t')}</h2>
    <div class="pt"><div class="q ${la.img ? 'has' : ''}">${la.img ? `<img src="${la.img}" alt="">` : '?'}</div><div><div style="font-size:15px">${esc(nm)}</div><div class="mono" style="font-size:11px;color:var(--ink-2)">$${esc(tk)} / ${sym}</div></div></div>
    <div class="kv"><div><span>${t('supply')}</span><b>1B</b></div><div><span>${t('mcap')}</span><b>≈ $5,000</b></div><div><span>${t('fee')}</span><b>0.005 BNB</b></div><div><span>${t('share')}</span><b>50%</b></div></div>
    <ul><li>${t('pv.b1', sym)}</li><li>${t('pv.b2')}</li><li>${t('pv.b3')}</li><li>${t('pv.b4')}</li></ul>
    <button class="big" id="laGo">${wallet ? t('launchBtn') : t('connect')} <span class="arr">↗</span></button>`;
}

/* create index */
const cr = { name: '', tk: '', sector: 'mixed', sum: '', th: '', tab: 'all', q: '', picks: [] };
function viewCreate() {
  const tabs = [['all', t('all')], ['SH', 'SH'], ['SZ', 'SZ'], ['HK', 'HK'], ['US', lang === 'zh' ? '美股' : 'US-listed'], ['chain', t('cr.tradable')]];
  return `<section class="page"><div class="wrap">
    <div class="page-h"><div><h1>${t('cr.t')}</h1><p class="lead">${t('cr.s')}</p></div></div>
    <div class="two" style="grid-template-columns:1fr 420px">
      <div>
        <div class="panel"><div class="ph"><h2>${t('cr.1')}</h2></div>
          <div class="f-row" style="grid-template-columns:1fr 150px 130px">
            <div><div class="f-lbl">${t('name')}<span id="crNameC">${cr.name.length}/24</span></div><input class="fld" id="crName" maxlength="24" placeholder="${esc(t('cr.nameph'))}" value="${esc(cr.name)}"></div>
            <div><div class="f-lbl">${t('ticker')}</div><input class="fld mono" id="crTk" maxlength="8" placeholder="CNAPP" value="${esc(cr.tk)}"></div>
            <div><div class="f-lbl">${t('sector')}</div><select class="fld" id="crSector">${Object.entries(t('sectors')).map(([k, v]) => `<option value="${k}" ${cr.sector === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
          </div>
          <div class="f-row"><div><div class="f-lbl">${t('summary')}<span id="crSumC">${cr.sum.length}/80</span></div><input class="fld" id="crSum" maxlength="80" value="${esc(cr.sum)}"></div></div>
          <div class="f-row" style="margin:0"><div><div class="f-lbl">${t('thesis')}<span id="crThC">${cr.th.length}/1200</span></div><textarea class="fld" id="crTh" maxlength="1200" style="min-height:110px" placeholder="${esc(t('cr.thph'))}">${esc(cr.th)}</textarea></div></div>
        </div>
        <div class="panel"><div class="ph"><h2>${t('cr.2')}</h2><span class="hint" id="crCount">${t('cr.2h', cr.picks.length)}</span></div>
          <div class="ph" style="margin-bottom:12px">
            <div class="ctabs">${tabs.map(([k, v]) => `<button data-ctab="${k}" class="${cr.tab === k ? 'on' : ''}">${v}</button>`).join('')}</div>
            <label class="isearch" style="background:#fafafa;border-color:#e4e4e4;width:220px"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="crQ" style="color:var(--ink)" placeholder="${esc(t('cr.q'))}" value="${esc(cr.q)}"></label>
          </div>
          <div class="pick" id="crPick"></div>
        </div>
        <div class="panel"><div class="ph"><h2>${t('cr.3')}</h2><div class="wbtns"><button id="crEq">${t('equal')}</button><button id="crNorm">${t('normalize')}</button></div></div>
          <div id="crW"></div>
        </div>
      </div>
      <aside class="panel" id="crPrev"></aside>
    </div>
  </div></section>`;
}
function renderPick() {
  const q = cr.q.trim().toLowerCase();
  const list = STOCKS.filter(s => (cr.tab === 'all' || (cr.tab === 'chain' ? !!s.chain : s.mkt === cr.tab)) && (!q || [s.name.en, s.name.zh, s.code].some(v => v.toLowerCase().includes(q))));
  $('#crPick').innerHTML = list.map(s => { const on = cr.picks.some(p => p.id === s.id); return `<button class="pk ${on ? 'on' : ''}" data-add="${s.id}">${logo(s)}<div style="min-width:0"><div class="nm">${esc(L(s.name))}</div><div class="cd">${s.code} · ${L(MKT_LABEL[s.mkt])}${s.chain ? `<span class="ch2">${t('onchain')}</span>` : ''}</div></div><span class="pl">${on ? '✓' : '+'}</span></button>`; }).join('') || `<div class="empty" style="color:#999">—</div>`;
}
function renderWeights() {
  const n = cr.picks.length, ok = n >= 2;
  $('#crCount').textContent = t('cr.2h', n);
  $('#crEq').disabled = !ok; $('#crNorm').disabled = !ok;
  $('#crW').innerHTML = !ok && !n ? `<p class="note2" style="margin:0">${t('cr.3e')}</p>` :
    (n < 2 ? `<p class="note2" style="margin:0 0 8px">${t('cr.3e')}</p>` : '') +
    cr.picks.map(p => { const s = SB[p.id]; return `<div class="wl" data-w="${p.id}">${logo(s)}<div><div>${esc(L(s.name))}</div><div class="note2">${s.code} · ${L(MKT_LABEL[s.mkt])}</div></div><input type="range" min="0" max="100" step="1" value="${p.w}"><input type="number" min="0" max="100" step="1" value="${p.w}"><button class="x" data-del="${p.id}" aria-label="remove">×</button></div>`; }).join('');
}
function renderCreatePrev() {
  const n = cr.picks.length, total = Math.round(cr.picks.reduce((a, p) => a + (+p.w || 0), 0) * 100) / 100, short = Math.round((100 - total) * 100) / 100;
  const tradable = cr.picks.filter(p => SB[p.id].chain).length, inv = n >= 2 && tradable === n;
  const pal = ['#e0173f', '#ff3d8b', '#ff86b1', '#9e0f2f', '#ffb8d2', '#c2185b', '#ff5c7a', '#6d0b24', '#ffd6e5', '#f06292'];
  let a0 = -Math.PI / 2, segs = '';
  const R = 60, cx = 71, cy = 71;
  cr.picks.forEach((p, i) => {
    const frac = Math.max(0, +p.w || 0) / Math.max(100, total); if (!frac) return;
    const a1 = a0 + frac * Math.PI * 2, large = a1 - a0 > Math.PI ? 1 : 0;
    if (frac >= .9999) segs += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${pal[i % pal.length]}" stroke-width="20"/>`;
    else segs += `<path d="M${cx + R * Math.cos(a0)},${cy + R * Math.sin(a0)}A${R},${R} 0 ${large} 1 ${cx + R * Math.cos(a1)},${cy + R * Math.sin(a1)}" fill="none" stroke="${pal[i % pal.length]}" stroke-width="20"/>`;
    a0 = a1;
  });
  let bt = `<div class="area">${t('bt.e')}</div>`, st = ['—', '—', '—'];
  if (n >= 2 && total > 0) {
    const N = 250, comp = new Array(N + 1).fill(0);
    cr.picks.forEach(p => { const s = SB[p.id], v = series('bt' + p.id, s.chg * 6 + (hash(p.id) % 40) - 18, N, 0.02); v.forEach((x, i) => comp[i] += x * (+p.w || 0) / total); });
    const r1y = (comp[N] / comp[0] - 1) * 100, r3m = (comp[N] / comp[N - 63] - 1) * 100;
    let sq = 0; for (let i = 1; i <= N; i++) { const d = Math.log(comp[i] / comp[i - 1]); sq += d * d; }
    const vol = Math.sqrt(sq / N * 252) * 100;
    bt = `<div style="height:180px;display:flex;align-items:center">${spark(comp, r1y >= 0, 170)}</div>`;
    st = [`<span class="${cls(r3m)}">${pct(r3m)}</span>`, `<span class="${cls(r1y)}">${pct(r1y)}</span>`, vol.toFixed(1) + '%'];
  }
  const ready = n >= 2 && n <= 20 && short === 0 && cr.name.trim() && cr.tk.trim();
  $('#crPrev').innerHTML = `<div class="ph"><h2>${t('preview')}</h2><span class="hint">${esc(cr.name.trim() || t('untitled'))}</span></div>
    <div class="donut"><div class="ring"><svg width="142" height="142"><circle cx="71" cy="71" r="60" fill="none" stroke="#f0f0f0" stroke-width="20"/>${segs}</svg><div class="c"><div><b class="${short === 0 ? '' : 'up'}">${total}%</b><small>${t('total')}</small></div></div></div>
      <div class="info"><div class="${short === 0 ? 'ok' : 'warn'}">${t('pv.w', total, short)}</div><div>${t('pv.n', n)}</div><div>${t('pv.c', tradable, n, inv)}</div></div></div>
    <div class="bt">${t('bt.t')}${bt}<div class="bstats"><div>3M<b>${st[0]}</b></div><div>1Y<b>${st[1]}</b></div><div>${t('vol')}<b>${st[2]}</b></div></div></div>
    <div class="pub"><button class="big" id="crPub" ${ready ? '' : 'disabled'}>${t('publish')} <span class="arr">↗</span></button>${ready ? '' : `<p class="note2" style="margin:8px 0 0;text-align:center">${t('pub.need')}</p>`}</div>`;
}

/* ------------------------------------------------------------------ router */
let route = '';
function render() {
  const raw = (location.hash.replace(/^#\/?/, '') || '').split('?')[0];
  const map = { '': 'home', indexes: 'indexes', launch: 'launch', create: 'create', markets: 'home', calls: 'home', trade: 'indexes', revenue: 'home' };
  const view = map[raw] ?? 'home';
  if (raw === 'trade') ex.tab = 'investable';
  const app = $('#app');
  app.innerHTML = view === 'home' ? viewHome() : view === 'indexes' ? viewExplorer() : view === 'launch' ? viewLaunch() : viewCreate();
  if (view === 'indexes') renderExplorerGrid();
  if (view === 'launch') renderLaunchDyn();
  if (view === 'create') { renderPick(); renderWeights(); renderCreatePrev(); }
  paintPixels();
  $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.route === raw || (raw === 'create' && a.dataset.route === 'indexes')));
  if (raw === 'markets' || raw === 'calls') requestAnimationFrame(() => document.getElementById(raw)?.scrollIntoView({ block: 'start' }));
  else if (route !== raw) window.scrollTo(0, 0);
  if (raw === 'revenue') toast(t('soon'));
  route = raw;
}
function paintPixels() {
  $$('canvas[data-bf]').forEach(c => butterfly(c, +c.dataset.bf, +c.dataset.px));
  const cp = $('#callsPix'); if (cp) pixelPanel(cp);
}

function applyStatic() {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.title = lang === 'zh' ? 'MEI 梅 — 构建你相信的市场' : 'MEI — Build the market you believe in';
  $$('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  $$('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
  $$('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  $$('.lang button').forEach(b => b.classList.toggle('on', b.dataset.lang === lang));
  $$('.xhandle').forEach(el => el.textContent = '@' + CONFIG.xHandle);
  $('#xlink').href = X_URL;
  const xf = $('.xfoot'); xf.href = X_URL; xf.textContent = `X · @${CONFIG.xHandle} ↗`;
  setWalletLabel();
}

/* ------------------------------------------------------------------ wallet */
let wallet = null;
const short = a => a.slice(0, 6) + '…' + a.slice(-4);
function setWalletLabel() { $('#wallet').textContent = wallet ? short(wallet) : t('connect'); }
async function connect() {
  if (wallet) return true;
  if (!window.ethereum) { toast(t('noWallet')); return false; }
  try {
    const [a] = await window.ethereum.request({ method: 'eth_requestAccounts' });
    wallet = a; setWalletLabel(); toast(t('connected'));
    if (route === 'launch') renderLaunchDyn();
    return true;
  } catch { toast(t('rejected')); return false; }
}

/* ------------------------------------------------------------------ toast */
let tt;
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('show'), 2400); }

/* ------------------------------------------------------------------ events */
document.addEventListener('click', e => {
  const el = e.target.closest('button, a, [data-ix]'); if (!el) return;
  if (el.matches('[data-lang]')) { lang = el.dataset.lang; localStorage.setItem('mei.lang', lang); applyStatic(); const y = scrollY; render(); scrollTo(0, y); return; }
  if (el.id === 'wallet') { connect(); return; }
  if (el.matches('[data-soon]')) { e.preventDefault(); toast(t('soon')); return; }
  if (el.matches('[data-tab]')) { ex.tab = el.dataset.tab; $$('[data-tab]').forEach(b => b.classList.toggle('on', b === el)); renderExplorerGrid(); return; }
  if (el.matches('[data-ix]')) { if (route === 'indexes' || route === 'trade') toast(t('detailSoon')); else location.hash = '#/indexes'; return; }
  if (el.matches('[data-pick]')) { la.sel = el.dataset.pick; $$('[data-pick]').forEach(b => b.classList.toggle('on', b === el)); renderLaunchDyn(); return; }
  if (el.id === 'laGo') { if (!wallet) connect(); else if (!la.name.trim() || !la.tk.trim()) { $('#laName').focus(); } else toast(t('launched')); return; }
  if (el.matches('[data-ctab]')) { cr.tab = el.dataset.ctab; $$('[data-ctab]').forEach(b => b.classList.toggle('on', b === el)); renderPick(); return; }
  if (el.matches('[data-add]')) {
    const id = el.dataset.add, i = cr.picks.findIndex(p => p.id === id);
    if (i >= 0) cr.picks.splice(i, 1); else if (cr.picks.length >= 20) { toast(t('maxPick')); return; } else cr.picks.push({ id, w: 0 });
    renderPick(); renderWeights(); renderCreatePrev(); return;
  }
  if (el.matches('[data-del]')) { cr.picks = cr.picks.filter(p => p.id !== el.dataset.del); renderPick(); renderWeights(); renderCreatePrev(); return; }
  if (el.id === 'crEq') { const n = cr.picks.length, b = Math.floor(10000 / n) / 100; cr.picks.forEach((p, i) => p.w = i === 0 ? Math.round((100 - b * (n - 1)) * 100) / 100 : b); renderWeights(); renderCreatePrev(); return; }
  if (el.id === 'crNorm') {
    const tot = cr.picks.reduce((a, p) => a + (+p.w || 0), 0);
    if (!tot) { $('#crEq').click(); return; }
    cr.picks.forEach(p => p.w = Math.round((+p.w || 0) / tot * 10000) / 100);
    const diff = Math.round((100 - cr.picks.reduce((a, p) => a + p.w, 0)) * 100) / 100; cr.picks[0].w = Math.round((cr.picks[0].w + diff) * 100) / 100;
    renderWeights(); renderCreatePrev(); return;
  }
  if (el.id === 'crPub') { connect().then(ok => ok && toast(t('published'))); return; }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches('[data-ix]')) e.target.click();
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#gsearch').focus(); }
  if (e.key === 'Enter' && e.target.id === 'gsearch') { ex.q = e.target.value; ex.tab = 'trending'; if (route === 'indexes') { $('#exQ').value = ex.q; renderExplorerGrid(); } else location.hash = '#/indexes'; }
});
document.addEventListener('input', e => {
  const el = e.target, id = el.id;
  if (id === 'exQ') { ex.q = el.value; renderExplorerGrid(); }
  if (id === 'laName') { la.name = el.value; $('#laNameC').textContent = `${el.value.length}/64`; renderLaunchDyn(); }
  if (id === 'laTk') { el.value = el.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); la.tk = el.value; renderLaunchDyn(); }
  if (id === 'laDesc') { la.desc = el.value; $('#laDescC').textContent = `${el.value.length}/280`; }
  if (el.dataset.la) la[el.dataset.la] = el.value;
  if (id === 'laBuy') { el.value = el.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1'); la.buy = el.value; }
  if (id === 'crName') { cr.name = el.value; $('#crNameC').textContent = `${el.value.length}/24`; renderCreatePrev(); }
  if (id === 'crTk') { el.value = el.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); cr.tk = el.value; renderCreatePrev(); }
  if (id === 'crSum') { cr.sum = el.value; $('#crSumC').textContent = `${el.value.length}/80`; }
  if (id === 'crTh') { cr.th = el.value; $('#crThC').textContent = `${el.value.length}/1200`; }
  if (id === 'crQ') { cr.q = el.value; renderPick(); }
  const row = el.closest('[data-w]');
  if (row) {
    const p = cr.picks.find(x => x.id === row.dataset.w), v = Math.max(0, Math.min(100, +el.value || 0));
    p.w = v; $$('input', row).forEach(i => { if (i !== el) i.value = v; }); renderCreatePrev();
  }
});
document.addEventListener('change', e => {
  const id = e.target.id;
  if (id === 'exSector') { ex.sector = e.target.value; renderExplorerGrid(); }
  if (id === 'exMkt') { ex.mkt = e.target.value; renderExplorerGrid(); }
  if (id === 'crSector') cr.sector = e.target.value;
  if (id === 'laImg' && e.target.files[0]) {   // square crop + compress in the browser
    const img = new Image(), url = URL.createObjectURL(e.target.files[0]);
    img.onload = () => { const c = document.createElement('canvas'), z = 256, m = Math.min(img.width, img.height); c.width = c.height = z; c.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, z, z); la.img = c.toDataURL('image/jpeg', .85); URL.revokeObjectURL(url); $('#upl').innerHTML = `<img src="${la.img}" alt=""><input type="file" accept="image/*" id="laImg" hidden>`; renderLaunchDyn(); };
    img.src = url;
  }
});
window.addEventListener('hashchange', render);
let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { const cp = $('#callsPix'); if (cp) pixelPanel(cp); }, 150); });
if (window.ethereum?.on) window.ethereum.on('accountsChanged', a => { wallet = a[0] || null; setWalletLabel(); if (route === 'launch') renderLaunchDyn(); });

applyStatic();
render();
})();
