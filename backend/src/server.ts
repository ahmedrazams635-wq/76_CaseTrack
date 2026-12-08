import mongoose from 'mongoose';
import { createApp } from './app';
import { loadEnv } from './config/env';

async function main() {
  const env = loadEnv();
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongoUri);
  const server = createApp(env).listen(env.port, () => console.log(`CaseTrack API listening on :${env.port}`));
  const stop = () => server.close(() => { mongoose.disconnect().finally(() => process.exit(0)); });
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

main().catch((err) => { console.error('Failed to start:', err.message); process.exit(1); });
