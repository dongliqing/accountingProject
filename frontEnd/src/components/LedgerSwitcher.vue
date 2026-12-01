<script setup lang="ts">
import { ref } from 'vue'
import { showToast } from 'vant'
import { useLedgerStore } from '@/stores/ledger'

const ledgerStore = useLedgerStore()

const showCreate = ref(false)
const newName = ref('')
const creating = ref(false)

function notReady(label: string) {
  showToast(`${label}功能开发中`)
}

function openCreate() {
  newName.value = ''
  ledgerStore.closeSwitcher()
  showCreate.value = true
}

async function confirmCreate() {
  const name = newName.value.trim()
  if (!name) {
    showToast('请输入账本名称')
    return
  }

  creating.value = true
  try {
    const ledger = await ledgerStore.createLedger({ name })
    showCreate.value = false
    showToast({ message: `✓ 已创建「${ledger.name}」`, position: 'top' })
    ledgerStore.selectLedger(ledger.id)
  } catch (err: any) {
    showToast(err?.message || '创建账本失败')
  } finally {
    creating.value = false
  }
}
</script>

<template>
  <template v-if="ledgerStore.switcherOpen">
    <div class="switcher-scrim" @click="ledgerStore.closeSwitcher()"></div>

    <div class="book-menu">
      <div class="bm-head">
        <b>切换账本</b>
        <span>记账只存入当前默认账本</span>
      </div>

      <button
        class="book-opt all"
        :class="{ active: ledgerStore.isAll }"
        @click="ledgerStore.selectLedger('all')"
      >
        <span class="opt-tile">Σ</span>
        <span class="opt-main">
          <b>全部账本</b>
          <small>仅查看跨账本汇总，不用于记账</small>
        </span>
        <span v-if="ledgerStore.isAll" class="opt-check">✓</span>
        <svg v-else class="ico sm chev" viewBox="0 0 24 24">
          <path d="M9 6l6 6-6 6" />
        </svg>
      </button>

      <button
        v-for="ledger in ledgerStore.ledgers"
        :key="ledger.id"
        class="book-opt"
        :class="{ active: ledgerStore.activeLedgerId === ledger.id }"
        @click="ledgerStore.selectLedger(ledger.id)"
      >
        <span class="opt-tile" :style="`background:${ledger.color}`">{{ ledger.icon }}</span>
        <span class="opt-main">
          <b>{{ ledger.name }}</b>
          <small>{{ ledger.desc }}</small>
        </span>
        <span
          v-if="ledgerStore.activeLedgerId === ledger.id"
          class="opt-check"
        >✓</span>
        <svg v-else class="ico sm chev" viewBox="0 0 24 24">
          <path d="M9 6l6 6-6 6" />
        </svg>
      </button>

      <div class="bm-foot">
        <button @click="openCreate">＋ 新建账本</button>
        <button @click="notReady('管理账本')">管理账本</button>
      </div>
    </div>
  </template>

  <!-- 新建账本 -->
  <van-popup v-model:show="showCreate" position="bottom" round>
    <div class="note-popup">
      <van-field
        v-model="newName"
        label="账本名称"
        placeholder="如：旅行账本"
        maxlength="20"
        show-word-limit
      />
      <van-button
        block
        round
        color="#FEDA44"
        class="note-confirm"
        :loading="creating"
        loading-text="创建中..."
        @click="confirmCreate"
      >
        创建
      </van-button>
    </div>
  </van-popup>
</template>
