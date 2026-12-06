/**
 * Config helper.
 * @module helpers/config/config
 */

// Type imports
import type { ConfigSettings } from '../../types';

// External imports
import { randomBytes } from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

// Internal imports
import userschema from '../../constants/userschema';

// Exports
export type ConfigType = InstanceType<typeof Config>;

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const {
  ALLOWED_ORIGINS,
  BIND_HOST,
  API_RATE_LIMIT,
  AUTH_RATE_LIMIT,
  DB_HOST,
  DB_PORT,
  DB_USER,
  DB_PASSWORD,
  DB_NAME,
  SECRET,
  TRUST_PROXY,
  BLOBS_DIR,
  LOCALES_DIR,
  JOBS_ISOLATION,
  JOBS_LEASE,
  JOBS_MAX_ATTEMPTS,
  JOBS_POLL_INTERVAL,
  JOBS_API_PATH,
  PORT,
  BLOBS,
  S3_BUCKET,
  S3_REGION,
  S3_ENDPOINT,
  S3_FORCE_PATH_STYLE,
  S3_ACCESS_KEY_ID,
  S3_SECRET_ACCESS_KEY,
  RATE_LIMIT_STORE,
} = process.env;

let config: any = {};
if (fs.existsSync(`${process.cwd()}/config.ts`)) {
  config = (await import(`${process.cwd()}/config`)).config;
}
const packageEntry = fileURLToPath(import.meta.resolve('@plone/nick'));
const packageRoot = path.dirname(packageEntry);

/**
 * Get the secret used to sign tokens. The literal default `secret` (from
 * config.ts.sample) is only used in development and tests. Without a real
 * secret other environments get a random secret, so tokens can't be forged,
 * but they are only valid until a restart and not shared between processes.
 * Production requires a real secret (checked when the app starts).
 * @method getSecret
 * @param {string} secret Configured secret.
 * @param {string} env Node environment.
 * @returns {string} Secret.
 */
export function getSecret(secret: string | undefined, env?: string): string {
  if (
    secret &&
    (secret !== 'secret' ||
      ['development', 'test', 'production'].includes(env || ''))
  ) {
    return secret;
  }
  if (['development', 'test'].includes(env || '')) {
    return 'secret';
  }
  return randomBytes(32).toString('hex');
}

/**
 * A model for the config.
 * @class Config
 */
class Config {
  public settings: ConfigSettings;
  static instance: ConfigType;

