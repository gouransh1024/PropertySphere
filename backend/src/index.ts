import { createApp } from './app';
import { env } from './config/env';
import { getDb } from './db/store';

// Initialize seed database on boot
getDb();

const app = createApp();
const server = app.listen(env.PORT, () => {
  console.log(
    JSON.stringify({
      ts: new Date().toISOString(),
      level: 'info',
      msg: `PropertySphere API listening on http://localhost:${env.PORT}`,
      env: env.NODE_ENV,
    })
  );
});

// Graceful shutdown
function shutdown(signal: string) {
  console.log(JSON.stringify({ ts: new Date().toISOString(), level: 'info', msg: `Received ${signal}, shutting down gracefully...` }));
  server.close(() => {
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 8000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
