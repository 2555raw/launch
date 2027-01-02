#!/usr/bin/env node
// quanta-key: a private swap key that lives on this computer.
// The key is stored encrypted (password + scrypt keystore) in ~/.quanta/key.json.
// It never leaves this machine; it signs its own swaps on BNB Chain.
import { ethers } from 'ethers';
import qrcode from 'qrcode-generator';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import readline from 'node:readline';

// ~/.quanta; an older ~/.hollow folder keeps working if it already holds a key
const DIR = process.env.QUANTA_HOME || process.env.HOLLOW_HOME || (!existsSync(join(homedir(), '.quanta')) && existsSync(join(homedir(), '.hollow', 'key.json')) ? join(homedir(), '.hollow') : join(homedir(), '.quanta'));
const KEYFILE = join(DIR, 'key.json');
const LISTFILE = join(DIR, 'tokens.json');
const RPCS = (process.env.QUANTA_RPC || process.env.HOLLOW_RPC) ? [process.env.QUANTA_RPC || process.env.HOLLOW_RPC] : ['https://bsc-dataseed.binance.org', 'https://bsc-rpc.publicnode.com', 'https://bsc-dataseed1.defibit.io'];
const EXPLORER = 'https://bscscan.com';

const WBNB = '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c';
const V2_ROUTER = '0x10ED43C718714eb63d5aA57B78B54704E256024E';
const V3 = { router: '0x13f4EA83D0bd40E75C8222255bc855a974568Dd4', quoter: '0xB048Bbc1Ee6b733FFfCFb9e9CeF7375518e25997', fees: [100, 500, 2500, 10000] };
const BUILTIN = [
  { symbol: 'USDT', address: '0x55d398326f99059fF775485246999027B3197955', decimals: 18 },
  { symbol: 'USDC', address: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', decimals: 18 },
  { symbol: 'CAKE', address: '0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82', decimals: 18 },
  { symbol: 'ETH', address: '0x2170Ed0880ac9A755fd29B2688956BD959F933F8', decimals: 18 },
  { symbol: 'BTCB', address: '0x7130d2A12B9BCbFAe4f2634d864A1Ee1Ce3Ead9c', decimals: 18 },
];
const ERC20 = ['function balanceOf(address) view returns (uint256)', 'function decimals() view returns (uint8)', 'function symbol() view returns (string)', 'function allowance(address,address) view returns (uint256)', 'function approve(address,uint256) returns (bool)', 'function transfer(address,uint256) returns (bool)'];
const V2_ABI = ['function getAmountsOut(uint256,address[]) view returns (uint256[])', 'function swapExactETHForTokensSupportingFeeOnTransferTokens(uint256,address[],address,uint256) payable', 'function swapExactTokensForETHSupportingFeeOnTransferTokens(uint256,uint256,address[],address,uint256)', 'function swapExactTokensForTokensSupportingFeeOnTransferTokens(uint256,uint256,address[],address,uint256)'];
const QUOTER_ABI = ['function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96)) returns (uint256,uint160,uint32,uint256)', 'function quoteExactInput(bytes path,uint256 amountIn) returns (uint256,uint160[],uint32[],uint256)'];
const SR = new ethers.Interface(['function multicall(uint256 deadline, bytes[] data) payable returns (bytes[])', 'function exactInputSingle((address tokenIn,address tokenOut,uint24 fee,address recipient,uint256 amountIn,uint256 amountOutMinimum,uint160 sqrtPriceLimitX96)) payable returns (uint256)', 'function exactInput((bytes path,address recipient,uint256 amountIn,uint256 amountOutMinimum)) payable returns (uint256)', 'function unwrapWETH9(uint256 amountMinimum,address recipient) payable']);
const ADDRESS_THIS = '0x0000000000000000000000000000000000000002';

/* ---------- terminal helpers ---------- */
const c = { dim: s => `\x1b[2m${s}\x1b[0m`, b: s => `\x1b[1m${s}\x1b[0m`, red: s => `\x1b[31m${s}\x1b[0m`, green: s => `\x1b[32m${s}\x1b[0m`, yel: s => `\x1b[33m${s}\x1b[0m` };
const die = msg => { console.error(c.red('✗ ') + msg); process.exit(1); };
const ok = msg => console.log(c.green('✓ ') + msg);
const args = process.argv.slice(2);
const flag = (name, def) => { const i = args.indexOf('--' + name); if (i < 0) return def; const v = args[i + 1]; args.splice(i, 2); return v; };
const bool = name => { const i = args.indexOf('--' + name); if (i < 0) return false; args.splice(i, 1); return true; };

function ask(q) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(r => rl.question(q, a => { rl.close(); r(a.trim()); }));
}
function askHidden(q) {
  if (process.env.QUANTA_PASSWORD || process.env.HOLLOW_PASSWORD) return Promise.resolve(process.env.QUANTA_PASSWORD || process.env.HOLLOW_PASSWORD);
  if (!process.stdin.isTTY) return ask(q);
  return new Promise(resolve => {
    process.stdout.write(q);
    const stdin = process.stdin; let buf = '';
    stdin.setRawMode(true); stdin.resume(); stdin.setEncoding('utf8');
    const on = ch => {
      if (ch === '\r' || ch === '\n') { stdin.setRawMode(false); stdin.pause(); stdin.off('data', on); process.stdout.write('\n'); resolve(buf); }
      else if (ch === '\u0003') { process.stdout.write('\n'); process.exit(130); }
      else if (ch === '\u007f') buf = buf.slice(0, -1);
      else buf += ch;
    };
    stdin.on('data', on);
  });
}
async function confirm(q) { if (YES) return true; return /^y(es)?$/i.test(await ask(q + ' [y/N] ')); }
function qr(text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(), m = 2, light = (r, col) => r < 0 || col < 0 || r >= n || col >= n || !q.isDark(r, col);
  const out = [];
  for (let r = -m; r < n + m; r += 2) {
    let line = '  ';
    for (let col = -m; col < n + m; col++) {
      const t = light(r, col), btm = light(r + 1, col);
      line += t && btm ? '█' : t ? '▀' : btm ? '▄' : ' ';
    }
    out.push(line);
  }
  return out.join('\n');
}
const fmt = (v, dec = 18, max = 6) => { const n = Number(ethers.formatUnits(v, dec)); return n.toLocaleString('en-US', { maximumFractionDigits: n >= 1 ? 4 : max }); };

