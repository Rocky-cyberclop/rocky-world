import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/**
 * Rate limits per real visitor IP.
 * Through the Cloudflare Worker the visitor IP comes in x-real-client-ip (trusted because the
 * proxy-secret middleware rejects requests that didn't come through the Worker).
 * Locally there is no Worker, so the socket / X-Forwarded-For address is used.
 */
@Injectable()
export class IpThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    const real = req.headers?.['x-real-client-ip'];
    if (typeof real === 'string' && real) return real;
    return req.ips?.length ? req.ips[0] : req.ip;
  }
}
