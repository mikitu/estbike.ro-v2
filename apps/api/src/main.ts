import { createApp } from './app.module';
import { appConfig } from './core/config';

async function bootstrap() {
  const config = appConfig();
  const app = await createApp(config);
  await app.listen(config.PORT, config.HOST);
}

void bootstrap().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'API startup failed');
  process.exit(1);
});