/* ---------- chain ---------- */
function multiRpc(urls, chainId) {
  // One provider over several RPCs: each request tries them in turn, starting
  // with the last one that answered. Unlike FallbackProvider it never stays
  // broken after every RPC failed once.
  class MultiRpc extends ethers.JsonRpcProvider {
    constructor() { super(urls[0], chainId, { staticNetwork: true }); this._i = 0; }
    async _send(payload) {
      let last;
      for (let k = 0; k < urls.length; k++) {
        const i = (this._i + k) % urls.length;
        try {
          const req = new ethers.FetchRequest(urls[i]);
          req.body = JSON.stringify(payload); req.setHeader('content-type', 'application/json'); req.timeout = 10000;
          const res = await req.send(); res.assertOk();
          const out = res.bodyJson;
          this._i = i;
          return Array.isArray(out) ? out : [out];
        } catch (e) { last = e; }
      }
      throw last;
    }
  }
  return new MultiRpc();
}
const provider = multiRpc(RPCS, 56);
const deadline = () => Math.floor(Date.now() / 1000) + 1200;

async function tokenList() {
  try { const j = JSON.parse(readFileSync(LISTFILE, 'utf8')); if (Date.now() - j.ts < 864e5) return j.tokens; } catch {}
  try {
    const r = await fetch('https://tokens.pancakeswap.finance/pancakeswap-extended.json');
    const tokens = (await r.json()).tokens.filter(t => t.chainId === 56).map(t => ({ symbol: t.symbol, address: t.address, decimals: t.decimals }));
    mkdirSync(DIR, { recursive: true }); writeFileSync(LISTFILE, JSON.stringify({ ts: Date.now(), tokens }));
    return tokens;
  } catch { return BUILTIN; }
}
async function resolveToken(s) {
  if (!s) die('Missing token. Use a symbol like USDT or a 0x address.');
  if (/^(bnb)$/i.test(s)) return { symbol: 'BNB', address: 'BNB', decimals: 18 };
  if (/^0x[0-9a-fA-F]{40}$/.test(s)) {
    const t = new ethers.Contract(s, ERC20, provider);
    try { const [symbol, decimals] = await Promise.all([t.symbol(), t.decimals()]); return { symbol, address: ethers.getAddress(s), decimals: Number(decimals) }; }
    catch { die('That address is not a token on BNB Chain.'); }
  }
  const up = s.toUpperCase();
  const hit = BUILTIN.find(t => t.symbol === up) || (await tokenList()).find(t => t.symbol.toUpperCase() === up);
  if (!hit) die(`Unknown token "${s}". Paste its 0x address instead.`);
  return hit;
}
const isBNB = t => t.address === 'BNB';
const addr = t => isBNB(t) ? WBNB : t.address;
const v3Path = (tokens, fees) => ethers.solidityPacked(tokens.flatMap((x, i) => i < fees.length ? ['address', 'uint24'] : ['address']), tokens.flatMap((x, i) => i < fees.length ? [x, fees[i]] : [x]));

