<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import { useLedgerStore } from '@/stores/ledger'
import { useBillStore, type BillType } from '@/stores/bill'
import {
  getCategories,
  createCategory,
  deleteCategory,
  type CategoryType,
} from '@/api/modules/category'

interface Category {
  id: string
  name: string
  icon: string
  tint: string
  type: CategoryType
  isSystem: boolean
}

const route = useRoute()
const router = useRouter()
const ledgerStore = useLedgerStore()
const billStore = useBillStore()

// 编辑模式：通过 /add?edit=<billId> 进入，新增与编辑共用同一弹窗
const editId = computed(() => (route.query.edit as string) || '')
const isEdit = computed(() => !!editId.value)
const editingBill = computed(() =>
  editId.value ? billStore.bills.find((bill) => bill.id === editId.value) ?? null : null,
)

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'] as const

const type = ref<BillType>('expense')
const raw = ref('0')
const note = ref('')
const showCalendar = ref(false)
const selectedDate = ref(new Date())
const saving = ref(false)

// 分类管理弹层
const showCategorySheet = ref(false)
const manageType = ref<CategoryType>('EXPENSE')
const newCategoryName = ref('')
const categorySaving = ref(false)

const expenseCategories = ref<Category[]>([])
const incomeCategories = ref<Category[]>([])
const selectedCategory = ref<Category | null>(null)
/** 编辑模式下待定位的分类 id，分类加载完成后自动选中 */
const pendingCategoryId = ref<string | null>(null)

const categories = computed(() =>
  type.value === 'expense' ? expenseCategories.value : incomeCategories.value,
)

// 分类管理弹层中当前展示的分类列表
const manageList = computed(() =>
  manageType.value === 'EXPENSE' ? expenseCategories.value : incomeCategories.value,
)

// 记账账本跟随全局缓存的当前账本；编辑时以账单所属账本为准
const addLedger = computed(() => ledgerStore.addableLedger)
const targetLedgerId = computed(() => editingBill.value?.ledgerId ?? addLedger.value?.id)

const minDate = new Date(new Date().getFullYear() - 1, 0, 1)
const maxDate = new Date()

const dateChipLabel = computed(() => {
  const d = selectedDate.value
  const sameDay = d.toDateString() === new Date().toDateString()
  return sameDay ? '今天' : `${d.getMonth() + 1}月${d.getDate()}日`
})

const amountText = computed(() => formatAmount(raw.value))

// 拉取目标账本的分类，按收支类型拆分存放
async function reloadCategories() {
  const id = targetLedgerId.value
  if (!id) return
  try {
    const res = await getCategories(id)
    const list: Category[] = res.data.list.map((c) => ({
      id: c.id,
      name: c.name,
      icon: c.icon ?? '🏷️',
      tint: c.color ?? '#F4F1E8',
      type: c.type,
      isSystem: c.isSystem,
    }))
    expenseCategories.value = list.filter((c) => c.type === 'EXPENSE')
    incomeCategories.value = list.filter((c) => c.type === 'INCOME')
  } catch (err) {
    console.error('[AddBill] 分类加载失败', err)
    showToast('分类加载失败')
  }
}

// 账本就绪 / 变更时，拉取该账本的分类
watch(targetLedgerId, reloadCategories, { immediate: true })

// 编辑模式：账单数据就绪后预填表单
watch(
  editingBill,
  (bill) => {
    if (!bill) return
    type.value = bill.type
    raw.value = String(bill.amount)
    note.value = bill.note
    const [y, m, d] = bill.date.split('-').map(Number)
    selectedDate.value = new Date(y, m - 1, d)
    if (bill.categoryId) pendingCategoryId.value = bill.categoryId
  },
  { immediate: true },
)

// 打开分类管理弹层，默认定位到当前记账类型
function openCategorySheet() {
  manageType.value = type.value === 'income' ? 'INCOME' : 'EXPENSE'
  newCategoryName.value = ''
  showCategorySheet.value = true
}

