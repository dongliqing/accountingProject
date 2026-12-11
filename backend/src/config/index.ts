import path from 'path';
import dotenv from 'dotenv';

// ──────────────────────────────────────────────
// 环境变量加载
// 统一约定：无论开发还是生产，都只读取「项目根目录/.env」。
// 这样应用、docker compose、prisma CLI 三方读的是同一份配置，无需软链或复制。
// 不覆盖已存在的真实环境变量（容器 / PM2 注入的优先）。
// ──────────────────────────────────────────────

/** 项目根目录：dev 为 <root>/src/config，prod 为 <root>/dist/config */
const rootDir = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(rootDir, '.env') });

/** 是否从编译产物 dist 启动（node dist/index.js） */
const runningFromDist = path.basename(path.resolve(__dirname, '..')) === 'dist';

// NODE_ENV 缺省时按启动方式推断，供下游（prisma / 错误处理 / 路由）读取
process.env.NODE_ENV ??= runningFromDist ? 'production' : 'development';

function required(key: string, fallback?: string): string {
  const value = process.env[key] ?? fallback;
  if (value === undefined) {
    throw new Error(`[Config] 缺少必需的环境变量: ${key}`);
  }
  return value;
}

export const config = {
  /** 运行环境 */
  nodeEnv: required('NODE_ENV', 'development'),
  /** 服务端口 */
  port: parseInt(required('PORT', '3000'), 10),

  /** JWT 密钥 */
  jwtSecret: required('JWT_SECRET', 'accounting-assistant-secret-dev'),

  /** 数据库连接字符串 */
  databaseUrl: required('DATABASE_URL'),

  log: {
    level: process.env.LOG_LEVEL ?? 'info',
  },
} as const;

export type AppConfig = typeof config;

/**
 * 全局 API 路径前缀。
 * 一台服务器部署多个项目时用于区分本项目，所有接口变为 /account/api/...。
 * 修改此处即可整体调整前缀（app.ts 的静态资源挂载与 config/upload.ts 的文件 URL 会同步跟随）。
 */
export const API_PREFIX = '/account';
