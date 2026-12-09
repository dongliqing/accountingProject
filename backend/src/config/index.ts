import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

// ──────────────────────────────────────────────
// 环境变量加载
// 1) 以「项目根目录」为基准定位 .env 文件，避免受启动时 cwd 影响
// 2) 生产环境（NODE_ENV=production，或从编译产物 dist 启动）优先读取 .env.production
// 3) 不覆盖已存在的真实环境变量（容器 / PM2 等注入的优先）
// ──────────────────────────────────────────────

/** 项目根目录：dev 为 <root>/src/config，prod 为 <root>/dist/config */
const rootDir = path.resolve(__dirname, '../..');

/** 是否从编译产物 dist 启动（node dist/index.js） */
const runningFromDist = path.basename(path.resolve(__dirname, '..')) === 'dist';

/** 运行模式：显式 NODE_ENV 优先；未设置时，从 dist 启动则视为 production */
const mode =
  process.env.NODE_ENV ?? (runningFromDist ? 'production' : 'development');

// 按优先级从高到低加载（先加载者优先，dotenv 默认不覆盖已有值）
const envFiles = [`.env.${mode}.local`, `.env.${mode}`, '.env'];
for (const file of envFiles) {
  const fullPath = path.join(rootDir, file);
  if (fs.existsSync(fullPath)) {
    dotenv.config({ path: fullPath });
  }
}

// 同步运行模式，供下游（prisma / 错误处理 / 路由）读取
process.env.NODE_ENV ??= mode;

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
