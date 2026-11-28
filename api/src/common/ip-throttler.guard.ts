import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/**
 * Rate limits per real visitor IP.
 * Behind Cloudflare the visitor IP is in CF-Connecting-IP; behind Render's proxy, in X-Forwarded-For.
 */
@Injectable()
export class IpThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    const cf = req.headers?.['cf-connecting-ip'];
    if (typeof cf === 'string' && cf) return cf;
    return req.ips?.length ? req.ips[0] : req.ip;
  }
}
