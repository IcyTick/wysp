import { INestApplication, VersioningType } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import type { Application } from 'express';
import { API_PREFIX } from '@wysp/shared';
import { ENV, type Env } from '../config/env';
import { AllExceptionsFilter } from './all-exceptions.filter';
import { requestId } from './request-id.middleware';
import { validationPipe } from './validation';

/**
 * Everything that makes the HTTP app behave consistently. Shared by main.ts and the e2e tests so
 * tests exercise exactly what production runs.
 *
 *   /api/health            liveness   (unversioned)
 *   /api/v1/...            versioned REST resources
 *   /api/docs, /api/docs-json   OpenAPI (when API_DOCS_ENABLED)
 */
export function configureApp(app: INestApplication) {
  const env = app.get<Env>(ENV);

  (app.getHttpAdapter().getInstance() as Application).set('trust proxy', env.TRUST_PROXY);
  app.use(requestId);
  // Swagger UI needs inline scripts; a JSON API does not. CSP stays on whenever docs are off.
  app.use(helmet({ contentSecurityPolicy: env.API_DOCS_ENABLED ? false : undefined }));
  app.use(cookieParser());
  app.enableCors({
    origin: env.WEB_ORIGIN,
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'X-Request-Id'],
    exposedHeaders: ['X-Request-Id'],
  });

  app.setGlobalPrefix(API_PREFIX);
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(validationPipe());
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();

  if (env.API_DOCS_ENABLED) {
    const config = new DocumentBuilder()
      .setTitle('WYSP API')
      .setDescription(
        'Versioned REST API. Authentication is a session cookie (httpOnly); errors share one shape (ApiErrorBody).',
      )
      .setVersion('1.0')
      .addCookieAuth(env.SESSION_COOKIE_NAME, { type: 'apiKey', in: 'cookie' }, 'session')
      .build();
    SwaggerModule.setup(`${API_PREFIX}/docs`, app, SwaggerModule.createDocument(app, config), {
      jsonDocumentUrl: `${API_PREFIX}/docs-json`,
    });
  }
}