async function bestRoute(tin, tout, amt) {
  const a = addr(tin), b = addr(tout), viaW = a !== WBNB && b !== WBNB;
  const r2 = new ethers.Contract(V2_ROUTER, V2_ABI, provider), q = new ethers.Contract(V3.quoter, QUOTER_ABI, provider);
  const jobs = [];
  const v2 = p => jobs.push(r2.getAmountsOut(amt, p).then(o => ({ kind: 'v2', tokens: p, out: o[o.length - 1] })).catch(() => null));
  v2([a, b]); if (viaW) v2([a, WBNB, b]);
  for (const f of V3.fees) jobs.push(q.quoteExactInputSingle.staticCall({ tokenIn: a, tokenOut: b, amountIn: amt, fee: f, sqrtPriceLimitX96: 0 }).then(o => ({ kind: 'v3', tokens: [a, b], fees: [f], out: o[0] })).catch(() => null));
  if (viaW) for (const f1 of [500, 2500]) for (const f2 of [500, 2500]) jobs.push(q.quoteExactInput.staticCall(v3Path([a, WBNB, b], [f1, f2]), amt).then(o => ({ kind: 'v3', tokens: [a, WBNB, b], fees: [f1, f2], out: o[0] })).catch(() => null));
  const res = (await Promise.all(jobs)).filter(x => x && x.out > 0n);
  return res.sort((x, y) => (y.out > x.out ? 1 : y.out < x.out ? -1 : 0))[0] || null;
}

/* ---------- key storage ---------- */
function hasKey() { return existsSync(KEYFILE); }
function keyAddress() { return ethers.getAddress('0x' + JSON.parse(readFileSync(KEYFILE, 'utf8')).address); }
async function saveKey(w) {
  let pw = await askHidden('Choose a password for this key: ');
  if (pw.length < 8) die('Use at least 8 characters.');
  if (!(process.env.QUANTA_PASSWORD || process.env.HOLLOW_PASSWORD)) { const pw2 = await askHidden('Repeat it: '); if (pw !== pw2) die('Passwords do not match.'); }
  process.stdout.write(c.dim('Encrypting (a few seconds)…\n'));
  const json = await w.encrypt(pw);
  mkdirSync(DIR, { recursive: true, mode: 0o700 });
  writeFileSync(KEYFILE, json, { mode: 0o600 }); try { chmodSync(KEYFILE, 0o600); } catch {}
  ok(`Key saved to ${KEYFILE}`);
  console.log(`  Address ${c.b(w.address)}`);
}
async function unlock() {
  if (!hasKey()) die('No key yet. Run: quanta-key init');
  const pw = await askHidden('Password: ');
  try { return (await ethers.Wallet.fromEncryptedJson(readFileSync(KEYFILE, 'utf8'), pw)).connect(provider); }
  catch { die('Wrong password.'); }
}

