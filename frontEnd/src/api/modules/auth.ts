import CryptoJS from 'crypto-js';
import instance from '@/api/index';
import type { ApiResponse } from '@/api/index';

// ──────────────────────────────────────────────
// 认证 API 模块
// ──────────────────────────────────────────────

/** 登录响应数据 */
export interface LoginResult {
  token: string;
  user: {
    id: string;
    username: string;
    email: string;
    avatar?: string | null;
    phone?: string | null;
  };
}

/** 登录请求参数 */
export interface LoginParams {
  username: string;
  password: string;
}

/**
 * 用户登录
 * 前端对密码做 SHA-256 哈希后传输，后端比对 bcrypt
 */
export async function login(username: string, password: string) {
  // 前端先对密码做一次 SHA-256 哈希，避免明文传输
  const hashedPassword = CryptoJS.SHA256(password).toString();

  const params: LoginParams = { username, password: hashedPassword };

  const res = await instance.post<ApiResponse<LoginResult>>(
    '/auth/login',
    params,
  );

  return res.data;
}

/** 注册响应数据 */
export interface RegisterResult {
  id: string
  username: string
  email: string
}

/**
 * 注册
 * 与登录同口径：前端先 SHA-256，后端 bcrypt 入库
 */
export async function register(username: string, password: string) {
  const hashedPassword = CryptoJS.SHA256(password).toString()

  const res = await instance.post<ApiResponse<RegisterResult>>(
    '/auth/register',
    { username, password: hashedPassword },
  )

  return res.data
}

/**
 * 重名校验：返回 true 表示用户名可用
 */
export async function checkUsernameAvailable(username: string) {
  const res = await instance.get<ApiResponse<{ available: boolean }>>(
    '/auth/check-username',
    { params: { username } },
  )

  return res.data.data.available
}
