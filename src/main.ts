import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { NestExpressApplication } from '@nestjs/platform-express'; 
import { join } from 'path'; 
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './common/filters/http-exception.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const logger = new Logger('Bootstrap');

  // CORS — va primero para interceptar preflight OPTIONS antes del router
  // Origenes permitidos via CORS_ORIGINS (separados por coma). Ej: http://192.168.10.40
  const corsOrigins = (process.env.CORS_ORIGINS || 'http://localhost:4200')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.enableCors({
    origin: corsOrigins,
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
    preflightContinue: false,
    optionsSuccessStatus: 204,
  });

  // Global pipes
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Global filters and interceptors
  app.useGlobalFilters(new GlobalExceptionFilter());
  app.useGlobalInterceptors(new LoggingInterceptor(), new TransformInterceptor());

  app.useStaticAssets(join(__dirname, '..', 'public'));

  // SPA Fallback — intercepta ANTES de que NestJS devuelva 404 para rutas de Angular.
  // Cuando el browser navega directamente a una ruta (F5 / refresh), manda
  // Accept: text/html. Las llamadas de API desde HttpClient mandan Accept: application/json.
  // Así distinguimos navegacion de browser de llamadas a la API sin necesitar prefijo /api.
  // Nota: /api/docs (Swagger) queda excluido porque su Accept también incluye text/html,
  //       pero la ruta empieza con /api por lo que no se intercepta.
  app.use((req: any, res: any, next: any) => {
    const acceptsHtml = (req.headers['accept'] as string)?.includes('text/html');
    const isApiPath = req.path.startsWith('/api');
    if (req.method === 'GET' && acceptsHtml && !isApiPath) {
      return res.sendFile(join(__dirname, '..', 'public', 'index.html'));
    }
    next();
  });

  // Swagger
  const config = new DocumentBuilder()
    .setTitle('SIGUS API')
    .setDescription('Sistema Integrado de Gestión de Usuarios - API')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.APP_PORT || 3000;
  await app.listen(port);
  logger.log(`SIGUS API running on http://localhost:${port}`);
  logger.log(`Swagger docs at http://localhost:${port}/api/docs`);
}
bootstrap();