// 新增分类：图标不必填，后端会补一个通用默认图标
async function addCategory() {
  const id = targetLedgerId.value
  const name = newCategoryName.value.trim()
  if (!id) return
  if (!name) {
    showToast('请输入分类名称')
    return
  }
  if (manageList.value.some((c) => c.name === name)) {
    showToast('该分类已存在')
    return
  }

  categorySaving.value = true
  try {
    await createCategory(id, { name, type: manageType.value })
    newCategoryName.value = ''
    await reloadCategories()
    showToast('已添加分类')
  } catch (err: any) {
    showToast(err?.message || '添加失败，请重试')
  } finally {
    categorySaving.value = false
  }
}

// 删除自定义分类（系统分类不可删除）
async function removeCategory(category: Category) {
  const id = targetLedgerId.value
  if (!id) return
  if (category.isSystem) {
    showToast('系统分类不可删除')
    return
  }
  try {
    await deleteCategory(id, category.id)
    await reloadCategories()
    showToast('已删除分类')
  } catch (err: any) {
    showToast(err?.message || '删除失败，请重试')
  }
}

// 分类列表或收支类型变化时，保证选中项有效
watch(
  categories,
  (list) => {
    // 编辑模式优先定位到账单原分类
    const pending = pendingCategoryId.value
    if (pending) {
      const match = list.find((c) => c.id === pending)
      if (match) {
        selectedCategory.value = match
        pendingCategoryId.value = null
        return
      }
    }
    if (!list.some((c) => c.id === selectedCategory.value?.id)) {
      selectedCategory.value = list[0] ?? null
    }
  },
  { immediate: true },
)

function formatAmount(value: string): string {
  if (!value) return '0.00'
  if (value === '.') return '0.'
  const [intPart = '0', decPart = ''] = value.split('.')
  return `${intPart || '0'}.${(decPart + '00').slice(0, 2)}`
}

function pressKey(key: string) {
  if (key === 'del') {
    raw.value = raw.value.length > 1 ? raw.value.slice(0, -1) : '0'
    return
  }
  if (key === '.') {
    if (!raw.value.includes('.')) raw.value = raw.value === '0' ? '0.' : `${raw.value}.`
    return
  }
  const parts = raw.value.split('.')
  const hasDecimal = parts.length > 1
  if (hasDecimal && parts[1].length >= 2) return
  if (!hasDecimal && parts[0].length >= 7) return
  raw.value = raw.value === '0' ? key : raw.value + key
}

function setType(next: BillType) {
  type.value = next
}

function selectCategory(category: Category) {
  selectedCategory.value = category
}

function onDateConfirm(value: Date | Date[]) {
  selectedDate.value = Array.isArray(value) ? value[0] : value
  showCalendar.value = false
}

function close() {
  if (window.history.length > 1) router.back()
  else router.replace('/')
}

