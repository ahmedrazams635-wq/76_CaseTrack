import path from 'node:path';

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

export function loadEnv() {
  const jwtSecret = required('JWT_SECRET');
  if (jwtSecret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
  return {
    port: Number(process.env.PORT ?? 4000),
    mongoUri: required('MONGODB_URI', 'mongodb://localhost:27017/casetrack'),
    jwtSecret,
    jwtExpiresInSeconds: Number(process.env.JWT_EXPIRES_IN_SECONDS ?? 28800),
    corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
    cookieSecure: process.env.COOKIE_SECURE === 'true',
    uploadDir: path.resolve(process.env.UPLOAD_DIR ?? 'uploads'),
    maxUploadBytes: Number(process.env.MAX_UPLOAD_MB ?? 10) * 1024 * 1024,
  };
}
export type Env = ReturnType<typeof loadEnv>;
