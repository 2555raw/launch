/* SHAO 芍 — the universe of stocks and the official indexes.
   Shared by the browser (window.SHAO_DATA) and the server (require). The prices and
   returns written here are only the fallback shown when the server is not reachable. */
(function (root) {
'use strict';
// [id, en, zh, code, market, logo colour, mark, on-chain token, fallback price, fallback change %, sector]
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
  ['nio','NIO','蔚来','9866','HK','#111111','NIO','NIOon (Ondo)',28.40,-4.10,'ev'],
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
  ['pdd','PDD Holdings','拼多多','PDD','US','#e02e24','PDD','PDDB (bStocks)',118.60,-1.20,'consumer'],
  ['baba','Alibaba ADR','阿里巴巴 ADR','BABA','US','#ff6a00','阿里','BABAon (Ondo)',152.40,-1.60,'tech'],
  ['jdus','JD.com ADR','京东 ADR','JD','US','#e1251b','JD','JDon (Ondo)',33.10,-2.80,'tech'],
  ['bidu','Baidu ADR','百度 ADR','BIDU','US','#2932e1','百度','BIDUon (Ondo)',116.20,0.30,'ai'],
  ['lius','Li Auto ADR','理想汽车 ADR','LI','US','#111111','LI','LIon (Ondo)',24.30,-3.50,'ev'],
  ['bilius','Bilibili ADR','哔哩哔哩 ADR','BILI','US','#00a1d6','B站','BILIon (Ondo)',23.70,-2.10,'tech'],
  ['tcom','Trip.com ADR','携程 ADR','TCOM','US','#287dfa','Trip','TCOMon (Ondo)',66.10,0.48,'consumer'],
  ['vips','Vipshop','唯品会','VIPS','US','#f10180','VIP',null,17.40,-0.95,'consumer'],
  ['ymm','Full Truck Alliance','满帮集团','YMM','US','#ff7a00','满帮',null,11.20,0.72,'tech'],
  ['qfin','Qfin','奇富科技','QFIN','US','#6a3df0','奇富',null,32.10,-1.15,'financials'],
  ['futu','Futu','富途控股','FUTU','US','#0b6cff','FUTU','FUTUon (Ondo)',96.40,1.85,'financials'],
  ['ntes','NetEase','网易','NTES','US','#d6001c','网易','NTESon (Ondo)',128.00,0.50,'tech'],
  ['hsai','Hesai','禾赛科技','HSAI','US','#1d1d1d','禾赛',null,21.60,3.20,'robotics'],
  ['mchi','MSCI China ETF','MSCI 中国 ETF','MCHI','US','#1d1d1d','ETF',null,58.90,-0.82,'mixed'],
  ['kweb','China Internet ETF','中概互联 ETF','KWEB','US','#6b2fa0','KWEB',null,35.88,-1.37,'tech'],
  ['ashr','CSI 300 ETF','沪深 300 ETF','ASHR','US','#c8102e','300',null,28.70,-0.60,'mixed'],
];
const STOCKS = S.map(([id, en, zh, code, mkt, color, mark, chain, price, chg, sector]) => ({ id, name: { en, zh }, code, mkt, color, mark, chain, price, chg, sector }));
const SB = Object.fromEntries(STOCKS.map(s => [s.id, s]));
const INDEXES = [
  { id: 'sci6900', name: { en: 'Shanghai Composite Index', zh: '上证综合指数' }, tk: 'SCI6900', live: '2026-09-01', ret: 8.32, per: '1Y', bt: false,
    desc: { en: 'Shanghai Composite Index 6900', zh: '上证综合指数 6900' }, m: ['moutai','pingan','icbc','cmb','camb','smic','cyp','longi','hygon','seres','hengrui','zijin','citic','wuxi','kingsoft','fii','cmobile','amec'], n: 19,
    mk: ['SH'], sector: 'mixed', inv: false, fol: 412, made: 20, lvl: 1091.4 },
  { id: 'cnai', name: { en: 'China AI', zh: '中国 AI' }, tk: 'CNAI', live: '2026-09-01', ret: -45.25, per: '3M', bt: true,
    desc: { en: 'Foundation models, AI chips and app platforms across Shanghai, Shenzhen and Hong Kong.', zh: '横跨沪、深、港的大模型、AI 芯片与应用平台。' },
    m: ['tencent','alibaba','baidu','camb','iflytek','minimax','zhipu','hygon','kingsoft'], n: 9, mk: ['HK','SH','SZ'], sector: 'ai', inv: false, fol: 1880, made: 9, lvl: 809.07 },
  { id: 'cnev', name: { en: 'China EV', zh: '中国电动车' }, tk: 'CNEV', live: '2026-09-01', ret: -39.06, per: '1Y', bt: true,
    desc: { en: 'Leading EV makers and battery suppliers: BYD, CATL, Li Auto, XPeng, NIO.', zh: '领先的电动车厂商与电池供应商：比亚迪、宁德时代、理想、小鹏、蔚来。' },
    m: ['byd','catl','liauto','xpeng','nio','seres','xiaomi'], n: 7, mk: ['SZ','HK','SH'], sector: 'ev', inv: false, fol: 1320, made: 8, lvl: 610.94 },
  { id: 'cnbot', name: { en: 'China Robotics', zh: '中国机器人' }, tk: 'CNBOT', live: '2026-09-01', ret: -25.08, per: '1Y', bt: true,
    desc: { en: 'Humanoid robots, servos and actuators, lidar and vision.', zh: '人形机器人、伺服与执行器、激光雷达与视觉。' },
    m: ['ubtech','hsai','inovance','siasun','horizon','sunny','fii','xpeng'], n: 8, mk: ['HK','SZ','US'], sector: 'robotics', inv: false, fol: 990, made: 7, lvl: 749.2 },
  { id: 'cnchip', name: { en: 'China Semiconductors', zh: '中国半导体' }, tk: 'CNCHIP', live: '2026-09-01', ret: 20.56, per: '1Y', bt: true,
    desc: { en: 'Foundries, equipment makers and domestic compute chips.', zh: '晶圆代工、设备厂商与国产算力芯片。' },
    m: ['smic','hygon','amec','camb','luxshare','innolight','eoptolink'], n: 7, mk: ['SH','SZ','HK'], sector: 'semis', inv: false, fol: 1540, made: 6, lvl: 2313.17 },
  { id: 'cnopt', name: { en: 'AI Compute · Optics', zh: 'AI 算力 · 光模块' }, tk: 'CNOPT', live: '2026-09-01', ret: -10.35, per: '1Y', bt: true,
    desc: { en: 'Data-center optical modules, servers and networking gear.', zh: '数据中心光模块、服务器与网络设备。' },
    m: ['innolight','eoptolink','fii','luxshare','cmobile'], n: 5, mk: ['SZ','SH'], sector: 'ai', inv: false, fol: 760, made: 5, lvl: 896.5 },
  { id: 'hktech6', name: { en: 'HK Tech Big Six', zh: '港股科技六巨头' }, tk: 'HKTECH6', live: '2026-09-01', ret: -43.23, per: '1Y', bt: true,
    desc: { en: 'Tencent, Alibaba, Meituan, Xiaomi, JD.com, Kuaishou.', zh: '腾讯、阿里巴巴、美团、小米、京东、快手。' },
    m: ['tencent','alibaba','meituan','xiaomi','jd','kuaishou'], n: 6, mk: ['HK'], sector: 'tech', inv: false, fol: 1710, made: 4, lvl: 567.7 },
  { id: 'cncons', name: { en: 'Consumer Blue Chips', zh: '消费蓝筹' }, tk: 'CNCONS', live: '2026-09-01', ret: 2.30, per: '1Y', bt: true,
    desc: { en: 'Baijiu, home appliances and travel.', zh: '白酒、家电与出行。' },
    m: ['moutai','wly','midea','tcom','trip','pdd','vips'], n: 7, mk: ['SH','SZ','US'], sector: 'consumer', inv: false, fol: 640, made: 3, lvl: 1023.0 },
  { id: 'cnfin', name: { en: 'China Financials', zh: '中国金融' }, tk: 'CNFIN', live: '2026-09-01', ret: -3.41, per: '1Y', bt: true,
    desc: { en: 'Banks, insurers, brokers and exchanges.', zh: '银行、保险、券商与交易所。' },
    m: ['pingan','icbc','cmb','citic','eastmoney','hkex','qfin','futu'], n: 8, mk: ['SH','SZ','HK','US'], sector: 'financials', inv: false, fol: 520, made: 2, lvl: 965.9 },
  { id: 'adr6', name: { en: 'China ADR Six · On-chain', zh: '中概 ADR 六强 · 链上' }, tk: 'ADR6', live: '2026-09-01', ret: -37.95, per: '1Y', bt: true,
    desc: { en: 'Every constituent can be bought on BNB Chain close to its real share price.', zh: '每个成分股都能在 BNB Chain 上以接近真实股价的价格买入。' },
    m: ['baba','pdd','jdus','bidu','lius','bilius'], n: 6, mk: ['US'], sector: 'mixed', inv: true, fol: 1260, made: 1, lvl: 823.48 },
];

const LAUNCH_IDS = ['alibaba','pdd','bili','tencent','futu','jd','baidu','liauto','nio','ntes','tcom','minimax','zhipu'];
// Tokenized stocks on BNB Chain a launch can be paired with. Addresses checked on chain (name,
// symbol, 18 decimals, contract code) on 2026-12-09. Whether a stock is open for launches is
// decided by the launchpad contract (setStock), not by this list.
// On-chain stock tokens a launch can pair with. Addresses: Ondo's official token list
// (github.com/ondoprotocol/ondo-global-markets-token-list) and bStocks. `ref` is the listing whose
// share price one token tracks (Ondo tokens track the US ADR; bStocks the ADR or the HK share).
const CHAIN_STOCKS = {
  alibaba: { sym: 'BABAB', issuer: 'bStocks', addr: '0x4ef9d3062c7f6eba4aae4990c5036598c6eff4ec', ref: 'baba' },
  pdd: { sym: 'PDDB', issuer: 'bStocks', addr: '0x95b0409679b55c31772daa2fb4bee7b125b77521', ref: 'pdd' },
  bili: { sym: 'BILIon', issuer: 'Ondo', addr: '0x91fc7371d6de682a1e8cfcb4eb7da693312a03a4', ref: 'bili' },
  tencent: { sym: 'TENCENTB', issuer: 'bStocks', addr: '0x05296f8ede17a56ff900213b5a973f280f94a599', ref: 'tencent' },
  futu: { sym: 'FUTUon', issuer: 'Ondo', addr: '0x5acf40056ed51c8bbcd1b125ef803581ac89a627', ref: 'futu' },
  jd: { sym: 'JDon', issuer: 'Ondo', addr: '0xe92be960ae64f6a914ca77014cac9e56de7f36c1', ref: 'jdus' },
  baidu: { sym: 'BIDUon', issuer: 'Ondo', addr: '0x467e59ce5d5fe01686d4a80dd1e1dae13549aa6c', ref: 'bidu' },
  liauto: { sym: 'LIon', issuer: 'Ondo', addr: '0x9810beac9af3c30d14cfb61cdd557e160f60fd50', ref: 'lius' },
  nio: { sym: 'NIOon', issuer: 'Ondo', addr: '0xc6f9edbee6042a237d72493bbda3ee2c3c62f708', ref: 'nio' },
  ntes: { sym: 'NTESon', issuer: 'Ondo', addr: '0x282973969118f9fe39bf2ff3d8dd1efee82ccb11', ref: 'ntes' },
  tcom: { sym: 'TCOMon', issuer: 'Ondo', addr: '0x6459303f58244ff1e7a42b90aa3782dfb6ca6969', ref: 'tcom' },
  minimax: { sym: 'MINIMAXB', issuer: 'bStocks', addr: '0xe5f1ac04227347fb57542e627c117c1e61b787ea', ref: 'minimax' },
  zhipu: { sym: 'ZHIPUB', issuer: 'bStocks', addr: '0xf4cb91b103f688bac64a97c9eb78253ac20b93a9', ref: 'zhipu' },
};
const yahoo = s => ({ SH: s.code + '.SS', SZ: s.code + '.SZ', HK: s.code + '.HK', US: s.code }[s.mkt]);
const tencent = s => ({ SH: 'sh' + s.code, SZ: 'sz' + s.code, HK: 'hk' + s.code.padStart(5, '0'), US: 'us' + s.code }[s.mkt]);
const CCY = { SH: 'CNY', SZ: 'CNY', HK: 'HKD', US: 'USD' };
const TICKS = [
  { k: 'tick.sse', tq: 'sh000001', fb: [3882.82, -0.56] },
  { k: 'tick.szse', tq: 'sz399001', fb: [12491.46, -1.27] },
  { k: 'tick.hsi', tq: 'hkHSI', fb: [25388.85, -0.44] },
  { k: 'tick.hscei', tq: 'hkHSCEI', fb: [8874.86, -0.46] },
  { k: 'tick.kweb', tq: 'usKWEB', fb: [35.88, -1.37] },
  { k: 'tick.cnh', yh: 'CNH=X', fb: [7.086, 0.02] },
];
INDEXES.forEach(ix => { ix.official = true; ix.w = ix.m.map(() => +(100 / ix.m.length).toFixed(4)); });
const D = { STOCKS, SB, INDEXES, LAUNCH_IDS, CHAIN_STOCKS, yahoo, tencent, CCY, TICKS };
if (typeof module !== 'undefined' && module.exports) module.exports = D; else root.SHAO_DATA = D;
})(typeof window !== 'undefined' ? window : globalThis);
