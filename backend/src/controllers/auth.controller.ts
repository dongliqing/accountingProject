import { Context } from "koa";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import prisma from "../services/prisma";
import { config } from "../config";
import { BadRequestError, UnauthorizedError } from "../middleware/error.handler";
import { BillType } from "@prisma/client";
import { DEFAULT_CATEGORIES } from "../constants/defaultCategories";

// ──────────────────────────────────────────────
// 认证 Controller
// ──────────────────────────────────────────────

const JWT_EXPIRES_IN = "7d";

export interface LoginRequest {
  username: string;
  password: string; // 前端 SHA-256 加密后的密码
}

export interface LoginResponse {
  token: string;
  user: {
    id: string;
    username: string;
    email: string | null;
    avatar: string | null;
    phone: string | null;
    role: string;
  };
}

/** POST /api/auth/login — 用户名密码登录 */
export async function login(ctx: Context) {
  const body = ctx.request.body as Record<string, unknown>;
  const { username, password } = body as unknown as LoginRequest;

  if (!username || !password) {
    throw new BadRequestError("用户名和密码不能为空");
  }
  
  // 查找用户
  const user = await prisma.user.findUnique({
    where: { username },
  });

  if (!user) {
    throw new UnauthorizedError("用户名或密码错误");
  }

  if (!user.isActive) {
    throw new UnauthorizedError("账号已被禁用");
  }

  // 前端传入 SHA-256 哈希后的密码，后端用 bcrypt 比对
  const isMatch = await bcrypt.compare(password, user.passwordHash);

  if (!isMatch) {
    throw new UnauthorizedError("用户名或密码错误");
  }

  // 生成 JWT token
  const token = jwt.sign(
    { userId: user.id, username: user.username, role: user.role },
    config.jwtSecret,
    { expiresIn: JWT_EXPIRES_IN },
  );

  ctx.body = {
    success: true,
    code: 0,
    message: "登录成功",
    data: {
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        avatar: user.avatar,
        phone: user.phone,
        role: user.role,
      },
    } satisfies LoginResponse,
    requestId: ctx.state.requestId,
  };
}

// ──────────────────────────────────────────────
// 注册 / 重名校验（免登录开放接口）
// ──────────────────────────────────────────────

/** GET /api/auth/check-username?username=xxx — 用户名是否可用 */
export async function checkUsername(ctx: Context) {
  const { username } = ctx.state.validated.query as { username: string };

  const exists = await prisma.user.findUnique({
    where: { username },
    select: { id: true },
  });

  ctx.body = {
    success: true,
    code: 0,
    message: exists ? "用户名已被占用" : "用户名可用",
    data: { available: !exists },
    requestId: ctx.state.requestId,
  };
}

/** POST /api/auth/register — 注册（前端先 SHA-256 再传） */
export async function register(ctx: Context) {
  const body = ctx.state.validated.body as { username: string; password: string };
  const { username, password } = body;

  // 双重保险：数据库唯一约束兜底，避免并发抢注
  const dup = await prisma.user.findUnique({
    where: { username },
    select: { id: true },
  });
  if (dup) {
    throw new BadRequestError("用户名已被占用");
  }

  const passwordHash = await bcrypt.hash(password, 10);

  // 事务：建用户 + 默认账本 + 默认分类，任一失败整体回滚
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        username,
        email: `${username}@example.com`,
        passwordHash,
        isActive: true,
      },
      select: { id: true, username: true, email: true },
    });

    const ledger = await tx.ledger.create({
      data: {
        userId: created.id,
        name: "日常账本",
        description: "默认账本 · 日常收支",
        color: "#FEDA44",
        isDefault: true,
      },
    });

    await tx.category.createMany({
      data: DEFAULT_CATEGORIES.map((item, index) => ({
        ledgerId: ledger.id,
        name: item.name,
        type: item.type as BillType,
        icon: item.icon,
        color: item.color,
        sortOrder: index,
        isSystem: true,
      })),
    });

    return created;
  });

  ctx.body = {
    success: true,
    code: 0,
    message: "注册成功",
    data: {
      id: user.id,
      username: user.username,
      email: user.email,
    },
    requestId: ctx.state.requestId,
  };
}