/* ---------- commands ---------- */
const YES = bool('yes');
const cmds = {
  async init() {
    if (hasKey() && !bool('force')) die(`A key already exists (${keyAddress()}). Use --force to replace it — back it up first with: quanta-key export`);
    await saveKey(ethers.Wallet.createRandom());
    console.log(c.dim('\nNext: quanta-key fund   (shows the address and a QR to withdraw BNB to from an exchange)'));
  },
  async import() {
    const src = args[1] || await askHidden('Paste the private key (or a path to a key file): ');
    let pk = src;
    if (existsSync(src)) { const t = readFileSync(src, 'utf8'); try { const j = JSON.parse(t); pk = j.privateKey || null; if (!pk && j.crypto) { const pw = await askHidden('That file is encrypted. Its password: '); pk = (await ethers.Wallet.fromEncryptedJson(t, pw)).privateKey; } } catch { pk = t.trim(); } }
    if (/^[0-9a-fA-F]{64}$/.test(pk)) pk = '0x' + pk;
    let w; try { w = new ethers.Wallet(pk); } catch { die('That is not a valid private key.'); }
    if (hasKey() && !bool('force')) die('A key already exists. Use --force to replace it.');
    await saveKey(w);
  },
  async address() { console.log(keyAddressOrDie()); },
  async fund() {
    const a = keyAddressOrDie();
    console.log('\n' + qr(a) + '\n');
    console.log(`  ${c.b(a)}\n`);
    console.log('  Withdraw BNB from your exchange to this address, on the ' + c.b('BNB Smart Chain (BEP20)') + ' network.');
    console.log(c.dim('  Funding from your own wallet links it to this key on-chain. An exchange does not.\n'));
    if (bool('wait')) {
      const start = await provider.getBalance(a); process.stdout.write(c.dim('  Waiting for funds… (Ctrl+C to stop)\n'));
      for (;;) { await new Promise(r => setTimeout(r, 5000)); const b = await provider.getBalance(a).catch(() => start); if (b > start) { ok(`Received ${fmt(b - start)} BNB. Balance ${fmt(b)} BNB`); break; } }
    }
  },
  async balance() {
    const a = keyAddressOrDie();
    const bnb = await provider.getBalance(a);
    console.log(`  ${c.b(a)}\n  BNB   ${fmt(bnb)}`);
    for (const s of args.slice(1)) { const t = await resolveToken(s); if (isBNB(t)) continue; const v = await new ethers.Contract(t.address, ERC20, provider).balanceOf(a); console.log(`  ${t.symbol.padEnd(5)} ${fmt(v, t.decimals)}`); }
  },
  async quote() { await swapCmd(true); },
  async swap() { await swapCmd(false); },
  async withdraw() {
    const [, what, toRaw] = args;
    if (!what || !toRaw) die('Usage: quanta-key withdraw <BNB|token> <0xaddress>');
    let to; try { to = ethers.getAddress(toRaw.toLowerCase()); } catch { die('That destination address is not valid.'); }
    const t = await resolveToken(what), w = await unlock();
    let tx;
    if (isBNB(t)) {
      const [bal, fd] = await Promise.all([provider.getBalance(w.address), provider.getFeeData()]);
      const gasPrice = fd.gasPrice || ethers.parseUnits('1', 'gwei'), fee = 21000n * gasPrice;
      if (bal <= fee) die('Nothing to withdraw.');
      if (!(await confirm(`Send ${fmt(bal - fee)} BNB to ${to}?`))) return;
      tx = await w.sendTransaction({ to, value: bal - fee, gasLimit: 21000n, gasPrice, type: 0 });
    } else {
      const k = new ethers.Contract(t.address, ERC20, w), bal = await k.balanceOf(w.address);
      if (bal === 0n) die(`No ${t.symbol} in the key.`);
      if (!(await confirm(`Send ${fmt(bal, t.decimals)} ${t.symbol} to ${to}?`))) return;
      tx = await k.transfer(to, bal);
    }
    console.log(c.dim(`  Sent ${EXPLORER}/tx/${tx.hash}`));
    const rc = await tx.wait(); rc.status === 1 ? ok('Done.') : die('The transaction failed.');
  },
  async export() {
    console.log(c.yel('! Anyone with this private key controls everything in the key. Never paste it into a website or chat.'));
    const w = await unlock();
    if (!(await confirm('Show the private key now?'))) return;
    console.log('\n  ' + w.privateKey + '\n');
  },
  async help() {
    console.log(`
${c.b('quanta-key')} — a private swap key that lives on this computer

  ${c.b('quanta-key init')}                       make a new key (stored encrypted in ~/.quanta)
  ${c.b('quanta-key import')} [key|file]          use an existing key or a QuantaPad key file
  ${c.b('quanta-key fund')} [--wait]              address + QR to withdraw BNB to from an exchange
  ${c.b('quanta-key balance')} [tokens…]          BNB and token balances of the key
  ${c.b('quanta-key quote')} <amt> <from> <to>    best price across PancakeSwap V2 + V3
  ${c.b('quanta-key swap')} <amt> <from> <to>     swap from the key  [--to 0x…] [--slippage 1]
  ${c.b('quanta-key withdraw')} <BNB|token> <0x…> send everything of one asset out of the key
  ${c.b('quanta-key export')}                     show the private key (to back it up)

  Tokens: BNB, a symbol from PancakeSwap's list (USDT, CAKE…), or a 0x address.
  ${c.dim('Example: quanta-key swap 0.1 BNB USDT --to 0xFreshAddress')}
`);
    if (hasKey()) console.log(c.dim(`  Key: ${keyAddress()}\n`));
  },
};
function keyAddressOrDie() { if (!hasKey()) die('No key yet. Run: quanta-key init'); return keyAddress(); }

