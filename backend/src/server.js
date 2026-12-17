import { app } from './app.js';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';
import { startInProcessScheduler } from './jobs/scheduler.js';

const server = app.listen(env.port, () => {
  console.log(`[api] listening on http://localhost:${env.port}`);
});

let stopScheduler = null;
if (process.env.RUN_SCHEDULER_IN_PROCESS === 'true') {
  stopScheduler = startInProcessScheduler(30_000);
}

async function shutdown() {
  console.log('[api] shutting down...');
  if (stopScheduler) stopScheduler();
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
