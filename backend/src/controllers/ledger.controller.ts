import { Context } from "koa";
import prisma from "../services/prisma";
import { AuthUser } from "../middleware/auth";
import { NotFoundError, BadRequestError } from "../middleware/error.handler";
import { DEFAULT_CATEGORIES } from "../constants/defaultCategories";
import {
  CreateLedgerSchemaType,
  UpdateLedgerSchemaType,
} from "../validators";

// ──────────────────────────────────────────────
// 账本 Controller — 多账本的核心
// ──────────────────────────────────────────────

/** 单个用户最多持有的账本数量 */
const MAX_LEDGERS = 10;

/** 校验账本归属，避免越权访问他人账本 */
async function findOwnedLedger(userId: string, id: string) {
  const ledger = await prisma.ledger.findFirst({ where: { id, userId } });
  if (!ledger) {
    throw new NotFoundError("Ledger");
  }
  return ledger;
}

/** GET /api/ledgers — 当前用户的账本列表 */
export async function getLedgers(ctx: Context) {
  const { userId } = ctx.state.user as AuthUser;

  const list = await prisma.ledger.findMany({
    where: { userId },
    orderBy: [
      { isDefault: "desc" },
      { sortOrder: "asc" },
      { createdAt: "asc" },
    ],
  });

  ctx.body = {
    success: true,
    code: 0,
    message: "获取成功",
    data: { list },
    requestId: ctx.state.requestId,
  };
}

/** GET /api/ledgers/:id — 账本详情 */
export async function getLedgerById(ctx: Context) {
  const { userId } = ctx.state.user as AuthUser;
  const ledger = await findOwnedLedger(userId, ctx.params.id);

  ctx.body = {
    success: true,
    code: 0,
    message: "获取成功",
    data: ledger,
    requestId: ctx.state.requestId,
  };
}

/** POST /api/ledgers — 新建账本（自动生成一套默认分类） */
export async function createLedger(ctx: Context) {
  const { userId } = ctx.state.user as AuthUser;
  const body = ctx.state.validated.body as CreateLedgerSchemaType;

  const count = await prisma.ledger.count({ where: { userId } });
  if (count >= MAX_LEDGERS) {
    throw new BadRequestError(`账本数量已达上限（${MAX_LEDGERS} 个）`);
  }

  const ledger = await prisma.ledger.create({
    data: {
      userId,
      name: body.name,
      description: body.description ?? null,
      color: body.color ?? "#FEDA44",
      icon: body.icon ?? "📒",
      isDefault: count === 0,
      sortOrder: count,
      categories: {
        create: DEFAULT_CATEGORIES.map((item, index) => ({
          name: item.name,
          type: item.type,
          icon: item.icon,
          color: item.color,
          sortOrder: index,
          isSystem: true,
        })),
      },
    },
  });

  ctx.status = 201;
  ctx.body = {
    success: true,
    code: 0,
    message: "创建成功",
    data: ledger,
    requestId: ctx.state.requestId,
  };
}

/** PATCH /api/ledgers/:id — 更新账本 */
export async function updateLedger(ctx: Context) {
  const { userId } = ctx.state.user as AuthUser;
  const body = ctx.state.validated.body as UpdateLedgerSchemaType;
  await findOwnedLedger(userId, ctx.params.id);

  const ledger = await prisma.ledger.update({
    where: { id: ctx.params.id },
    data: {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.description !== undefined
        ? { description: body.description }
        : {}),
      ...(body.color !== undefined ? { color: body.color } : {}),
      ...(body.icon !== undefined ? { icon: body.icon } : {}),
    },
  });

  ctx.body = {
    success: true,
    code: 0,
    message: "更新成功",
    data: ledger,
    requestId: ctx.state.requestId,
  };
}

/** DELETE /api/ledgers/:id — 删除账本（级联删除其账单与分类） */
export async function deleteLedger(ctx: Context) {
  const { userId } = ctx.state.user as AuthUser;
  const ledger = await findOwnedLedger(userId, ctx.params.id);

  const total = await prisma.ledger.count({ where: { userId } });
  if (total <= 1) {
    throw new BadRequestError("至少保留一个账本");
  }

  await prisma.ledger.delete({ where: { id: ledger.id } });

  // 删除的是默认账本时，把剩下的第一个账本设为默认
  if (ledger.isDefault) {
    const next = await prisma.ledger.findFirst({
      where: { userId },
      orderBy: { createdAt: "asc" },
    });
    if (next) {
      await prisma.ledger.update({
        where: { id: next.id },
        data: { isDefault: true },
      });
    }
  }

  ctx.body = {
    success: true,
    code: 0,
    message: "删除成功",
    data: null,
    requestId: ctx.state.requestId,
  };
}
