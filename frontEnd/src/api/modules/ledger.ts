import instance from '@/api/index';
import type { ApiResponse } from '@/api/index';

// ──────────────────────────────────────────────
// 账本 API 模块
// ──────────────────────────────────────────────

/** 后端账本结构 */
export interface LedgerDTO {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  color: string;
  icon: string | null;
  isDefault: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLedgerParams {
  name: string;
  description?: string;
  color?: string;
  icon?: string;
}

/** 获取当前用户的账本列表 */
export async function getLedgers() {
  const res = await instance.get<ApiResponse<{ list: LedgerDTO[] }>>('/ledgers');
  return res.data;
}

/** 新建账本（后端会自动生成一套默认分类） */
export async function createLedger(params: CreateLedgerParams) {
  const res = await instance.post<ApiResponse<LedgerDTO>>('/ledgers', params);
  return res.data;
}

/** 删除账本 */
export async function deleteLedger(id: string) {
  const res = await instance.delete<ApiResponse<null>>(`/ledgers/${id}`);
  return res.data;
}
