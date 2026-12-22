<script setup lang="ts">
import { RouterView, useRoute } from 'vue-router'
import { computed } from 'vue'
import MobileLayout from '@/layouts/MobileLayout.vue'

const route = useRoute()
// 登录 / 注册页不走 MobileLayout，避免底部 tabbar 露出
const barePages = ['/login', '/register']
const isBarePage = computed(() => barePages.includes(route.path))
</script>

<template>
  <RouterView v-if="isBarePage" />
  <MobileLayout v-else />
</template>
