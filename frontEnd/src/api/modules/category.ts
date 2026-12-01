import instance from '@/api/index';
import type { ApiResponse } from '@/api/index';

// ──────────────────────────────────────────────
// 分类 API 模块（分类挂在账本下，账本之间互相隔离）
// ──────────────────────────────────────────────

export type CategoryType = 'EXPENSE' | 'INCOME';

export interface CategoryDTO {
  id: string;
  ledgerId: string;
  name: string;
  type: CategoryType;
  icon: string | null;
  color: string | null;
  sortOrder: number;
  isSystem: boolean;
}

export interface CreateCategoryParams {
  name: string;
  type: CategoryType;
  icon?: string;
  color?: string;
}

/** 获取某账本下的分类列表 */
export async function getCategories(ledgerId: string) {
  const res = await instance.get<ApiResponse<{ list: CategoryDTO[] }>>(
    `/ledgers/${ledgerId}/categories`,
  );
  return res.data;
}

/** 新增分类 */
export async function createCategory(
  ledgerId: string,
  params: CreateCategoryParams,
) {
  const res = await instance.post<ApiResponse<CategoryDTO>>(
    `/ledgers/${ledgerId}/categories`,
    params,
  );
  return res.data;
}

/** 删除自定义分类 */
export async function deleteCategory(ledgerId: string, categoryId: string) {
  const res = await instance.delete<ApiResponse<null>>(
    `/ledgers/${ledgerId}/categories/${categoryId}`,
  );
  return res.data;
}
