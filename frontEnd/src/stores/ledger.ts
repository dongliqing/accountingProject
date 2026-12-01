import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import {
  getLedgers as getLedgersApi,
  createLedger as createLedgerApi,
  type LedgerDTO,
  type CreateLedgerParams,
} from '@/api/modules/ledger'

/** 当前账本在 localStorage 中的缓存键 */
const ACTIVE_LEDGER_KEY = 'activeLedgerId'

export interface Ledger {
  id: string
  name: string
  desc: string
  icon: string
  color: string
  isDefault?: boolean
}

/** 后端账本 → 前端展示结构 */
function mapLedger(dto: LedgerDTO): Ledger {
  return {
    id: dto.id,
    name: dto.name,
    desc: dto.description ?? '',
    icon: dto.icon ?? '📒',
    color: dto.color,
    isDefault: dto.isDefault,
  }
}

/**
 * 账本状态 — 对应设计稿「04 账本切换」
 * 数据来自 /api/ledgers，真实落库
 */
export const useLedgerStore = defineStore('ledger', () => {
  const ledgers = ref<Ledger[]>([])
  const loading = ref(false)
  /** 是否已从后端加载过（避免重复请求） */
  const loaded = ref(false)

  /** 'all' 表示全部账本（仅查看汇总）；初始值从本地缓存恢复 */
  const activeLedgerId = ref(localStorage.getItem(ACTIVE_LEDGER_KEY) ?? '')
  const switcherOpen = ref(false)

  // 当前账本全局缓存，刷新后仍然保留
  watch(activeLedgerId, (id) => {
    if (id) localStorage.setItem(ACTIVE_LEDGER_KEY, id)
    else localStorage.removeItem(ACTIVE_LEDGER_KEY)
  })

  const activeLedger = computed<Ledger | undefined>(() =>
    ledgers.value.find((item) => item.id === activeLedgerId.value),
  )

  const isAll = computed(() => activeLedgerId.value === 'all')

  const activeLedgerName = computed(() =>
    isAll.value ? '全部账本' : activeLedger.value?.name ?? '全部账本',
  )

  const defaultLedger = computed<Ledger | undefined>(
    () => ledgers.value.find((item) => item.isDefault) ?? ledgers.value[0],
  )

  /** 记账时使用的账本：查看「全部账本」时落默认账本 */
  const addableLedger = computed<Ledger | undefined>(
    () => activeLedger.value ?? defaultLedger.value,
  )

  /** 从后端加载账本列表 */
  async function fetchLedgers() {
    loading.value = true
    try {
      const res = await getLedgersApi()
      ledgers.value = res.data.list.map(mapLedger)

      // 当前选中账本失效时，回退到默认账本
      const exists = ledgers.value.some((item) => item.id === activeLedgerId.value)
      if (!exists && !isAll.value) {
        activeLedgerId.value = defaultLedger.value?.id ?? ''
      }
      loaded.value = true
    } finally {
      loading.value = false
    }
  }

  /** 新建账本并写入后端 */
  async function createLedger(params: CreateLedgerParams): Promise<Ledger> {
    const res = await createLedgerApi(params)
    const ledger = mapLedger(res.data)
    ledgers.value.push(ledger)
    return ledger
  }

  function selectLedger(id: string) {
    activeLedgerId.value = id
    switcherOpen.value = false
  }

  function openSwitcher() {
    switcherOpen.value = true
  }

  function closeSwitcher() {
    switcherOpen.value = false
  }

  return {
    ledgers,
    loading,
    loaded,
    activeLedgerId,
    activeLedger,
    activeLedgerName,
    isAll,
    defaultLedger,
    addableLedger,
    switcherOpen,
    fetchLedgers,
    createLedger,
    selectLedger,
    openSwitcher,
    closeSwitcher,
  }
})
