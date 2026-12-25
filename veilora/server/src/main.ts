import { createServer, type ServerResponse } from 'node:http';
import { createPublicClient, http, type PublicClient } from 'viem';
import { bsc, bscTestnet } from 'viem/chains';
import { loadConfig, type Config } from './config.ts';
import { HttpError, SECURITY_HEADERS, clientIp, json, rateLimiter, type Req } from './http.ts';
import { proxyZeroX } from './zerox.ts';
import { history } from './history.ts';
import { Store } from './agent/store.ts';
import { makeClients, startRunner } from './agent/runner.ts';
import { postStrategy } from './agent/routes.ts';
import { serveStatic } from './static.ts';

export function createApp(cfg: Config) {
  const store = new Store(cfg.dataDir);
  const pub: Record<number, PublicClient> = {
    56: createPublicClient({ chain: bsc, transport: http(cfg.rpc[56]) }) as PublicClient,
    97: createPublicClient({ chain: bscTestnet, transport: http(cfg.rpc[97]) }) as PublicClient,
  };
  const clients = cfg.agentKey ? makeClients(cfg.rpc, cfg.agentKey as `0x${string}`) : null;
  const limitQuotes = rateLimiter(60, 60_000);
  const limitApi = rateLimiter(120, 60_000);

  const cors = (req: Req, res: ServerResponse) => {
    const origin = req.headers.origin;
    if (origin && cfg.allowedOrigins.includes(origin)) {
      res.setHeader('access-control-allow-origin', origin);
      res.setHeader('vary', 'origin');
      res.setHeader('access-control-allow-headers', 'content-type');
      res.setHeader('access-control-allow-methods', 'GET, POST');
    }
  };

  const server = createServer(async (rawReq, res) => {
    const req = rawReq as Req;
    const url = new URL(req.url, 'http://local');
    try {
      if (url.pathname.startsWith('/api/')) {
        cors(req, res);
        if (req.method === 'OPTIONS') return void res.writeHead(204, SECURITY_HEADERS).end();
        const ip = clientIp(req);
        if (!limitApi(ip)) throw new HttpError(429, 'too many requests');
        if (url.pathname === '/api/health') {
          return json(res, 200, { ok: true, zeroX: !!cfg.zeroXApiKey, history: !!cfg.etherscanApiKey, agentRunner: !!clients, agentChains: cfg.agentChains });
        }
        if (url.pathname.startsWith('/api/0x/') && req.method === 'GET') {
          if (!limitQuotes(ip)) throw new HttpError(429, 'too many quote requests');
          return await proxyZeroX(req, res, url, cfg.zeroXApiKey);
        }
        if (url.pathname === '/api/history' && req.method === 'GET') return await history(req, res, url, cfg.etherscanApiKey);
        if (url.pathname === '/api/agent/status' && req.method === 'GET') {
          if (!clients) return json(res, 200, { configured: false });
          const vault = url.searchParams.get('vault') ?? '';
          return json(res, 200, { configured: true, agentAddress: clients.account.address, chains: cfg.agentChains, strategies: vault ? store.forVault(vault) : [] });
        }
        if (url.pathname === '/api/agent/strategies' && req.method === 'POST') {
          if (!clients) throw new HttpError(503, 'agent runner is not configured');
          return await postStrategy(req, res, store, pub, cfg.agentChains);
        }
        throw new HttpError(404, 'not found');
      }
      if (cfg.staticDir && (req.method === 'GET' || req.method === 'HEAD')) return serveStatic(cfg.staticDir, req, res, url);
      throw new HttpError(404, 'not found');
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      if (status === 500) console.error(e);
      if (!res.headersSent) json(res, status, { error: status === 500 ? 'internal error' : (e as Error).message });
      else res.end();
    }
  });

  const stopRunner = clients ? startRunner(store, clients, cfg.runnerIntervalMs) : () => undefined;
  return { server, store, stop: () => { stopRunner(); server.close(); } };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const cfg = loadConfig();
  const { server } = createApp(cfg);
  server.listen(cfg.port, cfg.host, () => {
    console.log(`VEILORA API on http://${cfg.host}:${cfg.port}`);
    console.log(`  0x quotes: ${cfg.zeroXApiKey ? 'on' : 'off (ZEROX_API_KEY not set)'}`);
    console.log(`  history:   ${cfg.etherscanApiKey ? 'on' : 'off (ETHERSCAN_API_KEY not set)'}`);
    console.log(`  agent:     ${cfg.agentKey ? `on, chains ${cfg.agentChains.join(',')}` : 'off (VEILORA_AGENT_KEY not set)'}`);
    if (cfg.staticDir) console.log(`  serving:   ${cfg.staticDir}`);
  });
}
