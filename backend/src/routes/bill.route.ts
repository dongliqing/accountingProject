import Router from "@koa/router";
import {
  getBills,
  createBill,
  updateBill,
  deleteBill,
} from "../controllers/bill.controller";
import { validate } from "../middleware/validate";
import { authMiddleware } from "../middleware/auth";
import {
  createBillSchema,
  updateBillSchema,
  listBillQuerySchema,
} from "../validators";

const router = new Router({ prefix: "/api/bills" });

/** GET /api/bills — 账单列表 */
router.get(
  "/",
  authMiddleware,
  validate(listBillQuerySchema, "query"),
  getBills,
);

/** POST /api/bills — 新增账单 */
router.post("/", authMiddleware, validate(createBillSchema), createBill);

/** PATCH /api/bills/:id — 编辑账单 */
router.patch("/:id", authMiddleware, validate(updateBillSchema), updateBill);

/** DELETE /api/bills/:id — 删除账单 */
router.delete("/:id", authMiddleware, deleteBill);

export default router;
