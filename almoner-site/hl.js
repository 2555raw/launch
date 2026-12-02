/* Ysley · Hyperliquid core: the exact wire format and signatures Hyperliquid's API expects, with no UI.
 * Mirrors the official Python SDK (hyperliquid-python-sdk, utils/signing.py): msgpack of the action, nonce and vault
 * flag hashed with keccak256, signed as the EIP-712 "Agent" phantom message by a local trading key; the trading key is
 * approved once by the user's wallet with an EIP-712 ApproveAgent message. A trading key can place and cancel orders;
 * it cannot withdraw or transfer funds (Hyperliquid enforces that).
 * Works in the browser (window.YsleyHL) and in Node (module.exports) so it can be checked against the SDK. */
(function (root) {
  'use strict';
  const API = 'https://api.hyperliquid.xyz';
  const ZERO = '0x0000000000000000000000000000000000000000';

  /* ---- msgpack: the subset Hyperliquid actions use (maps keep insertion order, like Python dicts) ---- */
  const utf8 = s => new TextEncoder().encode(s);
  function pack(v, out) {
    if (v === null || v === undefined) out.push(0xc0);
    else if (v === true) out.push(0xc3);
    else if (v === false) out.push(0xc2);
    else if (typeof v === 'number') {
      if (!Number.isInteger(v)) throw new Error('msgpack: floats are not used in Hyperliquid actions');
      packInt(BigInt(v), out);
    } else if (typeof v === 'bigint') packInt(v, out);
    else if (typeof v === 'string') {
      const b = utf8(v), n = b.length;
      if (n < 32) out.push(0xa0 | n); else if (n < 256) out.push(0xd9, n); else if (n < 65536) out.push(0xda, n >> 8, n & 255);
      else out.push(0xdb, (n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255);
      for (const x of b) out.push(x);
    } else if (Array.isArray(v)) {
      const n = v.length; if (n < 16) out.push(0x90 | n); else if (n < 65536) out.push(0xdc, n >> 8, n & 255); else throw new Error('msgpack: array too long');
      for (const x of v) pack(x, out);
    } else if (v instanceof Uint8Array) {
      const n = v.length; if (n < 256) out.push(0xc4, n); else out.push(0xc5, n >> 8, n & 255); for (const x of v) out.push(x);
    } else if (typeof v === 'object') {
      const k = Object.keys(v).filter(key => v[key] !== undefined), n = k.length;
      if (n < 16) out.push(0x80 | n); else if (n < 65536) out.push(0xde, n >> 8, n & 255); else throw new Error('msgpack: map too large');
      for (const key of k) { pack(key, out); pack(v[key], out); }
    } else throw new Error('msgpack: unsupported ' + typeof v);
  }
  function packInt(n, out) {
    const be = (x, bytes) => { for (let i = bytes - 1; i >= 0; i--) out.push(Number((x >> BigInt(8 * i)) & 255n)); };
    if (n >= 0n) {
      if (n < 128n) out.push(Number(n)); else if (n < 256n) { out.push(0xcc); be(n, 1); } else if (n < 65536n) { out.push(0xcd); be(n, 2); }
      else if (n < 4294967296n) { out.push(0xce); be(n, 4); } else if (n < 18446744073709551616n) { out.push(0xcf); be(n, 8); } else throw new Error('msgpack: int too large');
    } else {
      if (n >= -32n) out.push(Number(256n + n)); else if (n >= -128n) { out.push(0xd0); be(256n + n, 1); } else if (n >= -32768n) { out.push(0xd1); be(65536n + n, 2); }
      else if (n >= -2147483648n) { out.push(0xd2); be(4294967296n + n, 4); } else { out.push(0xd3); be(18446744073709551616n + n, 8); }
    }
  }
  const msgpack = v => { const out = []; pack(v, out); return Uint8Array.from(out); };

  /* ---- numbers on the wire: like float_to_wire, at most 8 decimals, no trailing zeros ---- */
  function toWire(x) {
    if (!isFinite(x)) throw new Error('not a number');
    let s = Number(x).toFixed(8);
    if (Math.abs(parseFloat(s) - x) >= 1e-12) throw new Error('rounding: ' + x);
    s = s.replace(/\.?0+$/, ''); if (s === '-0' || s === '') s = '0';
    return s;
  }
  // perps price: 5 significant figures and at most (6 - szDecimals) decimals; integers are always allowed
  function roundPx(px, szDecimals) {
    if (Number.isInteger(px)) return px;
    const sig = parseFloat(Number(px).toPrecision(5));
    const d = Math.max(0, 6 - szDecimals);
    return parseFloat(sig.toFixed(d));
  }
  const roundSz = (sz, szDecimals) => { const f = 10 ** szDecimals; return Math.floor(sz * f + 1e-9) / f; };

  /* ---- hashing and signatures (needs ethers v6) ---- */
  function actionHash(E, action, vault, nonce) {
    const body = msgpack(action), tail = [];
    for (let i = 7; i >= 0; i--) tail.push(Number((BigInt(nonce) >> BigInt(8 * i)) & 255n));
    if (vault) { tail.push(1); for (const b of E.getBytes(vault)) tail.push(b); } else tail.push(0);
    const all = new Uint8Array(body.length + tail.length); all.set(body); all.set(tail, body.length);
    return E.keccak256(all);
  }
  const L1_DOMAIN = { name: 'Exchange', version: '1', chainId: 1337, verifyingContract: ZERO };
  const L1_TYPES = { Agent: [{ name: 'source', type: 'string' }, { name: 'connectionId', type: 'bytes32' }] };
  async function signL1(E, wallet, action, nonce, isMainnet = true) {
    const sig = await wallet.signTypedData(L1_DOMAIN, L1_TYPES, { source: isMainnet ? 'a' : 'b', connectionId: actionHash(E, action, null, nonce) });
    return splitSig(E, sig);
  }
  const splitSig = (E, sig) => { const s = E.Signature.from(sig); return { r: s.r, s: s.s, v: s.v }; };
  // the user's wallet approves a trading key once (EIP-712, signed in the wallet itself)
  const APPROVE_TYPES = { 'HyperliquidTransaction:ApproveAgent': [
    { name: 'hyperliquidChain', type: 'string' }, { name: 'agentAddress', type: 'address' }, { name: 'agentName', type: 'string' }, { name: 'nonce', type: 'uint64' }] };
  function approveAgentTypedData(agentAddress, agentName, nonce, signatureChainId, isMainnet = true) {
    const action = { type: 'approveAgent', signatureChainId, hyperliquidChain: isMainnet ? 'Mainnet' : 'Testnet', agentAddress, agentName, nonce };
    const typed = {
      domain: { name: 'HyperliquidSignTransaction', version: '1', chainId: parseInt(signatureChainId, 16), verifyingContract: ZERO },
      types: { EIP712Domain: [{ name: 'name', type: 'string' }, { name: 'version', type: 'string' }, { name: 'chainId', type: 'uint256' }, { name: 'verifyingContract', type: 'address' }], ...APPROVE_TYPES },
      primaryType: 'HyperliquidTransaction:ApproveAgent',
      message: { hyperliquidChain: action.hyperliquidChain, agentAddress, agentName, nonce }
    };
    return { action, typed };
  }

  /* ---- actions ---- */
  const orderAction = (orders, grouping = 'na') => ({ type: 'order', orders, grouping });
  // take profit / stop loss: a reduce-only trigger order that fires as a market order at triggerPx
  const triggerWire = (asset, isBuy, px, sz, triggerPx, tpsl) => ({ a: asset, b: isBuy, p: toWire(px), s: toWire(sz), r: true, t: { trigger: { isMarket: true, triggerPx: toWire(triggerPx), tpsl } } });
  const cancelAction = (asset, oid) => ({ type: 'cancel', cancels: [{ a: asset, o: oid }] });
  const orderWire = (asset, isBuy, px, sz, reduceOnly, tif = 'Ioc') => ({ a: asset, b: isBuy, p: toWire(px), s: toWire(sz), r: reduceOnly, t: { limit: { tif } } });
  const leverageAction = (asset, leverage, isCross = true) => ({ type: 'updateLeverage', asset, isCross, leverage });

  /* ---- HTTP ---- */
  async function info(body, fetchImpl) {
    const r = await (fetchImpl || fetch)(API + '/info', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error('Hyperliquid info ' + r.status); return r.json();
  }
  async function exchange(action, nonce, signature, fetchImpl) {
    const r = await (fetchImpl || fetch)(API + '/exchange', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, nonce, signature, vaultAddress: null }) });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j) throw new Error('Hyperliquid did not accept the request (' + r.status + ')');
    if (j.status !== 'ok') throw new Error(typeof j.response === 'string' ? j.response : 'Hyperliquid rejected the request');
    return j.response;
  }

  const api = { API, msgpack, toWire, roundPx, roundSz, actionHash, signL1, approveAgentTypedData, splitSig, orderAction, orderWire, triggerWire, cancelAction, leverageAction, info, exchange };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.YsleyHL = api;
})(typeof window !== 'undefined' ? window : globalThis);