async function swapCmd(dry) {
  const [, amtS, fromS, toS] = args;
  if (!amtS || !fromS || !toS) die(`Usage: quanta-key ${dry ? 'quote' : 'swap'} <amount> <from> <to>`);
  const slip = Number(flag('slippage', '1'));
  if (!(slip > 0 && slip < 50)) die('Slippage must be between 0 and 50 (percent).');
  const recipRaw = flag('to', null);
  const tin = await resolveToken(fromS), tout = await resolveToken(toS);
  if (addr(tin) === addr(tout)) die('Pick two different tokens.');
  let amt; try { amt = ethers.parseUnits(amtS, tin.decimals); } catch { die('That amount is not valid.'); }
  process.stdout.write(c.dim('  Finding the best price…\n'));
  const rt = await bestRoute(tin, tout, amt);
  if (!rt) die('No PancakeSwap pool for this pair.');
  const min = rt.out * BigInt(Math.round((100 - slip) * 100)) / 10000n;
  const tag = rt.kind === 'v2' ? 'V2' : 'V3 ' + rt.fees.map(f => f / 10000 + '%').join(' / ');
  console.log(`  ${fmt(amt, tin.decimals)} ${tin.symbol} → ${c.b(fmt(rt.out, tout.decimals))} ${tout.symbol}   ${c.dim(tag)}`);
  console.log(c.dim(`  minimum ${fmt(min, tout.decimals)} ${tout.symbol} at ${slip}% slippage`));
  if (dry) return;
  const w = await unlock();
  let recipient = w.address;
  if (recipRaw) { try { recipient = ethers.getAddress(recipRaw.toLowerCase()); } catch { die('The --to address is not valid.'); } }
  if (isBNB(tin)) { const bal = await provider.getBalance(w.address); if (bal < amt) die(`The key has ${fmt(bal)} BNB. Fund it first: quanta-key fund`); }
  else { const bal = await new ethers.Contract(tin.address, ERC20, provider).balanceOf(w.address); if (bal < amt) die(`The key has ${fmt(bal, tin.decimals)} ${tin.symbol}.`); }
  if (recipient !== w.address) console.log(c.yel('  Sending to another address links that address to this trade on-chain.'));
  if (!(await confirm(`  Swap now${recipient !== w.address ? ' and send to ' + recipient : ''}?`))) return;
  const ov = {};
  if (!isBNB(tin)) {
    const spender = rt.kind === 'v2' ? V2_ROUTER : V3.router, k = new ethers.Contract(tin.address, ERC20, w);
    if ((await k.allowance(w.address, spender)) < amt) {
      process.stdout.write(c.dim(`  Approving ${tin.symbol}…\n`));
      const atx = await k.approve(spender, ethers.MaxUint256); await atx.wait(); ov.nonce = atx.nonce + 1;
    }
  }
  let tx;
  if (rt.kind === 'v2') {
    const r = new ethers.Contract(V2_ROUTER, V2_ABI, w);
    if (isBNB(tin)) tx = await r.swapExactETHForTokensSupportingFeeOnTransferTokens(min, rt.tokens, recipient, deadline(), { ...ov, value: amt });
    else if (isBNB(tout)) tx = await r.swapExactTokensForETHSupportingFeeOnTransferTokens(amt, min, rt.tokens, recipient, deadline(), ov);
    else tx = await r.swapExactTokensForTokensSupportingFeeOnTransferTokens(amt, min, rt.tokens, recipient, deadline(), ov);
  } else {
    const to = isBNB(tout) ? ADDRESS_THIS : recipient;
    const calls = [rt.tokens.length === 2
      ? SR.encodeFunctionData('exactInputSingle', [{ tokenIn: rt.tokens[0], tokenOut: rt.tokens[1], fee: rt.fees[0], recipient: to, amountIn: amt, amountOutMinimum: min, sqrtPriceLimitX96: 0 }])
      : SR.encodeFunctionData('exactInput', [{ path: v3Path(rt.tokens, rt.fees), recipient: to, amountIn: amt, amountOutMinimum: min }])];
    if (isBNB(tout)) calls.push(SR.encodeFunctionData('unwrapWETH9', [min, recipient]));
    tx = await w.sendTransaction({ ...ov, to: V3.router, data: SR.encodeFunctionData('multicall', [deadline(), calls]), value: isBNB(tin) ? amt : 0n });
  }
  console.log(c.dim(`  Sent ${EXPLORER}/tx/${tx.hash}`));
  const rc = await tx.wait();
  rc.status === 1 ? ok('Swapped.') : die('The swap failed.');
}

const cmd = (args[0] || 'help').toLowerCase();
(cmds[cmd] || (() => die(`Unknown command "${cmd}". Run: quanta-key help`)))().catch(e => die(e.shortMessage || e.message));
