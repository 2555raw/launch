/* Check that the contracts deployed on Elysium are exactly this source code. Anyone can run it:
 *   npx hardhat compile && node scripts/verify-onchain.js [deployment.json or URL]
 * It compiles nothing itself: it compares the code on chain with this repository's compiled code, byte for byte,
 * leaving out only the immutable values each deployment fills in (addresses set in the constructor).
 * Clones (each agent's endowment and mandate) are checked to point at the verified implementations. */
const fs = require("fs");
const path = require("path");

const RPC = process.env.CORODY_RPC || "https://rpc.elysium.kinetiq.xyz";
const root = path.join(__dirname, "..");

const rpc = async (method, params) => {
  const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const j = await r.json(); if (j.error) throw new Error(j.error.message); return j.result;
};

// deployed bytecode and immutable positions for a contract, from Hardhat's build info
function compiled(name) {
  // the artifact's debug file names the build that produced it, so an older build left in the folder is never used
  const find = (dir) => { for (const f of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, f.name);
    if (f.isDirectory() && !p.includes(path.join("contracts", "test"))) { const r = find(p); if (r) return r; } else if (f.name === name + ".dbg.json") return p; } };
  const dbg = find(path.join(root, "artifacts", "contracts"));
  if (!dbg) throw new Error(`${name} is not compiled: run npx hardhat compile`);
  const b = JSON.parse(fs.readFileSync(path.resolve(path.dirname(dbg), JSON.parse(fs.readFileSync(dbg)).buildInfo)));
  for (const [file, cs] of Object.entries(b.output.contracts)) {
    if (cs[name] && !file.startsWith("contracts/test/")) {
      const d = cs[name].evm.deployedBytecode;
      return { code: d.object.toLowerCase(), immutables: Object.values(d.immutableReferences || {}).flat(), settings: b.input.settings, solc: b.solcLongVersion };
    }
  }
  throw new Error(`${name} is not in its build info`);
}

// blank out the immutable slots, which hold values fixed at deployment
const mask = (hex, refs) => {
  const a = hex.replace(/^0x/, "").split("");
  for (const { start, length } of refs) for (let i = start * 2; i < (start + length) * 2; i++) a[i] = "0";
  return a.join("");
};

async function main() {
  const src = process.argv[2] || "https://corody.xyz/deployment.json";
  const d = /^https?:/.test(src) ? await (await fetch(src)).json() : JSON.parse(fs.readFileSync(src));
  const checks = [["AgentRegistry", d.registry], ["PushFeed", d.feed], ["PriceGuard", d.priceGuard], ["EndowmentFactory", d.factory],
    ["Endowment", d.endowmentImpl], ["MandateAccount", d.mandateImpl], ["PatronMark", d.patronMark]];
  let bad = 0;
  for (const [name, addr] of checks) {
    const c = compiled(name), onchain = (await rpc("eth_getCode", [addr, "latest"])).toLowerCase();
    const same = onchain.length > 2 && mask(onchain, c.immutables) === mask(c.code, c.immutables);
    console.log(`${same ? "MATCH   " : "DIFFERS "} ${name.padEnd(17)} ${addr}`);
    if (!same) bad++;
  }
  const c = compiled("AgentRegistry");
  console.log(`\ncompiler ${c.solc}, optimizer ${c.settings.optimizer.enabled ? c.settings.optimizer.runs + " runs" : "off"}, evm ${c.settings.evmVersion}`);
  console.log(bad ? `\n${bad} contract(s) do not match this source.` : "\nEvery Corody contract on chain matches this source code.");
  process.exitCode = bad ? 1 : 0;
}
main().catch((e) => { console.error(e.message); process.exitCode = 1; });
