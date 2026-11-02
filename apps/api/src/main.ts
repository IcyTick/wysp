import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { configureApp } from './common/setup-app';
import { ENV, type Env } from './config/env';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  const env = app.get<Env>(ENV);
  await app.listen(env.PORT);
  const log = new Logger('Bootstrap');
  log.log(`API listening on :${env.PORT}  (${env.NODE_ENV})`);
  if (env.API_DOCS_ENABLED) log.log(`OpenAPI docs: http://localhost:${env.PORT}/api/docs`);
}

void bootstrap();
