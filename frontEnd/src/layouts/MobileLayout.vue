<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import AppTabbar from '@/components/AppTabbar.vue'
import LedgerSwitcher from '@/components/LedgerSwitcher.vue'
import { useUserStore } from '@/stores/user'
import { useLedgerStore } from '@/stores/ledger'
import { useBillStore } from '@/stores/bill'

const route = useRoute()
const userStore = useUserStore()
const ledgerStore = useLedgerStore()
const billStore = useBillStore()

const showTabbar = computed(() => route.meta.tabbar !== false)
const fullscreen = computed(() => route.meta.fullscreen === true)

// 进入受保护页面时加载账本与账单数据
onMounted(async () => {
  if (!userStore.isLoggedIn) return
  userStore.restoreFromStorage()
  try {
    await ledgerStore.fetchLedgers()
    await billStore.fetchBills()
  } catch (err) {
    console.error('[Init] 加载账本/账单失败', err)
  }
})
</script>

<template>
  <div class="app-shell">
    <div class="app-screen" :class="{ 'has-tabbar': showTabbar }">
      <div class="app-scroll" :class="{ 'is-fullscreen': fullscreen }">
        <RouterView />
      </div>
      <AppTabbar v-if="showTabbar" />
      <LedgerSwitcher />
    </div>
  </div>
</template>