async function save() {
  const value = Number(raw.value)
  if (!(value > 0)) {
    showToast('请先输入金额')
    return
  }

  const category = selectedCategory.value
  if (!category) {
    showToast('请选择分类')
    return
  }

  // 编辑模式：更新已提交的账单，账本保持不变
  if (isEdit.value) {
    const bill = editingBill.value
    if (!bill) {
      showToast('账单不存在')
      return
    }
    saving.value = true
    try {
      await billStore.updateBill(bill.id, {
        categoryId: category.id,
        type: type.value,
        amount: Math.round(value * 100) / 100,
        note: note.value,
        date: selectedDate.value,
      })
      showToast({ message: '✓ 已保存修改', position: 'top' })
      window.setTimeout(() => router.replace('/'), 700)
    } catch (err: any) {
      showToast(err?.message || '保存失败，请重试')
    } finally {
      saving.value = false
    }
    return
  }

  const ledger = addLedger.value
  if (!ledger) {
    showToast('请先创建账本')
    return
  }

  saving.value = true
  try {
    await billStore.addBill({
      ledgerId: ledger.id,
      categoryId: category.id,
      title: category.name,
      note: note.value,
      icon: category.icon,
      tint: category.tint,
      amount: Math.round(value * 100) / 100,
      type: type.value,
      date: selectedDate.value,
    })

    showToast({ message: `✓ 记账成功 · 已存入${ledger.name}`, position: 'top' })
    window.setTimeout(() => router.replace('/'), 700)
  } catch (err: any) {
    showToast(err?.message || '保存失败，请重试')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="add-page">
    <div class="add-backdrop">
      <div class="bd-card"></div>
      <div class="bd-scrim"></div>
    </div>

    <div class="sheet">
      <div class="grabber"></div>

      <div class="sheet-head">
        <button class="sheet-close" aria-label="关闭" @click="close">×</button>
      </div>

      <div class="segment">
        <button class="seg" :class="{ active: type === 'expense' }" @click="setType('expense')">支出</button>
        <button class="seg" :class="{ active: type === 'income' }" @click="setType('income')">收入</button>
      </div>

      <div class="meta-row">
        <button class="meta-chip" @click="showCalendar = true">
          📅 {{ dateChipLabel }}
          <svg class="ico sm" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" /></svg>
        </button>
      </div>

      <div class="sheet-body">
        <div class="amount-box">
          <span class="yen">¥</span>
          <span class="amount-text">{{ amountText }}</span>
          <span class="caret"></span>
        </div>

        <div class="cat-grid">
          <button
            v-for="category in categories"
            :key="category.id"
            class="cat"
            :class="{ sel: selectedCategory?.id === category.id }"
            @click="selectCategory(category)"
          >
            <span class="cat-emoji" :style="`--tint:${category.tint}`">{{ category.icon }}</span>
            {{ category.name }}
          </button>
          <button class="cat" @click="openCategorySheet">
            <span class="cat-emoji" style="--tint: #f4f1e8">＋</span>
            管理
          </button>
        </div>

        <div class="note-row">
          <span>💬</span>
          <input
            v-model="note"
            class="note-input"
            type="text"
            maxlength="30"
            placeholder="添加备注…"
          />
        </div>
      </div>

      <div class="keypad">
        <button
          v-for="key in KEYS"
          :key="key"
          class="key"
          :class="{ 'key-del': key === 'del' }"
          :aria-label="key === 'del' ? '删除' : key"
          @click="pressKey(key)"
        >
          <svg v-if="key === 'del'" class="ico" viewBox="0 0 24 24">
            <path d="M20 6H9l-5 6 5 6h11a1 1 0 001-1V7a1 1 0 00-1-1z" />
            <path d="M13.5 9.5l4 5M17.5 9.5l-4 5" />
          </svg>
          <template v-else>{{ key }}</template>
        </button>
      </div>

      <button class="save-btn" :disabled="saving" @click="save">
        {{ isEdit ? '保存修改' : '保存' }} · ¥{{ amountText }}
      </button>
    </div>

    <!-- 日期选择 -->
    <van-calendar
      v-model:show="showCalendar"
      :min-date="minDate"
      :max-date="maxDate"
      :default-date="selectedDate"
      color="#FEDA44"
      @confirm="onDateConfirm"
    />

    <!-- 分类管理 -->
    <van-popup v-model:show="showCategorySheet" position="bottom" round>
      <div class="cate-sheet">
        <div class="cs-head">
          <h3>分类管理</h3>
          <button class="sheet-close" aria-label="关闭" @click="showCategorySheet = false">×</button>
        </div>

        <div class="segment">
          <button
            class="seg"
            :class="{ active: manageType === 'EXPENSE' }"
            @click="manageType = 'EXPENSE'"
          >
            支出
          </button>
          <button
            class="seg"
            :class="{ active: manageType === 'INCOME' }"
            @click="manageType = 'INCOME'"
          >
            收入
          </button>
        </div>

        <div class="cs-list">
          <div v-for="cat in manageList" :key="cat.id" class="cs-item">
            <span class="cat-emoji" :style="`--tint:${cat.tint}`">{{ cat.icon }}</span>
            <span class="cs-name">{{ cat.name }}</span>
            <button
              v-if="!cat.isSystem"
              class="cs-del"
              aria-label="删除"
              @click="removeCategory(cat)"
            >
              ×
            </button>
          </div>
        </div>

        <div class="cs-add">
          <input
            v-model="newCategoryName"
            class="cs-input"
            type="text"
            maxlength="20"
            placeholder="新分类名称（图标自动生成）"
            @keyup.enter="addCategory"
          />
          <button class="cs-add-btn" :disabled="categorySaving" @click="addCategory">添加</button>
        </div>
      </div>
    </van-popup>
  </div>
</template>
