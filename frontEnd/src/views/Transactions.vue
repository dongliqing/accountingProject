<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showToast, showConfirmDialog } from 'vant'
import { useLedgerStore } from '@/stores/ledger'
import { useBillStore, type BillFilter, type BillRecord } from '@/stores/bill'

const router = useRouter()
const ledgerStore = useLedgerStore()
const billStore = useBillStore()

const filters: Array<{ key: BillFilter; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'expense', label: '支出' },
  { key: 'income', label: '收入' },
]

const activeFilter = ref<BillFilter>('all')

const now = new Date()
const CURRENT_MONTH = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`

// 当前查看的月份（YYYY-MM），默认本月
const selectedMonth = ref(CURRENT_MONTH)
const showMonthPicker = ref(false)
const pickerYear = ref(now.getFullYear())

const groups = computed(() => billStore.groupedByDay(activeFilter.value, selectedMonth.value))
const summary = computed(() => billStore.summaryOfMonth(selectedMonth.value))
const isCurrentMonth = computed(() => selectedMonth.value === CURRENT_MONTH)
const monthLabel = computed(() => {
  const [y, m] = selectedMonth.value.split('-')
  return `${y}年${Number(m)}月`
})

// 年份可选范围：最早有账单的年份 ~ 今年
const minYear = computed(() => {
  const months = billStore.availableMonths
  const earliest = months.length ? Number(months[months.length - 1].slice(0, 4)) : now.getFullYear()
  return Math.min(earliest, now.getFullYear())
})

function isFutureMonth(month: number) {
  if (pickerYear.value > now.getFullYear()) return true
  return pickerYear.value === now.getFullYear() && month > now.getMonth() + 1
}

function isPickedMonth(month: number) {
  return `${pickerYear.value}-${String(month).padStart(2, '0')}` === selectedMonth.value
}

function openMonthPicker() {
  pickerYear.value = Number(selectedMonth.value.slice(0, 4))
  showMonthPicker.value = true
}

function prevYear() {
  if (pickerYear.value > minYear.value) pickerYear.value--
}

function nextYear() {
  if (pickerYear.value < now.getFullYear()) pickerYear.value++
}

function pickMonth(month: number) {
  if (isFutureMonth(month)) return
  selectedMonth.value = `${pickerYear.value}-${String(month).padStart(2, '0')}`
  showMonthPicker.value = false
}

function stepMonth(delta: number) {
  const [y, m] = selectedMonth.value.split('-').map(Number)
  const target = new Date(y, m - 1 + delta, 1)
  if (target > now) return
  selectedMonth.value = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}`
}

