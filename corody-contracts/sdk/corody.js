/* Corody SDK: what an agent, an owner or a keeper needs to read and use Corody on Elysium.
 * Depends only on ethers v6.
 *
 *   const corody = require("./sdk/corody");
 *   const c = corody.connect({ rpc: "https://corody.xyz/rpc", deployment: require("./deployments/elysium.json") });
 *   const { mandate } = await c.accountsOf(agentId);
 *   console.log(await c.mandateStatus(mandate));
 *   await c.pay(mandate, agentWallet, "0xProvider…", "12.50", "x402:gpu-hour");
 */
const { ethers } = require("ethers");

const ABI = {
  factory: [
    "function endowmentOf(uint256) view returns (address)", "function mandateOf(uint256) view returns (address)",
    "function addressesOf(uint256) view returns (address endowment, address mandate)",
    "function open(uint256 agentId, uint256 rateBps, address agentKey, (uint256 perPayment, uint256 perDay, uint256 perMonth, uint256 approvalAbove) limits) returns (address, address)",
    "event Opened(uint256 indexed agentId, address endowment, address mandate, uint256 rateBps)",
  ],
  registry: ["function register(string agentURI) returns (uint256)", "function ownerOf(uint256) view returns (address)", "function tokenURI(uint256) view returns (string)",
    "event Registered(uint256 indexed agentId, address indexed owner, string agentURI)"],
  endowment: [
    "function agentId() view returns (uint256)", "function mandate() view returns (address)", "function rateBps() view returns (uint256)",
    "function accepted() view returns (bool)", "function acceptedAt() view returns (uint64)", "function createdAt() view returns (uint64)",
    "function valuation() view returns (uint256)", "function average() view returns (uint256)", "function valuationCount() view returns (uint256)",
    "function nextDrawAt() view returns (uint256)", "function previewDraw() view returns (uint256)", "function owner() view returns (address)",
    "function lastDraw() view returns (uint64)", "function usdc() view returns (address)", "function principal() view returns (address)",
    "function convert(uint256 amount, bytes data) returns (uint256)", "event Converted(uint256 principalSold, uint256 usdcReceived, uint256 usdcExpected)",
    "function giveUsdc(uint256)", "function givePrincipal(uint256)", "function giveNative() payable", "function accept()", "function reclaim()", "function draw() returns (uint256)",
    "event Draw(uint256 indexed quarter, uint256 valuation, uint256 average, uint256 owed, uint256 paid, uint256 fee)",
  ],
  mandate: [
    "function owner() view returns (address)", "function agentKey() view returns (address)", "function token() view returns (address)",
    "function balance() view returns (uint256)", "function perPayment() view returns (uint256)", "function perDay() view returns (uint256)",
    "function perMonth() view returns (uint256)", "function approvalAbove() view returns (uint256)", "function paused() view returns (bool)",
    "function allowlistOn() view returns (bool)", "function allowed(address) view returns (bool)", "function pendingCount() view returns (uint256)",
    "function pending(uint256) view returns (address to, uint256 amount, bytes32 memo, uint64 createdAt, bool done)",
    "function headroom() view returns (uint256 today, uint256 thisMonth, uint256 bal)",
    "function pay(address to, uint256 amount, bytes32 memo) returns (uint256)", "function approve(uint256)", "function reject(uint256)",
    "function setLimits(uint256,uint256,uint256,uint256)", "function setPaused(bool)", "function setAgentKey(address)", "function withdraw(address,uint256)",
    "event Paid(address indexed to, uint256 amount, bytes32 memo, address by)",
    "event Requested(uint256 indexed id, address indexed to, uint256 amount, bytes32 memo)",
  ],
  feed: ["function post(int256)", "function latestRoundData() view returns (uint80, int256, uint256, uint256, uint80)", "function maxMoveBps() view returns (uint16)"],
  guard: ["function price(address) view returns (uint256)"],
  erc20: ["function approve(address,uint256) returns (bool)", "function balanceOf(address) view returns (uint256)", "function allowance(address,address) view returns (uint256)"],
};

const USDC_DECIMALS = 6;
const usd = (units) => Number(ethers.formatUnits(units, USDC_DECIMALS));
const memoBytes = (m) => (m ? ethers.encodeBytes32String(String(m).slice(0, 31)) : ethers.ZeroHash);
const memoText = (b) => { try { return b === ethers.ZeroHash ? "" : ethers.decodeBytes32String(b); } catch { return b; } };