  /**
   * Construct a Config.
   * @constructs Config
   */
  constructor() {
    this.settings = {
      ...config,
      packageRoot,
      connection: {
        port: parseInt(DB_PORT || config.connection?.port || '5432'),
        host: DB_HOST || config.connection?.host || 'localhost',
        database: DB_NAME || config.connection?.database || 'nick',
        user: DB_USER || config.connection?.user || 'nick',
        password: DB_PASSWORD || config.connection?.password || 'nick',
      },
      blobs: (BLOBS || config.blobs || 'file') as 'file' | 'db' | 's3',
      blobsDir:
        BLOBS_DIR || config.blobsDir || `${__dirname}/../../../var/blobstorage`,
      s3: {
        bucket: S3_BUCKET || config.s3?.bucket || 'my-bucket',
        region: S3_REGION || config.s3?.region || 'us-east-1',
        endpoint: S3_ENDPOINT || config.s3?.endpoint,
        forcePathStyle: S3_FORCE_PATH_STYLE
          ? S3_FORCE_PATH_STYLE === 'true'
          : config.s3?.forcePathStyle || false,
        accessKeyId: S3_ACCESS_KEY_ID || config.s3?.accessKeyId,
        secretAccessKey: S3_SECRET_ACCESS_KEY || config.s3?.secretAccessKey,
      },
      localesDir:
        LOCALES_DIR || config.localesDir || `${__dirname}/../../../locales`,
      host: BIND_HOST || config.host || undefined,
      port: parseInt(PORT || config.port || '8080'),
      secret: getSecret(SECRET || config.secret, process.env.NODE_ENV),
      systemUsers: config.systemUsers || ['admin', 'anonymous'],
      systemGroups: config.systemGroups || ['Owner'],
      cors: {
        allowOrigin:
          ALLOWED_ORIGINS ||
          config.cors?.allowOrigin ||
          'http://localhost:3000',
        allowMethods:
          config.cors?.allowMethods || 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
        allowHeaders:
          config.cors?.allowHeaders || 'Content-Type,Authorization,Accept',
        allowCredentials: config.cors?.allowCredentials ?? true,
        exposeHeaders:
          config.cors?.exposeHeaders || 'Content-Length,Content-Type',
        maxAge: config.cors?.maxAge || 3600,
      },
      xss: config.xss || { stripIgnoreTagBody: ['script'] },
      imageScales: config.imageScales || {
        huge: [1600, 65536],
        great: [1200, 65536],
        larger: [1000, 65536],
        large: [800, 65536],
        teaser: [600, 65536],
        preview: [400, 65536],
        mini: [200, 65536],
        thumb: [128, 128],
        tile: [64, 64],
        icon: [32, 32],
        listing: [16, 16],
      },
      health: config.health || {
        long_running: 3,
        stalled: 30,
      },
      frontendUrl: config.frontendUrl || 'http://localhost:3000',
      prefix: config.prefix || '',
      userRegistration: config.userRegistration || false,
      profiles: config.profiles || ['@plone/nick:default'],
      requestLimit: config.requestLimit || {
        api: '1mb',
        files: '10mb',
        chunk: '1mb',
        batch: 1000,
      },
      push: {
        enabled: config.push?.enabled || false,
        user: config.push?.user || 'admin',
        password: config.push?.password || 'admin',
        url: config.push?.url || 'https://somehost/push',
      },
      rateLimit: {
        api: parseInt(API_RATE_LIMIT || config.rateLimit?.api || '100'),
        auth: parseInt(AUTH_RATE_LIMIT || config.rateLimit?.auth || '5'),
        trustProxy: parseInt(
          TRUST_PROXY || config.rateLimit?.trustProxy || '1',
        ),
        store: (RATE_LIMIT_STORE || config.rateLimit?.store || 'memory') as
          'memory' | 'postgres',
      },
      recyclebin: config.recyclebin || false,
      cache: config.cache || {
        enabled: false,
        anonymousOnly: true,
        etag: false,
        xkeys: false,
        purge: {
          enabled: false,
          urls: [],
        },
        policies: {
          alter: {
            method: 'no-cache',
          },
          manage: {
            method: 'no-cache',
          },
          content: {
            method: 'no-cache',
          },
          dynamic: {
            method: 'public',
            maxAge: 10,
            sMaxAge: 0,
          },
          resource: {
            method: 'public',
            maxAge: 86400,
            sMaxAge: 0,
          },
          stable: {
            method: 'public',
            maxAge: 31536000,
            sMaxAge: 0,
          },
          static: {
            method: 'public',
            maxAge: 31536000,
            sMaxAge: 0,
          },
        },
      },
      ai: config.ai || {
        models: {
          embed: {
            name: 'nomic-embed-text-v2-moe',
            api: 'http://localhost:11434/api/embed',
            dimensions: 768,
            minSimilarity: 0.3,
            enabled: false,
          },
          llm: {
            name: 'qwen3',
            api: 'http://localhost:11434/api/chat',
            contextSize: 10,
            enabled: false,
          },
          vision: {
            name: 'llava',
            api: 'http://localhost:11434/api/generate',
            enabled: false,
          },
        },
      },
      jobs: {
        isolation: (JOBS_ISOLATION || config.jobs?.isolation || 'inline') as
          'inline' | 'process',
        lease: parseInt(JOBS_LEASE || config.jobs?.lease || '60'),
        maxAttempts: parseInt(
          JOBS_MAX_ATTEMPTS || config.jobs?.maxAttempts || '3',
        ),
        backoff: parseInt(config.jobs?.backoff || '10'),
        maxBackoff: parseInt(config.jobs?.maxBackoff || '3600'),
        pollInterval: parseInt(
          JOBS_POLL_INTERVAL || config.jobs?.pollInterval || '2',
        ),
        refreshInterval: parseInt(config.jobs?.refreshInterval || '10'),
        apiPath:
          JOBS_API_PATH ||
          config.jobs?.apiPath ||
          `http://localhost:${PORT || config.port || 8080}`,
      },
      userschema: config.userschema || userschema,
    };
    if (!Config.instance) {
      Config.instance = this;
    }

    return Config.instance;
  }
}

const instance = new Config();
export default instance;
