import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { AUTH_COOKIE } from './auth.constants';
import { AuthService } from './auth.service';

/** Put @UseGuards(AdminGuard) on any route that only I may use. */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const token = req.cookies?.[AUTH_COOKIE] as string | undefined;
    if (await this.auth.isValid(token)) return true;
    throw new UnauthorizedException('Please log in');
  }
}
