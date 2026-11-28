// Cloudflare Worker for rocky-world.
// Static files (game, about, admin) are served straight from dist/ without running this code.
// Only /api/* runs here (see run_worker_first in wrangler.jsonc): it is forwarded to the backend on Render,
// so the browser sees one address and the login cookie stays same-site.

interface Env {
  /** Backend address, e.g. https://rocky-api.onrender.com (wrangler.jsonc → vars) */
  API_ORIGIN: string;
  /** Shared secret; the backend refuses requests without it (Cloudflare → Variables and Secrets) */
  PROXY_SECRET?: string;
  ASSETS: { fetch(request: Request): Promise<Response> };
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);

    if (!env.API_ORIGIN || env.API_ORIGIN.includes('example')) {
      return json(503, { statusCode: 503, message: 'The backend is not connected yet.' });
    }

    const target = new URL(url.pathname + url.search, env.API_ORIGIN);
    const proxied = new Request(target.toString(), request);
    proxied.headers.set('x-real-client-ip', request.headers.get('cf-connecting-ip') ?? '');
    proxied.headers.set('x-forwarded-host', url.host);
    if (env.PROXY_SECRET) proxied.headers.set('x-proxy-secret', env.PROXY_SECRET);

    try {
      return await fetch(proxied);
    } catch {
      return json(502, { statusCode: 502, message: 'The backend did not answer. Try again in a minute.' });
    }
  },
};
