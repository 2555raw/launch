#!/usr/bin/env node
/* Corody MCP server: gives an AI agent its mandate as tools. Runs over stdio, so any MCP client can launch it.
 *
 *   AGENT_ID     the agent's id in the Corody registry
 *   AGENT_KEY    the agent's signing key (the mandate's agentKey). Without it the server is read-only.
 *   CORODY_RPC   Elysium RPC, default the Corody proxy
 *   DEPLOYMENT   path to a deployment file. Without it, the addresses are read from https://corody.xyz/deployment.json
 *
 * Tools: corody_mandate (balance, limits, what is left), corody_check_payment, corody_pay, corody_pending, corody_endowment.
 */
const path = require("path");
const { McpServer } = require("@modelcontextprotocol/sdk/server/mcp.js");
const { StdioServerTransport } = require("@modelcontextprotocol/sdk/server/stdio.js");
const { z } = require("zod");
const { connect, ethers } = require("../sdk/corody");

const agentId = process.env.AGENT_ID;
if (!agentId) { console.error("Set AGENT_ID."); process.exit(1); }
let c, signer;   // set in main(), once the addresses are known

const text = (o) => ({ content: [{ type: "text", text: typeof o === "string" ? o : JSON.stringify(o, null, 2) }] });
const fail = (m) => ({ content: [{ type: "text", text: m }], isError: true });
const accounts = async () => { const a = await c.accountsOf(agentId); if (!a.open) throw new Error(`Agent ${agentId} has no Corody endowment yet.`); return a; };

const server = new McpServer({ name: "corody", version: "0.1.0" });

server.tool("corody_mandate", "Your spending account: USDC balance, caps per payment, day and month, and what you can still spend now.", {},
  async () => { try { return text(await c.mandateStatus((await accounts()).mandate)); } catch (e) { return fail(e.message); } });

server.tool("corody_check_payment", "Check whether a payment would go through, without sending it.",
  { to: z.string().describe("Recipient address, 0x…"), amount_usdc: z.number().positive() },
  async ({ to, amount_usdc }) => { try { const why = await c.checkPayment((await accounts()).mandate, to, amount_usdc); return text(why ? { ok: false, reason: why } : { ok: true }); } catch (e) { return fail(e.message); } });

server.tool("corody_pay", "Pay a provider in USDC from your mandate. Inside your limits it settles at once; above the approval threshold it waits for your owner.",
  { to: z.string().describe("Recipient address, 0x…"), amount_usdc: z.number().positive(), memo: z.string().max(31).optional().describe("Short note, e.g. the invoice or job id") },
  async ({ to, amount_usdc, memo }) => {
    if (!signer) return fail("This server has no AGENT_KEY, so it cannot pay.");
    try { return text(await c.pay((await accounts()).mandate, signer, to, amount_usdc, memo || "")); } catch (e) { return fail(e.shortMessage || e.message); }
  });

server.tool("corody_pending", "Payments waiting for your owner's approval.", {},
  async () => { try { return text(await c.pendingRequests((await accounts()).mandate)); } catch (e) { return fail(e.message); } });

server.tool("corody_endowment", "Your endowment: what it holds, the average it pays on, and when the next draw lands.", {},
  async () => { try { return text(await c.endowmentStatus((await accounts()).endowment)); } catch (e) { return fail(e.message); } });

async function main() {
  let deployment;
  if (process.env.DEPLOYMENT) deployment = require(path.resolve(process.env.DEPLOYMENT));
  else {
    const r = await fetch(process.env.DEPLOYMENT_URL || "https://corody.xyz/deployment.json");
    if (!r.ok) { console.error("Corody is not deployed yet: no deployment.json at corody.xyz."); process.exit(1); }
    deployment = await r.json();
  }
  c = connect({ rpc: process.env.CORODY_RPC || "https://corody.xyz/rpc", deployment });
  signer = process.env.AGENT_KEY ? new ethers.Wallet(process.env.AGENT_KEY, c.provider) : null;
  await server.connect(new StdioServerTransport());
  console.error(`corody MCP server for agent ${agentId}${signer ? ` (key ${signer.address})` : " (read-only)"}`);
}
main().catch((e) => { console.error(e.message); process.exit(1); });
