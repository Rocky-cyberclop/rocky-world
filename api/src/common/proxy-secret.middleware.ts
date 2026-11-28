import { timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

/**
 * In production the API sits behind the Cloudflare Worker, which adds `x-proxy-secret`.
 * Requests that skip the Worker (someone calling the Render address directly) are refused,
 * so headers like x-real-client-ip can be trusted. /api/health stays open for Render's health check.
 */
export function proxySecretMiddleware(secret: string | undefined) {
  const expected = secret ? Buffer.from(secret) : null;
  return (req: Request, res: Response, next: NextFunction) => {
    if (!expected || req.path === '/api/health') return next();
    const given = Buffer.from(String(req.headers['x-proxy-secret'] ?? ''));
    if (given.length === expected.length && timingSafeEqual(given, expected)) return next();
    res.status(403).json({ statusCode: 403, message: 'Forbidden' });
  };
}