function connect({ rpc, deployment, provider }) {
  const p = provider || new ethers.JsonRpcProvider(rpc, deployment.chainId ? Number(deployment.chainId) : undefined, { staticNetwork: true });
  const at = (addr, abi, runner = p) => new ethers.Contract(addr, abi, runner);
  const factory = at(deployment.factory, ABI.factory);
  const registry = at(deployment.registry, ABI.registry);

  return {
    provider: p, deployment, ABI,

    /** The endowment and mandate of an agent, and whether they are open. */
    async accountsOf(agentId) {
      const [endowment, mandate] = await Promise.all([factory.endowmentOf(agentId), factory.mandateOf(agentId)]);
      return { agentId: String(agentId), open: endowment !== ethers.ZeroAddress, endowment, mandate };
    },

    /** Everything an agent needs before it pays: balance, limits, what is left today and this month. */
    async mandateStatus(mandate) {
      const m = at(mandate, ABI.mandate);
      const [owner, agentKey, bal, perPayment, perDay, perMonth, approvalAbove, paused, allowlistOn, pendingCount, head] = await Promise.all([
        m.owner(), m.agentKey(), m.balance(), m.perPayment(), m.perDay(), m.perMonth(), m.approvalAbove(), m.paused(), m.allowlistOn(), m.pendingCount(), m.headroom()]);
      return {
        mandate, owner, agentKey, paused, allowlistOn, pendingRequests: Number(pendingCount),
        balanceUsdc: usd(bal), limits: { perPayment: usd(perPayment), perDay: usd(perDay), perMonth: usd(perMonth), approvalAbove: usd(approvalAbove) },
        leftToday: usd(head.today), leftThisMonth: usd(head.thisMonth),
        canPayNow: !paused ? Math.min(usd(bal), usd(perPayment), usd(head.today), usd(head.thisMonth)) : 0,
      };
    },

    /** Check a payment against the mandate without sending it. Returns null if it would go through, or the reason. */
    async checkPayment(mandate, to, amount) {
      const s = await this.mandateStatus(mandate), a = Number(amount);
      if (s.paused) return "The mandate is paused by its owner.";
      if (!(a > 0)) return "The amount must be above zero.";
      if (a > s.limits.perPayment) return `Above the per-payment cap of ${s.limits.perPayment} USDC.`;
      if (a > s.leftToday) return `Only ${s.leftToday} USDC left today.`;
      if (a > s.leftThisMonth) return `Only ${s.leftThisMonth} USDC left this month.`;
      if (a > s.balanceUsdc) return `The mandate holds only ${s.balanceUsdc} USDC.`;
      if (s.allowlistOn && !(await at(mandate, ABI.mandate).allowed(to))) return "This recipient is not on the mandate's allowlist.";
      return null;
    },

    /** Pay from a mandate with the agent's key. Settles at once, or becomes a request if above the approval threshold. */
    async pay(mandate, agentSigner, to, amountUsdc, memo = "") {
      const why = await this.checkPayment(mandate, to, amountUsdc);
      if (why) throw new Error(why);
      const m = at(mandate, ABI.mandate, agentSigner.connect ? agentSigner.connect(p) : agentSigner);
      const tx = await m.pay(ethers.getAddress(to), ethers.parseUnits(String(amountUsdc), USDC_DECIMALS), memoBytes(memo));
      const r = await tx.wait();
      const iface = new ethers.Interface(ABI.mandate);
      for (const log of r.logs) {
        try { const ev = iface.parseLog(log);
          if (ev && ev.name === "Requested") return { status: "awaiting-owner-approval", requestId: Number(ev.args.id), tx: r.hash };
          if (ev && ev.name === "Paid") return { status: "paid", to: ev.args.to, amountUsdc: usd(ev.args.amount), memo: memoText(ev.args.memo), tx: r.hash };
        } catch { /* a token transfer log */ }
      }
      return { status: "sent", tx: r.hash };
    },

    /** Requests waiting for the owner. */
    async pendingRequests(mandate) {
      const m = at(mandate, ABI.mandate), n = Number(await m.pendingCount()), out = [];
      for (let i = 0; i < n; i++) { const r = await m.pending(i); if (!r.done) out.push({ id: i, to: r.to, amountUsdc: usd(r.amount), memo: memoText(r.memo), createdAt: Number(r.createdAt) }); }
      return out;
    },

    /** The endowment: what it holds, its average, the next draw. */
    async endowmentStatus(endowment) {
      const e = at(endowment, ABI.endowment);
      const [agentId, rateBps, accepted, valuation, average, count, nextDrawAt, owner, mandate] = await Promise.all([
        e.agentId(), e.rateBps(), e.accepted(), e.valuation().catch(() => null), e.average(), e.valuationCount(), e.nextDrawAt(), e.owner(), e.mandate()]);
      let preview = null; try { preview = usd(await e.previewDraw()); } catch { /* stale price */ }
      return {
        endowment, agentId: String(agentId), owner, mandate, accepted, yearlyRatePct: Number(rateBps) / 100,
        valuationUsd: valuation == null ? null : Number(ethers.formatUnits(valuation, 18)),
        averageUsd: Number(ethers.formatUnits(average, 18)), quartersRecorded: Number(count),
        nextDrawAt: Number(nextDrawAt) ? new Date(Number(nextDrawAt) * 1000).toISOString() : null, nextDrawUsdc: preview,
      };
    },

    /** Endowments opened so far, from the factory's events. */
    async openedSince(fromBlock = deployment.deployBlock || 0) {
      // in chunks: public RPCs cap the block range of one log query
      const head = await p.getBlockNumber(), STEP = 9000, logs = [];
      for (let b = fromBlock; b <= head; b += STEP + 1) logs.push(...await factory.queryFilter(factory.filters.Opened(), b, Math.min(head, b + STEP)));
      return logs.map((l) => ({ agentId: String(l.args.agentId), endowment: l.args.endowment, mandate: l.args.mandate, block: l.blockNumber }));
    },

    contracts: { factory, registry, at },
  };
}

module.exports = { connect, ABI, ethers };
