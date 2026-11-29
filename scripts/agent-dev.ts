/* /api/agent and /api/image in `yarn dev`: the same Vercel functions (api/agent.ts, api/image.ts — Web handlers GET /
   POST) loaded through Vite, so their edits apply without a restart. AI_PROVIDER, AI_MODEL, ANTHROPIC_* / OPENAI_* may come from .env.local (not committed). */
import { loadEnv, type Plugin } from 'vite';

type Handlers = { GET?: (req: Request) => Response | Promise<Response>; POST?: (req: Request) => Response | Promise<Response> };

export function agentDev(): Plugin {
  return {
    name: 'momo-agent-dev',
    apply: 'serve',
    configureServer(server) {
      for (const [k, v] of Object.entries(loadEnv(server.config.mode, server.config.root, ''))) if (/^(ANTHROPIC_|OPENAI_|AI_)/.test(k)) process.env[k] ??= v;
      for (const name of ['agent', 'image']) server.middlewares.use(`/api/${name}`, async (req, res) => {
        try {
          const mod = await server.ssrLoadModule(`/api/${name}.ts`) as Handlers, fn = mod[req.method as keyof Handlers];
          if (!fn) { res.statusCode = 405; return res.end(); }
          const body = req.method === 'POST' ? await new Promise<Buffer>((ok, ko) => { const b: Buffer[] = []; req.on('data', c => b.push(c)).on('end', () => ok(Buffer.concat(b))).on('error', ko); }) : undefined;
          const r = await fn(new Request(`http://${req.headers.host}${req.originalUrl ?? req.url}`, { method: req.method, headers: req.headers as Record<string, string>, body }));
          res.statusCode = r.status;
          r.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(Buffer.from(await r.arrayBuffer()));
        } catch (e) {
          server.ssrFixStacktrace(e as Error);
          res.statusCode = 500; res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: String((e as Error)?.message ?? e) }));
        }
      });
    },
  };
}
