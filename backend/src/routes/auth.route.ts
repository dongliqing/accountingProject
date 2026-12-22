import Router from "@koa/router";
import { checkUsername, login, register } from "../controllers/auth.controller";
import { validate } from "../middleware/validate";
import { checkUsernameQuerySchema, loginSchema, registerSchema } from "../validators";

const router = new Router({ prefix: "/api/auth" });

/** POST /api/auth/login — 用户登录 */
router.post("/login", validate(loginSchema), login);

/** GET /api/auth/check-username?username=xxx — 重名校验（注册前置） */
router.get("/check-username", validate(checkUsernameQuerySchema, "query"), checkUsername);

/** POST /api/auth/register — 注册（免登录） */
router.post("/register", validate(registerSchema), register);

export default router;
