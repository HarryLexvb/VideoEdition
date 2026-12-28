import { buildApp } from './app';
import { config } from './config';
import { sweepStorage } from './services/retention';
import { ensureDirs } from './storage/local';

const SWEEP_INTERVAL_MS = 10 * 60 * 1000;

async function main(): Promise<void> {
  ensureDirs();

  const app = await buildApp(
    process.env.NODE_ENV === 'production'
      ? { level: 'info' }
      : { level: 'info', transport: { target: 'pino-pretty' } },
  );

  const sweep = () => {
    const removed = sweepStorage();
    if (removed > 0) app.log.info({ removed }, 'Archivos expirados eliminados');
  };
  sweep();
  setInterval(sweep, SWEEP_INTERVAL_MS).unref();

  await app.listen({ port: config.port, host: config.host });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
