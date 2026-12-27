import { Pool, QueryResult, QueryResultRow } from 'pg';

export interface DatabaseStatus {
  isConfigured: boolean;
  isConnected: boolean;
  mode: 'postgres' | 'demo_fallback';
  provider: 'postgresql' | 'cloudsql' | 'neon' | 'supabase' | 'demo_memory';
  message: string;
  databaseName?: string;
  host?: string;
  tableCount?: number;
  tablesFound?: string[];
  lastChecked: string;
}

// Global cached pool to avoid connection exhaustion during Next.js hot-reloads
let globalPool: Pool | null = null;
let cachedConnectionString: string | null = null;
let connectionBlockedUntil = 0;
let lastConnectionError: string | null = null;
let lastWarningKey: string | null = null;

const CONNECTION_RETRY_BACKOFF_MS = 60_000;

const CONNECTION_ERROR_CODES = new Set([
  'ENOTFOUND',
  'EAI_AGAIN',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ECONNRESET',
  'EPIPE',
  '28P01',
  '3D000',
]);

const PLACEHOLDER_HOSTS = new Set(['host', 'hostname', 'your-host', 'your-db-host', 'example.com']);

interface ParsedDatabaseConfig {
  valid: boolean;
  reason?: string;
  connectionString?: string;
  host?: string;
  databaseName?: string;
  sslDisabled?: boolean;
  sslRequired?: boolean;
}

function parseDatabaseUrl(raw?: string): ParsedDatabaseConfig {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return { valid: false, reason: 'missing' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      reason: 'must be a valid postgresql:// or postgres:// connection string',
    };
  }

  if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') {
    return {
      valid: false,
      reason: 'must start with postgresql:// or postgres://',
    };
  }

  const host = parsed.hostname.trim().toLowerCase();
  if (!host || PLACEHOLDER_HOSTS.has(host)) {
    return {
      valid: false,
      reason: 'does not contain a valid database hostname',
    };
  }

  const sslMode = parsed.searchParams.get('sslmode')?.toLowerCase();
  const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  const sslDisabled = sslMode === 'disable';
  const sslRequired =
    !sslDisabled &&
    (sslMode === 'require' ||
      sslMode === 'verify-full' ||
      sslMode === 'verify-ca' ||
      host.includes('supabase') ||
      host.includes('neon.tech') ||
      (process.env.NODE_ENV === 'production' && !isLocalHost));

  const databaseName = parsed.pathname.replace(/^\//, '') || undefined;

  return {
    valid: true,
    connectionString: trimmed,
    host,
    databaseName,
    sslDisabled,
    sslRequired,
  };
}

function isConnectionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code?: unknown }).code || '') : '';
  if (CONNECTION_ERROR_CODES.has(code)) return true;
  const message = 'message' in err ? String((err as { message?: unknown }).message || '') : '';
  return (
    message.includes('ENOTFOUND') ||
    message.includes('ECONNREFUSED') ||
    message.includes('EAI_AGAIN') ||
    message.includes('ETIMEDOUT') ||
    message.includes('Connection terminated') ||
    message.includes('timeout exceeded when trying to connect')
  );
}

function logFallbackOnce(key: string, message: string): void {
  if (lastWarningKey === key) return;
  lastWarningKey = key;
  console.warn(message);
}

function syncCacheWithEnv(raw?: string): void {
  const normalized = raw?.trim() || null;
  if (normalized === cachedConnectionString) return;

  if (globalPool) {
    globalPool.end().catch(() => {});
    globalPool = null;
  }
  cachedConnectionString = normalized;
  connectionBlockedUntil = 0;
  lastConnectionError = null;
  lastWarningKey = null;
}

export function getPostgresPool(): Pool | null {
  const raw = process.env.DATABASE_URL;
  syncCacheWithEnv(raw);

  const config = parseDatabaseUrl(raw);
  if (!config.valid || !config.connectionString) {
    if (config.reason && config.reason !== 'missing') {
      logFallbackOnce(
        `invalid:${config.reason}`,
        `DATABASE_URL ${config.reason}. Using demo in-memory fallback store.`
      );
    }
    return null;
  }

  if (Date.now() < connectionBlockedUntil) {
    return null;
  }

  if (globalPool) {
    return globalPool;
  }

  try {
    globalPool = new Pool({
      connectionString: config.connectionString,
      ssl: config.sslRequired ? { rejectUnauthorized: false } : undefined,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });

    globalPool.on('error', (err) => {
      if (isConnectionError(err)) {
        connectionBlockedUntil = Date.now() + CONNECTION_RETRY_BACKOFF_MS;
        lastConnectionError = err.message || 'Database connection lost';
        logFallbackOnce(`pool:${lastConnectionError}`, `PostgreSQL idle connection error: ${lastConnectionError}. Using demo fallback.`);
      }
    });

    return globalPool;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Initialization failed';
    connectionBlockedUntil = Date.now() + CONNECTION_RETRY_BACKOFF_MS;
    lastConnectionError = message;
    logFallbackOnce(`init:${message}`, `Failed to initialize PostgreSQL pool: ${message}. Using demo fallback.`);
    return null;
  }
}

