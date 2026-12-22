import { buildApp } from './app.js';
import { env } from './config/env.js';
import { closeDb } from './db/index.js';

async function start(): Promise<void> {
  const app = await buildApp();

  const shutdown = async (signal: string) => {
    app.log.info(`Nhận tín hiệu ${signal}, đang đóng server...`);
    try {
      await app.close();
      await closeDb();
      process.exit(0);
    } catch (err) {
      app.log.error(err, 'Lỗi khi đóng server.');
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ port: env.PORT, host: env.HOST });
}

start().catch((err) => {
  console.error('Không thể khởi động CHEMORA Backend:', err);
  process.exit(1);
});
