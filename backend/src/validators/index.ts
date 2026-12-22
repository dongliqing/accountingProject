import { z } from 'zod';

// ──────────────────────────────────────────────
// 认证相关 Schema
// ──────────────────────────────────────────────

export const loginSchema = z.object({
  username: z.string().min(1, '用户名不能为空'),
  password: z.string().min(1, '密码不能为空'),
});

export type LoginSchemaType = z.infer<typeof loginSchema>;

// ──────────────────────────────────────────────
// 注册相关 Schema（前端先 SHA-256 再传，同登录口径）
// ──────────────────────────────────────────────

/** 用户名规则：3~20 位，字母开头，可含字母/数字/下划线 */
export const usernameSchema = z
  .string()
  .min(3, '用户名至少 3 位')
  .max(20, '用户名最多 20 位')
  .regex(/^[a-zA-Z][a-zA-Z0-9_]*$/, '用户名需字母开头，仅含字母/数字/下划线');

export const registerSchema = z.object({
  username: usernameSchema,
  /** 前端 SHA-256 后的 64 位 hex；后端仅做格式校验，长度由前端保证 ≥6 位明文 */
  password: z
    .string()
    .length(64, '密码格式不正确')
    .regex(/^[a-f0-9]{64}$/, '密码格式不正确'),
});

export type RegisterSchemaType = z.infer<typeof registerSchema>;

/** 重名校验：GET /api/auth/check-username?username=xxx */
export const checkUsernameQuerySchema = z.object({
  username: usernameSchema,
});

export type CheckUsernameQuerySchemaType = z.infer<typeof checkUsernameQuerySchema>;

// ──────────────────────────────────────────────
// 用户相关 Schema
// ──────────────────────────────────────────────

export const createUserSchema = z.object({
  email: z.email({ message: 'email 格式不正确' }),
  username: z.string().min(1, '用户名不能为空'),
  passwordHash: z.string().optional(),
  avatar: z.url({ message: 'avatar 必须是有效的 URL' }).optional(),
  phone: z
    .string()
    .regex(/^1[3-9]\d{9}$/, '手机号格式不正确')
    .optional(),
});

export type CreateUserSchemaType = z.infer<typeof createUserSchema>;

export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  pageSize: z.coerce.number().int().positive().max(100).optional().default(20),
});

export type PaginationSchemaType = z.infer<typeof paginationSchema>;

// ──────────────────────────────────────────────
// 通用 Schema
// ──────────────────────────────────────────────

/** 路径参数 :id */
export const idParamSchema = z.object({
  id: z.string().min(1, 'id 不能为空'),
});

export type IdParamSchemaType = z.infer<typeof idParamSchema>;

// ──────────────────────────────────────────────
// 账本相关 Schema
// ──────────────────────────────────────────────

export const ledgerTypeEnum = z.enum(['EXPENSE', 'INCOME']);

export const createLedgerSchema = z.object({
  name: z.string().min(1, '账本名称不能为空').max(20, '账本名称最多 20 个字'),
  description: z.string().max(50, '账本描述最多 50 个字').optional(),
  color: z.string().optional(),
  icon: z.string().optional(),
});

export type CreateLedgerSchemaType = z.infer<typeof createLedgerSchema>;

export const updateLedgerSchema = createLedgerSchema.partial();

export type UpdateLedgerSchemaType = z.infer<typeof updateLedgerSchema>;

// ──────────────────────────────────────────────
// 分类相关 Schema
// ──────────────────────────────────────────────

export const createCategorySchema = z.object({
  name: z.string().min(1, '分类名称不能为空').max(20, '分类名称最多 20 个字'),
  type: ledgerTypeEnum,
  icon: z.string().optional(),
  color: z.string().optional(),
});

export type CreateCategorySchemaType = z.infer<typeof createCategorySchema>;

// ──────────────────────────────────────────────
// 账单相关 Schema
// ──────────────────────────────────────────────

export const createBillSchema = z.object({
  ledgerId: z.string().min(1, '账本不能为空'),
  categoryId: z.string().min(1).optional(),
  type: ledgerTypeEnum,
  amount: z.coerce.number().positive('金额必须大于 0'),
  note: z.string().max(50, '备注最多 50 个字').optional(),
  /** ISO 时间字符串，缺省为当前时间 */
  occurredAt: z.string().optional(),
});

export type CreateBillSchemaType = z.infer<typeof createBillSchema>;

/** 编辑账单 — 与新增共用弹窗，可修改分类 / 类型 / 金额 / 备注 / 时间 */
export const updateBillSchema = z.object({
  categoryId: z.string().min(1).nullable().optional(),
  type: ledgerTypeEnum.optional(),
  amount: z.coerce.number().positive('金额必须大于 0').optional(),
  note: z.string().max(50, '备注最多 50 个字').optional(),
  /** ISO 时间字符串 */
  occurredAt: z.string().optional(),
});

export type UpdateBillSchemaType = z.infer<typeof updateBillSchema>;

export const listBillQuerySchema = z.object({
  ledgerId: z.string().min(1).optional(),
  type: ledgerTypeEnum.optional(),
  /** YYYY-MM */
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/, 'month 格式应为 YYYY-MM')
    .optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  pageSize: z.coerce.number().int().positive().max(500).optional().default(20),
});

export type ListBillQuerySchemaType = z.infer<typeof listBillQuerySchema>;