/**
 * Execute a parameterized SQL query with automatic fallback detection.
 * Returns null when PostgreSQL is unconfigured, invalid, or temporarily unreachable.
 */
export async function executeQuery<T extends QueryResultRow = any>(
  text: string,
  params: any[] = []
): Promise<QueryResult<T> | null> {
  const pool = getPostgresPool();
  if (!pool) return null;

  try {
    const res = await pool.query<T>(text, params);
    lastConnectionError = null;
    return res;
  } catch (err) {
    if (isConnectionError(err)) {
      const message = err instanceof Error ? err.message : 'Database unreachable';
      connectionBlockedUntil = Date.now() + CONNECTION_RETRY_BACKOFF_MS;
      lastConnectionError = message;
      logFallbackOnce(
        `conn:${message}`,
        `PostgreSQL unreachable (${message}). Temporarily using demo in-memory fallback store.`
      );
      return null;
    }

    console.warn(`Database query failed [${text.slice(0, 50)}...]:`, err instanceof Error ? err.message : err);
    throw err;
  }
}

/**
 * Check connectivity and report active database status.
 */
export async function checkDatabaseStatus(): Promise<DatabaseStatus> {
  const raw = process.env.DATABASE_URL;
  const now = new Date().toISOString();
  syncCacheWithEnv(raw);

  const config = parseDatabaseUrl(raw);
  if (!config.valid) {
    if (config.reason === 'missing') {
      return {
        isConfigured: false,
        isConnected: false,
        mode: 'demo_fallback',
        provider: 'demo_memory',
        message:
          'DATABASE_URL is not set. Operating in Fictional Demo / Local Fallback mode. Configure PostgreSQL or Cloud SQL to enable multi-tenant persistent storage.',
        lastChecked: now,
      };
    }

    return {
      isConfigured: false,
      isConnected: false,
      mode: 'demo_fallback',
      provider: 'demo_memory',
      message: `DATABASE_URL is invalid (${config.reason}). Operating in safe demo fallback mode.`,
      lastChecked: now,
    };
  }

  if (Date.now() < connectionBlockedUntil && lastConnectionError) {
    return {
      isConfigured: true,
      isConnected: false,
      mode: 'demo_fallback',
      provider: 'postgresql',
      host: config.host,
      databaseName: config.databaseName,
      message: `Failed to connect to PostgreSQL: ${lastConnectionError}. Using safe demo fallback.`,
      lastChecked: now,
    };
  }

  const pool = getPostgresPool();
  if (!pool) {
    return {
      isConfigured: true,
      isConnected: false,
      mode: 'demo_fallback',
      provider: 'postgresql',
      host: config.host,
      databaseName: config.databaseName,
      message: 'DATABASE_URL provided but client initialization failed. Operating in safe demo fallback mode.',
      lastChecked: now,
    };
  }

  try {
    const client = await pool.connect();
    try {
      const res = await client.query(`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public'
        ORDER BY table_name;
      `);

      const tablesFound = res.rows.map((r) => r.table_name as string);
      connectionBlockedUntil = 0;
      lastConnectionError = null;
      lastWarningKey = null;

      let provider: DatabaseStatus['provider'] = 'postgresql';
      if (config.host?.includes('neon.tech')) provider = 'neon';
      else if (config.host?.includes('supabase')) provider = 'supabase';
      else if (config.host?.includes('cloudsql')) provider = 'cloudsql';

      return {
        isConfigured: true,
        isConnected: true,
        mode: 'postgres',
        provider,
        host: config.host,
        databaseName: config.databaseName,
        message: `Successfully connected to PostgreSQL database with ${tablesFound.length} tables found.`,
        tableCount: tablesFound.length,
        tablesFound,
        lastChecked: now,
      };
    } finally {
      client.release();
    }
  } catch (err: any) {
    const message = err?.message || 'Connection refused';
    if (isConnectionError(err)) {
      connectionBlockedUntil = Date.now() + CONNECTION_RETRY_BACKOFF_MS;
      lastConnectionError = message;
    }
    return {
      isConfigured: true,
      isConnected: false,
      mode: 'demo_fallback',
      provider: 'postgresql',
      host: config.host,
      databaseName: config.databaseName,
      message: `Failed to connect to PostgreSQL: ${message}. Using safe demo fallback.`,
      lastChecked: now,
    };
  }
}
