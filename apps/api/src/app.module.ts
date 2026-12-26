import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { CorsOptionsDelegate } from '@nestjs/common/interfaces/external/cors-options.interface';
import type { IncomingMessage } from 'node:http';
import { registerDocs } from './core/docs';
import { HttpErrorFilter } from './core/errors';
import { CoreModule } from './core/core.module';
import { appConfig } from './core/config';
import { requestMiddleware } from './core/http';
import { IdentityModule } from './modules/identity/identity.module';
import { OrganisationModule } from './modules/organisation/organisation.module';
import { VehiclesModule } from './modules/vehicles/vehicles.module';
import { CatalogueRegistersModule } from './modules/catalogue/catalogue-registers.module';
import { CatalogueModule } from './modules/catalogue/catalogue.module';
import { CustomersModule } from './modules/customers/customers.module';
import { SalesModule } from './modules/sales/sales.module';
import { WorkshopModule } from './modules/workshop/workshop.module';
import { ReportingModule } from './modules/reporting/reporting.module';
import { SuppliersModule } from './modules/suppliers/suppliers.module';
import { PromotionsModule } from './modules/promotions/promotions.module';
import { PricingModule } from './modules/pricing/pricing.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { CompatibilityModule } from './modules/compatibility/compatibility.module';
import { WebsiteModule } from './modules/website/website.module';
import { DemoContentModule } from './modules/demo-content/demo-content.module';
import { StaffOperationsModule } from './modules/staff-operations/staff-operations.module';
import { RequestsModule } from './modules/requests/requests.module';
import { AdventureModule } from './modules/adventure/adventure.module';

@Module({ imports: [CoreModule, RequestsModule, IdentityModule, StaffOperationsModule, OrganisationModule, VehiclesModule, CatalogueModule, CatalogueRegistersModule, CustomersModule, SalesModule, WorkshopModule, ReportingModule, SuppliersModule, PricingModule, PromotionsModule, InventoryModule, CompatibilityModule, DemoContentModule, WebsiteModule, AdventureModule] })
export class AppModule {}

export async function createApp(config = appConfig()) {
  const app = await NestFactory.create(AppModule, { abortOnError: false });
  app.use(requestMiddleware(config.ENVIRONMENT, config.LOG_LEVEL));
  const origins = config.PUBLIC_ORIGINS;
  if (origins.length) {
    const cors: CorsOptionsDelegate<IncomingMessage> = (request, done) => {
      const path = request.url?.split('?', 1)[0] ?? '';
      const method = request.method === 'OPTIONS' ? request.headers['access-control-request-method'] : request.method;
      const publicIntake = method === 'POST' && ['/v1/requests', '/v1/public/sales/enquiries',
        '/v1/public/workshop/appointment-requests', '/v1/public/cart/calculate', '/v1/public/adventure/enquiries'].includes(path);
      const publicRead = method === 'GET' && path.startsWith('/v1/public/');
      done(null, {
        origin: publicIntake || publicRead ? origins : false,
        methods: ['GET', 'POST'],
        allowedHeaders: ['Content-Type', 'Idempotency-Key', 'X-Request-Id'],
        exposedHeaders: ['X-Request-Id'],
      });
    };
    app.enableCors(cors);
  }
  app.useGlobalFilters(new HttpErrorFilter());
  if (config.ENVIRONMENT === 'development' && config.NODE_ENV !== 'production' && config.API_DOCS_ENABLED === 'true') {
    registerDocs(app);
  }
  app.enableShutdownHooks();
  return app;
}
