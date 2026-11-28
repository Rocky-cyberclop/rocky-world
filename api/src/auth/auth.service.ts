import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import type { Env } from '../config/env';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Single admin (me). No users table: the password hash lives in the environment. */
@Injectable()
export class AuthService {
  private readonly passwordHash: string;

  constructor(
    private readonly jwt: JwtService,
    config: ConfigService<Env, true>,
  ) {
    this.passwordHash = Buffer.from(config.get('ADMIN_PASSWORD_HASH_B64', { infer: true }), 'base64').toString(
      'utf8',
    );
  }

  /** Checks the password and returns a signed session token. */
  async login(password: string): Promise<string> {
    const ok = await argon2.verify(this.passwordHash, password).catch(() => false);
    if (!ok) {
      await sleep(500); // slow down guessing
      throw new UnauthorizedException('Wrong password');
    }
    return this.jwt.signAsync({ sub: 'admin' });
  }

  /** True if the token is valid and not expired. */
  async isValid(token: string | undefined): Promise<boolean> {
    if (!token) return false;
    try {
      await this.jwt.verifyAsync(token);
      return true;
    } catch {
      return false;
    }
  }
}
