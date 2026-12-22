const E = require('../../node_modules/ethers');
const HL = require('../../hl.js');
const ref = require('./ref.json');
const w = new E.Wallet('0x' + '11'.repeat(32)); let fail = 0;
const norm = x => JSON.stringify(x, (k, v) => typeof v === "string" && /^0x[0-9a-f]+$/i.test(v) && (k === "r" || k === "s") ? BigInt(v).toString() : v);
const eq = (a, b, what) => { const ok = norm(a) === norm(b); if (!ok) { fail++; console.log('FAIL', what, '\n js ', a, '\n py ', b); } else console.log('ok  ', what); };
(async () => {
  const wires = [0.00123, 98765.0, 41.234, 12.5, 1e-8, 100].map(HL.toWire); eq(wires, ref.wire, 'float to wire');
  for (const [i, c] of ref.cases.entries()) {
    eq(Buffer.from(HL.msgpack(c.action)).toString('hex'), c.packed, `msgpack #${i} ${c.action.type}`);
    eq(HL.actionHash(E, c.action, null, c.nonce), c.hash, `action hash #${i}`);
    const s = await HL.signL1(E, w, c.action, c.nonce, true);
    eq({ r: s.r, s: s.s, v: s.v }, { r: c.sig.r, s: c.sig.s, v: c.sig.v }, `L1 signature #${i}`);
  }
  // same action built by our helpers
  eq(HL.orderAction([HL.orderWire(0, true, 98765, 0.00123, false)]), ref.cases[0].action, 'order action built by hl.js');
  eq(HL.leverageAction(159, 7), ref.cases[2].action, 'leverage action built by hl.js');
  const { typed } = HL.approveAgentTypedData('0x1234567890abcdef1234567890abcdef12345678', 'Ysley', 1733000000999, '0x1863d', true);
  const t = { ...typed.types }; delete t.EIP712Domain;
  const s = E.Signature.from(await w.signTypedData(typed.domain, t, typed.message));
  eq({ r: s.r, s: s.s, v: s.v }, ref.approve, 'approveAgent signature');
  eq([HL.roundPx(98765.4321, 5), HL.roundPx(41.23456, 2), HL.roundPx(0.000123456, 0), HL.roundSz(0.0012399, 5)], [98765, 41.235, 0.000123, 0.00123], 'price and size rounding');
  console.log(fail ? `\n${fail} FAILED` : '\nall checks match the official SDK'); process.exit(fail ? 1 : 0);
})();
