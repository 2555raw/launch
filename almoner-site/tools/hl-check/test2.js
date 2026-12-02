const E = require('../../node_modules/ethers'); const HL = require('../../hl.js');
const ref = require('./ref2.json').extra; const w = new E.Wallet('0x' + '11'.repeat(32)); let fail = 0;
const big = x => BigInt(x).toString();
(async () => {
  const mine = [HL.orderAction([HL.orderWire(1, true, 3100.5, 0.05, false, 'Gtc'), HL.triggerWire(1, false, 3060, 0.05, 3400, 'tp'), HL.triggerWire(1, false, 2700, 0.05, 2900, 'sl')], 'normalTpsl'), HL.cancelAction(1, 123456789)];
  for (const [i, c] of ref.entries()) {
    const pk = Buffer.from(HL.msgpack(mine[i])).toString('hex'); const ok1 = pk === c.packed;
    const s = await HL.signL1(E, w, mine[i], c.nonce, true); const ok2 = big(s.r) === big(c.sig.r) && big(s.s) === big(c.sig.s) && s.v === c.sig.v;
    console.log(ok1 && ok2 ? 'ok  ' : 'FAIL', c.action.type, c.action.grouping || '', 'msgpack', ok1, 'signature', ok2); if (!(ok1 && ok2)) fail++;
  }
  process.exit(fail ? 1 : 0);
})();
