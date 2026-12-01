import { Context } from "koa";
import prisma from "../services/prisma";
import { AuthUser } from "../middleware/auth";
import { NotFoundError, BadRequestError } from "../middleware/error.handler";
import { CreateCategorySchemaType } from "../validators";
import {
  DEFAULT_CATEGORY_ICON,
  DEFAULT_CATEGORY_COLOR,
} from "../constants/defaultCategories";

// ──────────────────────────────────────────────
// 分类 Controller — 分类归属账本，账本之间互不污染
// ──────────────────────────────────────────────

async function findOwnedLedger(userId: string, ledgerId: string) {
  const ledger = await prisma.ledger.findFirst({
    where: { id: ledgerId, userId },
  });
  if (!ledger) {
    throw new NotFoundError("Ledger");
  }
  return ledger;
}

/** GET /api/ledgers/:id/categories — 某账本下的分类列表 */
export async function getCategories(ctx: Context) {
  const { userId } = ctx.state.user as AuthUser;
  const ledgerId = ctx.params.id;
  await findOwnedLedger(userId, ledgerId);

  const list = await prisma.category.findMany({
    where: { ledgerId },
    orderBy: [{ type: "asc" }, { sortOrder: "asc" }],
  });

  ctx.body = {
    success: true,
    code: 0,
    message: "获取成功",
    data: { list },
    requestId: ctx.state.requestId,
  };
}

/** POST /api/ledgers/:id/categories — 新增自定义分类 */
export async function createCategory(ctx: Context) {
  const { userId } = ctx.state.user as AuthUser;
  const ledgerId = ctx.params.id;
  await findOwnedLedger(userId, ledgerId);

  const body = ctx.state.validated.body as CreateCategorySchemaType;
  const name = body.name.trim();

  // 同一账本、同一类型下不允许重名
  const exist = await prisma.category.findFirst({
    where: { ledgerId, type: body.type, name },
  });
  if (exist) {
    throw new BadRequestError("该分类已存在");
  }

  const maxSort = await prisma.category.aggregate({
    where: { ledgerId },
    _max: { sortOrder: true },
  });

  const category = await prisma.category.create({
    data: {
      ledgerId,
      name,
      type: body.type,
      // 图标可选，缺省使用通用默认图标
      icon: body.icon?.trim() || DEFAULT_CATEGORY_ICON,
      color: body.color?.trim() || DEFAULT_CATEGORY_COLOR,
      sortOrder: (maxSort._max.sortOrder ?? -1) + 1,
    },
  });

  ctx.status = 201;
  ctx.body = {
    success: true,
    code: 0,
    message: "创建成功",
    data: category,
    requestId: ctx.state.requestId,
  };
}

/** DELETE /api/ledgers/:id/categories/:categoryId — 删除自定义分类 */
export async function deleteCategory(ctx: Context) {
  const { userId } = ctx.state.user as AuthUser;
  const ledgerId = ctx.params.id;
  const categoryId = ctx.params.categoryId;
  await findOwnedLedger(userId, ledgerId);

  const category = await prisma.category.findFirst({
    where: { id: categoryId, ledgerId },
  });
  if (!category) {
    throw new NotFoundError("Category");
  }
  if (category.isSystem) {
    throw new BadRequestError("系统分类不可删除");
  }

  await prisma.category.delete({ where: { id: category.id } });

  ctx.body = {
    success: true,
    code: 0,
    message: "删除成功",
    data: null,
    requestId: ctx.state.requestId,
  };
}
