import instance from '@/api/index';
import type { ApiResponse } from '@/api/index';
import type { CategoryType } from './category';

// ──────────────────────────────────────────────
// 账单 API 模块
// ──────────────────────────────────────────────

/** 账单里内联的分类信息 */
export interface BillCategory {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
}

/** 后端账单结构（amount 为 Decimal，序列化为字符串） */
export interface BillDTO {
  id: string;
  userId: string;
  ledgerId: string;
  categoryId: string | null;
  type: CategoryType;
  amount: string;
  note: string | null;
  occurredAt: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  category: BillCategory | null;
}

export interface BillListParams {
  ledgerId?: string;
  type?: CategoryType;
  /** YYYY-MM */
  month?: string;
  page?: number;
  pageSize?: number;
}

export interface CreateBillParams {
  ledgerId: string;
  categoryId?: string;
  type: CategoryType;
  amount: number;
  note?: string;
  occurredAt?: string;
}

/** 编辑账单可修改的字段 */
export interface UpdateBillParams {
  categoryId?: string | null;
  type?: CategoryType;
  amount?: number;
  note?: string;
  occurredAt?: string;
}

/** 获取账单列表 */
export async function getBills(params: BillListParams = {}) {
  const res = await instance.get<
    ApiResponse<{ list: BillDTO[]; pagination: { page: number; pageSize: number; total: number } }>
  >('/bills', { params });
  return res.data;
}

/** 新增账单 */
export async function createBill(params: CreateBillParams) {
  const res = await instance.post<ApiResponse<BillDTO>>('/bills', params);
  return res.data;
}

/** 编辑账单（分类 / 金额 / 备注） */
export async function updateBill(id: string, params: UpdateBillParams) {
  const res = await instance.patch<ApiResponse<BillDTO>>(`/bills/${id}`, params);
  return res.data;
}

/** 删除账单（软删除进回收站） */
export async function deleteBill(id: string) {
  const res = await instance.delete<ApiResponse<null>>(`/bills/${id}`);
  return res.data;
}