function fmt(value: number) {
  return value.toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function isRelativeDay(label: string) {
  return label === '今天' || label === '昨天'
}

// ── 编辑账单：复用「记一笔」弹窗，通过查询参数进入编辑模式 ──
function openEdit(id: string) {
  router.push({ path: '/add', query: { edit: id } })
}

// ── 左滑删除账单（软删除进回收站） ──
async function confirmDelete(bill: BillRecord) {
  try {
    await showConfirmDialog({
      title: '删除账单',
      message: `确认删除「${bill.title}」这笔记录吗？`,
      confirmButtonText: '删除',
      confirmButtonColor: '#ee0a24',
    })
  } catch {
    // 用户取消
    return
  }
  try {
    await billStore.removeBill(bill.id)
    showToast('已删除')
  } catch (err: any) {
    showToast(err?.message || '删除失败，请重试')
  }
}

function notReady(label: string) {
  showToast(`${label}功能开发中`)
}
</script>

<template>
  <div class="page">
    <!-- 顶栏 -->
    <div class="topbar">
      <button class="book-chip" @click="ledgerStore.openSwitcher()">
        <i class="book-dot"></i>{{ ledgerStore.activeLedgerName }}
        <svg class="ico sm" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      <div class="top-actions">
        <button class="icon-btn" aria-label="搜索" @click="notReady('搜索')">
          <svg class="ico" viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.2-3.2" />
          </svg>
        </button>
        <button class="icon-btn" aria-label="更多" @click="notReady('更多')">
          <svg class="ico" viewBox="0 0 24 24">
            <circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none" />
            <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
            <circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none" />
          </svg>
        </button>
      </div>
    </div>

    <!-- 月度汇总 -->
    <section class="summary-card">
      <div class="blob b1"></div>
      <div class="blob b2"></div>
      <div class="summary-top">
        <div class="month-control">
          <button class="month-nav" aria-label="上个月" @click="stepMonth(-1)">‹</button>
          <button class="month-pick" @click="openMonthPicker">
            {{ monthLabel }}
            <svg class="ico sm" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" /></svg>
          </button>
          <button class="month-nav" aria-label="下个月" :disabled="isCurrentMonth" @click="stepMonth(1)">›</button>
        </div>
        <span class="summary-tag">{{ isCurrentMonth ? '本月' : '历史' }}</span>
      </div>
      <div class="summary-label">{{ isCurrentMonth ? '本月支出' : '当月支出' }}</div>
      <div class="summary-amount"><small>¥</small>{{ fmt(summary.expense) }}</div>
      <div class="summary-split">
        <div><span>收入</span><b>¥{{ fmt(summary.income) }}</b></div>
        <div><span>结余</span><b>¥{{ fmt(summary.balance) }}</b></div>
        <div><span>记账</span><b>{{ summary.count }} 笔</b></div>
      </div>
    </section>

    <!-- 筛选 -->
    <div class="filter-row">
      <div class="chips">
        <button
          v-for="item in filters"
          :key="item.key"
          class="chip"
          :class="{ active: activeFilter === item.key }"
          @click="activeFilter = item.key"
        >
          {{ item.label }}
        </button>
      </div>
      <button class="filter-btn" @click="notReady('筛选')">
        <svg class="ico sm" viewBox="0 0 24 24">
          <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
          <circle cx="15" cy="7" r="2" />
          <circle cx="8" cy="17" r="2" />
        </svg>
        筛选
      </button>
    </div>

    <!-- 按日明细 -->
    <template v-if="groups.length">
      <template v-for="group in groups" :key="group.date">
        <div class="day-head">
          <span>
            {{ group.label }}
            <em v-if="isRelativeDay(group.label)">{{ group.dateLabel }}</em>
          </span>
          <span v-if="group.expense > 0" class="day-total">支出 ¥{{ fmt(group.expense) }}</span>
          <span v-else class="day-total income">收入 ¥{{ fmt(group.income) }}</span>
        </div>
        <div class="txn-list">
          <van-swipe-cell v-for="bill in group.items" :key="bill.id">
            <div class="txn" @click="openEdit(bill.id)">
              <div class="cat-ico" :style="`--tint:${bill.tint}`">{{ bill.icon }}</div>
              <div class="txn-main">
                <div class="txn-title">{{ bill.title }}</div>
                <div class="txn-sub">{{ bill.note }} · {{ bill.time }}</div>
              </div>
              <div class="txn-amt" :class="{ in: bill.type === 'income' }">
                {{ bill.type === 'income' ? '+' : '−' }}{{ fmt(bill.amount) }}
              </div>
              <svg class="ico sm chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
            </div>
            <template #right>
              <button class="txn-del" @click.stop="confirmDelete(bill)">删除</button>
            </template>
          </van-swipe-cell>
        </div>
      </template>
    </template>

    <div v-else class="empty-state">
      <div class="empty-emoji">🧾</div>
      <p>{{ monthLabel }}暂无账单</p>
      <button class="empty-btn" @click="router.push('/add')">记一笔</button>
    </div>

    <!-- 记一笔 -->
    <button class="fab" aria-label="记一笔" @click="router.push('/add')">
      <svg class="ico" style="width: 24px; height: 24px" viewBox="0 0 24 24">
        <path d="M12 5v14M5 12h14" />
      </svg>
    </button>

    <!-- 月份选择 -->
    <van-popup v-model:show="showMonthPicker" position="bottom" round>
      <div class="month-picker">
        <div class="mp-head">
          <button class="mp-nav" aria-label="上一年" :disabled="pickerYear <= minYear" @click="prevYear">‹</button>
          <span class="mp-year">{{ pickerYear }}年</span>
          <button class="mp-nav" aria-label="下一年" :disabled="pickerYear >= now.getFullYear()" @click="nextYear">›</button>
        </div>
        <div class="mp-grid">
          <button
            v-for="m in 12"
            :key="m"
            class="mp-cell"
            :class="{ active: isPickedMonth(m), disabled: isFutureMonth(m) }"
            :disabled="isFutureMonth(m)"
            @click="pickMonth(m)"
          >
            {{ m }}月
          </button>
        </div>
      </div>
    </van-popup>
  </div>
</template>
