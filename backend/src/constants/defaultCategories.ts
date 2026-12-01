import { BillType } from "@prisma/client";

// ──────────────────────────────────────────────
// 默认分类模板 — 新建账本 / 种子数据共用
// 同一个账本内的分类互相隔离，因此每个账本都有一份完整模板
// ──────────────────────────────────────────────

export interface DefaultCategory {
  name: string;
  type: BillType;
  icon: string;
  color: string;
}

/** 自定义分类未填图标 / 颜色时的通用默认值 */
export const DEFAULT_CATEGORY_ICON = "🏷️";
export const DEFAULT_CATEGORY_COLOR = "#F4F1E8";

export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  { name: "餐饮", type: BillType.EXPENSE, icon: "🍚", color: "#FFF1D6" },
  { name: "交通", type: BillType.EXPENSE, icon: "🚌", color: "#E8F4FF" },
  { name: "购物", type: BillType.EXPENSE, icon: "🛍️", color: "#FFE9EF" },
  { name: "娱乐", type: BillType.EXPENSE, icon: "🎮", color: "#F2ECFF" },
  { name: "居住", type: BillType.EXPENSE, icon: "🏠", color: "#E9F7EF" },
  { name: "医疗", type: BillType.EXPENSE, icon: "💊", color: "#FFECEB" },
  { name: "学习", type: BillType.EXPENSE, icon: "📚", color: "#E9F1FF" },
  { name: "其他支出", type: BillType.EXPENSE, icon: "💸", color: "#F4F1E8" },
  { name: "工资", type: BillType.INCOME, icon: "💼", color: "#E9F7EF" },
  { name: "红包", type: BillType.INCOME, icon: "🧧", color: "#FFECEB" },
  { name: "理财", type: BillType.INCOME, icon: "📈", color: "#E8F4FF" },
  { name: "其他收入", type: BillType.INCOME, icon: "💰", color: "#FFF6D6" },
];
