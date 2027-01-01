import pino from 'pino';
import { buildApp } from './app.js';
import { loadConfig } from './config/env.js';
import { createDb } from './db/db.js';

async function main(): Promise<void> {
  const config = loadConfig();
  const logger = pino({ level: config.logLevel });

  const db = await createDb(config.databaseUrl);
  await db.query('SELECT 1');

  const app = buildApp({ db, config });

  const server = app.listen(config.port, config.host, () => {
    logger.info(
      { host: config.host, port: config.port, nodeEnv: config.nodeEnv, otpChannel: config.otpChannel },
      'Campus Wallet API is listening',
    );
  });

  let shuttingDown = false;
  const shutdown = (signal: string): void => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'Shutting down Campus Wallet API');
    server.close(() => {
      db.close()
        .catch(() => undefined)
        .finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((error: unknown) => {
  console.error('Failed to start Campus Wallet API:', error instanceof Error ? error.message : error);
  process.exit(1);
});
