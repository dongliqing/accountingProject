import { Context } from "koa";
import { Prisma } from "@prisma/client";
import prisma from "../services/prisma";
import { AuthUser } from "../middleware/auth";
import { NotFoundError, BadRequestError } from "../middleware/error.handler";
import {
  CreateBillSchemaType,
  ListBillQuerySchemaType,
  UpdateBillSchemaType,
} from "../validators";

// ──────────────────────────────────────────────
// 账单 Controller
// ──────────────────────────────────────────────

/** 账单列表统一返回分类信息，前端据此渲染图标与底色 */
const CATEGORY_SELECT = {
  select: { id: true, name: true, icon: true, color: true },
} as const;

/** GET /api/bills — 账单列表（支持账本 / 类型 / 月份筛选 + 分页） */
export async function getBills(ctx: Context) {
  const { userId } = ctx.state.user as AuthUser;
  const { ledgerId, type, month, page, pageSize } =
    ctx.state.validated.query as ListBillQuerySchemaType;

  const where: Prisma.BillWhereInput = { userId, deletedAt: null };
  if (ledgerId) where.ledgerId = ledgerId;
  if (type) where.type = type;
  if (month) {
    const [year, mon] = month.split("-").map(Number);
    where.occurredAt = {
      gte: new Date(year, mon - 1, 1),
      lt: new Date(year, mon, 1),
    };
  }

  const [list, total] = await Promise.all([
    prisma.bill.findMany({
      where,
      orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { category: CATEGORY_SELECT },
    }),
    prisma.bill.count({ where }),
  ]);

  ctx.body = {
    success: true,
    code: 0,
    message: "获取成功",
    data: { list, pagination: { page, pageSize, total } },
    requestId: ctx.state.requestId,
  };
}

/** POST /api/bills — 新增账单 */
export async function createBill(ctx: Context) {
  const { userId } = ctx.state.user as AuthUser;
  const body = ctx.state.validated.body as CreateBillSchemaType;

  // 账本必须属于当前用户
  const ledger = await prisma.ledger.findFirst({
    where: { id: body.ledgerId, userId },
  });
  if (!ledger) {
    throw new BadRequestError("账本不存在");
  }

  // 分类必须属于该账本（多账本隔离）
  if (body.categoryId) {
    const category = await prisma.category.findFirst({
      where: { id: body.categoryId, ledgerId: ledger.id },
    });
    if (!category) {
      throw new BadRequestError("分类不属于该账本");
    }
  }

  const bill = await prisma.bill.create({
    data: {
      userId,
      ledgerId: ledger.id,
      categoryId: body.categoryId ?? null,
      type: body.type,
      amount: body.amount,
      note: body.note ?? null,
      occurredAt: body.occurredAt ? new Date(body.occurredAt) : new Date(),
    },
    include: { category: CATEGORY_SELECT },
  });

  ctx.status = 201;
  ctx.body = {
    success: true,
    code: 0,
    message: "记账成功",
    data: bill,
    requestId: ctx.state.requestId,
  };
}

/** PATCH /api/bills/:id — 编辑账单（分类 / 金额 / 备注） */
export async function updateBill(ctx: Context) {
  const { userId } = ctx.state.user as AuthUser;
  const { id } = ctx.params;
  const body = ctx.state.validated.body as UpdateBillSchemaType;

  // 账单必须属于当前用户且未删除
  const bill = await prisma.bill.findFirst({
    where: { id, userId, deletedAt: null },
  });
  if (!bill) {
    throw new NotFoundError("Bill");
  }

  // 修改分类时，分类必须属于该账单所在账本（多账本隔离）
  if (body.categoryId) {
    const category = await prisma.category.findFirst({
      where: { id: body.categoryId, ledgerId: bill.ledgerId },
    });
    if (!category) {
      throw new BadRequestError("分类不属于该账本");
    }
  }

  const data: Prisma.BillUncheckedUpdateInput = {};
  if (body.categoryId !== undefined) data.categoryId = body.categoryId;
  if (body.type !== undefined) data.type = body.type;
  if (body.amount !== undefined) data.amount = body.amount;
  if (body.note !== undefined) data.note = body.note;
  if (body.occurredAt !== undefined) data.occurredAt = new Date(body.occurredAt);

  const updated = await prisma.bill.update({
    where: { id: bill.id },
    data,
    include: { category: CATEGORY_SELECT },
  });

  ctx.body = {
    success: true,
    code: 0,
    message: "更新成功",
    data: updated,
    requestId: ctx.state.requestId,
  };
}

/** DELETE /api/bills/:id — 软删除账单（进回收站） */
export async function deleteBill(ctx: Context) {
  const { userId } = ctx.state.user as AuthUser;

  const bill = await prisma.bill.findFirst({
    where: { id: ctx.params.id, userId, deletedAt: null },
  });
  if (!bill) {
    throw new NotFoundError("Bill");
  }

  await prisma.bill.update({
    where: { id: bill.id },
    data: { deletedAt: new Date() },
  });

  ctx.body = {
    success: true,
    code: 0,
    message: "删除成功",
    data: null,
    requestId: ctx.state.requestId,
  };
}
