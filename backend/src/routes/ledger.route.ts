import Router from "@koa/router";
import {
  getLedgers,
  getLedgerById,
  createLedger,
  updateLedger,
  deleteLedger,
} from "../controllers/ledger.controller";
import {
  getCategories,
  createCategory,
  deleteCategory,
} from "../controllers/category.controller";
import { validate } from "../middleware/validate";
import { authMiddleware } from "../middleware/auth";
import {
  createLedgerSchema,
  updateLedgerSchema,
  createCategorySchema,
} from "../validators";

const router = new Router({ prefix: "/api/ledgers" });

/** GET /api/ledgers — 账本列表 */
router.get("/", authMiddleware, getLedgers);

/** POST /api/ledgers — 新建账本 */
router.post("/", authMiddleware, validate(createLedgerSchema), createLedger);

/** GET /api/ledgers/:id — 账本详情 */
router.get("/:id", authMiddleware, getLedgerById);

/** PATCH /api/ledgers/:id — 更新账本 */
router.patch(
  "/:id",
  authMiddleware,
  validate(updateLedgerSchema),
  updateLedger,
);

/** DELETE /api/ledgers/:id — 删除账本 */
router.delete("/:id", authMiddleware, deleteLedger);

/** GET /api/ledgers/:id/categories — 账本下的分类 */
router.get("/:id/categories", authMiddleware, getCategories);

/** POST /api/ledgers/:id/categories — 新增分类 */
router.post(
  "/:id/categories",
  authMiddleware,
  validate(createCategorySchema),
  createCategory,
);

/** DELETE /api/ledgers/:id/categories/:categoryId — 删除自定义分类 */
router.delete(
  "/:id/categories/:categoryId",
  authMiddleware,
  deleteCategory,
);

export default router;
