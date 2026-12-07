import type { Context } from 'hono';
import postgres, { type Sql } from 'postgres';
import type { AppEnv } from '../types/env';

export type DbClient = Sql;

export function createDbClient(connectionString: string): DbClient {
  return postgres(connectionString, {
    max: 5,
    prepare: false,
    fetch_types: false,
    idle_timeout: 5,
    connect_timeout: 10,
  });
}

export function closeDbSafely(sql: DbClient, c?: Context<AppEnv>): void {
  const closing = sql.end({ timeout: 2 }).catch(() => undefined);
  if (!c) return;

  try {
    c.executionCtx.waitUntil(closing);
  } catch {
    // En tests unitarios (app.request sin ExecutionContext) no existe waitUntil
  }
}
