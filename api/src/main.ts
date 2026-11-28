import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { proxySecretMiddleware } from './common/proxy-secret.middleware';
import type { Env } from './config/env';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService<Env, true>);

  app.setGlobalPrefix('api'); // every route starts with /api
  app.set('trust proxy', true); // behind Render / Cloudflare: read the real client IP
  app.use(proxySecretMiddleware(config.get('PROXY_SECRET', { infer: true })));
  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.enableShutdownHooks();

  const port = config.get('PORT', { infer: true });
  await app.listen(port, '0.0.0.0');
  Logger.log(`rocky-api listening on http://localhost:${port}/api`, 'Bootstrap');
}

void bootstrap();
