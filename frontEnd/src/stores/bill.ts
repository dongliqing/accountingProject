import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { useLedgerStore } from './ledger'
import {
  getBills as getBillsApi,
  createBill as createBillApi,
  updateBill as updateBillApi,
  deleteBill as deleteBillApi,
  type BillDTO,
} from '@/api/modules/bill'

export type BillType = 'expense' | 'income'
export type BillFilter = 'all' | BillType

export interface BillRecord {
  id: string
  ledgerId: string
  categoryId: string | null
  title: string
  note: string
  icon: string
  tint: string
  time: string
  /** YYYY-MM-DD */
  date: string
  amount: number
  type: BillType
}

export interface MonthStat {
  label: string
  income: number
  expense: number
}

export interface DayGroup {
  date: string
  label: string
  dateLabel: string
  income: number
  expense: number
  items: BillRecord[]
}

export interface NewBillInput {
  ledgerId: string
  categoryId?: string
  title: string
  note: string
  icon: string
  tint: string
  amount: number
  type: BillType
  date: Date
}

/** 编辑账单可修改的字段 */
export interface EditBillInput {
  categoryId: string | null
  type: BillType
  amount: number
  note: string
  date: Date
}

const pad = (n: number) => String(n).padStart(2, '0')

function dateOffset(offset: number): string {
  const d = new Date()
  d.setDate(d.getDate() - offset)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const sumBy = (list: BillRecord[], type: BillType) =>
  list.filter((item) => item.type === type).reduce((total, item) => total + item.amount, 0)

/** 后端账单 → 前端展示结构 */
function mapBill(dto: BillDTO): BillRecord {
  const d = new Date(dto.occurredAt)
  return {
    id: dto.id,
    ledgerId: dto.ledgerId,
    categoryId: dto.categoryId,
    title: dto.category?.name ?? (dto.type === 'INCOME' ? '收入' : '支出'),
    note: dto.note ?? '',
    icon: dto.category?.icon ?? '💸',
    tint: dto.category?.color ?? '#F4F1E8',
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    amount: Number(dto.amount),
    type: dto.type === 'INCOME' ? 'income' : 'expense',
  }
}

/**
 * 账单数据 — 对应设计稿「01 明细」「02 账单」
 * 数据来自 /api/bills，新增账单会写入数据库
 */
export const useBillStore = defineStore('bill', () => {
  const ledgerStore = useLedgerStore()
  const bills = ref<BillRecord[]>([])
  const loading = ref(false)
  const loaded = ref(false)

  /** 当前账本（含「全部账本」）下的账单 */
  const scopedBills = computed(() => {
    const ledgerId = ledgerStore.activeLedgerId
    return bills.value.filter((bill) => ledgerId === 'all' || bill.ledgerId === ledgerId)
  })

  function dayLabel(date: string): string {
    if (date === dateOffset(0)) return '今天'
    if (date === dateOffset(1)) return '昨天'
    return dayDateLabel(date)
  }

  function dayDateLabel(date: string): string {
    const [, month, day] = date.split('-')
    return `${Number(month)}月${Number(day)}日`
  }

  /** 指定月份（YYYY-MM）在当前账本范围内的账单 */
  function billsInMonth(month: string): BillRecord[] {
    return scopedBills.value.filter((bill) => bill.date.slice(0, 7) === month)
  }

  /** 指定月份的汇总统计 */
  function summaryOfMonth(month: string) {
    const list = billsInMonth(month)
    const income = sumBy(list, 'income')
    const expense = sumBy(list, 'expense')
    return { income, expense, balance: income - expense, count: list.length }
  }

  /** 当前账本范围内存在账单的月份（YYYY-MM，倒序） */
  const availableMonths = computed<string[]>(() => {
    const set = new Set(scopedBills.value.map((bill) => bill.date.slice(0, 7)))
    return [...set].sort().reverse()
  })

  /** 按日倒序分组，支持全部 / 支出 / 收入筛选，并可按月份限定 */
  function groupedByDay(filter: BillFilter, month?: string): DayGroup[] {
    const list = scopedBills.value
      .filter((bill) => filter === 'all' || bill.type === filter)
      .filter((bill) => !month || bill.date.slice(0, 7) === month)
      .slice()
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))

    const groups = new Map<string, DayGroup>()
    for (const bill of list) {
      let group = groups.get(bill.date)
      if (!group) {
        group = {
          date: bill.date,
          label: dayLabel(bill.date),
          dateLabel: dayDateLabel(bill.date),
          income: 0,
          expense: 0,
          items: [],
        }
        groups.set(bill.date, group)
      }
      group.items.push(bill)
      if (bill.type === 'income') group.income += bill.amount
      else group.expense += bill.amount
    }
    return [...groups.values()]
  }

  /** 从全部账单汇总月度数据（当前账本或全部账本） */
  const billsMonths = computed<MonthStat[]>(() => {
    const ledgerId = ledgerStore.activeLedgerId
    const list = ledgerId === 'all'
      ? bills.value
      : bills.value.filter((bill) => bill.ledgerId === ledgerId)

    const merged = new Map<string, MonthStat & { key: number }>()
    for (const bill of list) {
      const [year, month] = bill.date.split('-').map(Number)
      const key = year * 100 + month
      let acc = merged.get(String(key))
      if (!acc) {
        acc = { label: `${month}月`, income: 0, expense: 0, key }
        merged.set(String(key), acc)
      }
      if (bill.type === 'income') acc.income += bill.amount
      else acc.expense += bill.amount
    }

    return [...merged.values()]
      .sort((a, b) => b.key - a.key)
      .map(({ label, income, expense }) => ({ label, income, expense }))
  })

  /** 年度收入 / 支出 / 结余 */
  const billsTotals = computed(() => {
    const income = billsMonths.value.reduce((total, item) => total + item.income, 0)
    const expense = billsMonths.value.reduce((total, item) => total + item.expense, 0)
    return { income, expense, balance: income - expense }
  })

  /** 明细页顶部汇总卡（当月） */
  const monthSummary = computed(() => {
    const now = new Date()
    return summaryOfMonth(`${now.getFullYear()}-${pad(now.getMonth() + 1)}`)
  })

  /** 我的页统计 */
  const totalStats = computed(() => ({
    count: bills.value.length,
    expense: sumBy(bills.value, 'expense'),
  }))

  /** 从后端加载全部账单（用于本地分组与统计） */
  async function fetchBills() {
    loading.value = true
    try {
      const res = await getBillsApi({ pageSize: 500 })
      bills.value = res.data.list.map(mapBill)
      loaded.value = true
    } finally {
      loading.value = false
    }
  }

  /** 新增账单并写入数据库 */
  async function addBill(input: NewBillInput) {
    const res = await createBillApi({
      ledgerId: input.ledgerId,
      categoryId: input.categoryId,
      type: input.type === 'income' ? 'INCOME' : 'EXPENSE',
      amount: input.amount,
      note: input.note || undefined,
      occurredAt: input.date.toISOString(),
    })
    const record = mapBill(res.data)
    bills.value.unshift(record)
    return record
  }

  /** 编辑账单并同步更新本地列表 */
  async function updateBill(id: string, input: EditBillInput) {
    const res = await updateBillApi(id, {
      categoryId: input.categoryId,
      type: input.type === 'income' ? 'INCOME' : 'EXPENSE',
      amount: input.amount,
      note: input.note,
      occurredAt: input.date.toISOString(),
    })
    const record = mapBill(res.data)
    const index = bills.value.findIndex((bill) => bill.id === id)
    if (index !== -1) bills.value[index] = record
    return record
  }

  /** 删除账单（软删除进回收站），并同步移除本地列表 */
  async function removeBill(id: string) {
    await deleteBillApi(id)
    const index = bills.value.findIndex((bill) => bill.id === id)
    if (index !== -1) bills.value.splice(index, 1)
  }

  return {
    bills,
    loading,
    loaded,
    scopedBills,
    groupedByDay,
    summaryOfMonth,
    availableMonths,
    billsMonths,
    billsTotals,
    monthSummary,
    totalStats,
    fetchBills,
    addBill,
    updateBill,
    removeBill,
  }
})
