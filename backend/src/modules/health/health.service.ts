import { isStudentRegistrationAllowed, pingDatabase } from './health.repository.js';

export function getPublicRegistrationStatus(): { allow_student_registration: boolean } {
  return { allow_student_registration: isStudentRegistrationAllowed() };
}

export interface HealthStatus {
  status: 'ok' | 'degraded';
  services: {
    api: 'up';
    database: 'up' | 'down';
  };
  schema_ready: boolean;
  database_engine: 'sqlite';
  journal_mode: string | null;
  timestamp: string;
  uptime_seconds: number;
}

export async function getHealthStatus(): Promise<HealthStatus> {
  const ping = await pingDatabase();
  const isHealthy = ping.up && ping.schemaReady;
  return {
    status: isHealthy ? 'ok' : 'degraded',
    services: {
      api: 'up',
      database: ping.up ? 'up' : 'down',
    },
    schema_ready: ping.schemaReady,
    database_engine: 'sqlite',
    journal_mode: ping.journalMode,
    timestamp: new Date().toISOString(),
    uptime_seconds: Math.round(process.uptime()),
  };
}
