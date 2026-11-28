import { Body, Controller, Get, HttpCode, Post, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type { CookieOptions, Response } from 'express';
import type { Env } from '../config/env';
import { AdminGuard } from './admin.guard';
import { AUTH_COOKIE, SESSION_DAYS } from './auth.constants';
import { AuthService } from './auth.service';
import { LoginDto } from './login.dto';

@Controller('auth')
export class AuthController {
  private readonly cookie: CookieOptions;

  constructor(
    private readonly auth: AuthService,
    config: ConfigService<Env, true>,
  ) {
    this.cookie = {
      httpOnly: true, // page scripts can't read it
      secure: config.get('COOKIE_SECURE', { infer: true }), // https only (on Render)
      sameSite: 'strict', // never sent from other sites
      path: '/api',
    };
  }

  /** POST /api/auth/login { password } — max 5 tries per 15 minutes per IP. */
  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 15 * 60_000 } })
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const token = await this.auth.login(dto.password);
    res.cookie(AUTH_COOKIE, token, { ...this.cookie, maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000 });
    return { ok: true };
  }

  /** POST /api/auth/logout */
  @Post('logout')
  @HttpCode(200)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(AUTH_COOKIE, this.cookie);
    return { ok: true };
  }

  /** GET /api/auth/me — 200 if logged in, 401 if not. The admin page calls this on load. */
  @Get('me')
  @UseGuards(AdminGuard)
  me() {
    return { admin: true };
  }
}
