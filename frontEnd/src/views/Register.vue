<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { register, checkUsernameAvailable } from '@/api/modules/auth'

const router = useRouter()

const form = reactive({
  username: '',
  password: '',
  confirmPassword: '',
})

const loading = ref(false)
const checking = ref(false)
/** 后端重名校验结果：null=未校验 / true=可用 / false=已占用 */
const usernameAvailable = ref<null | boolean>(null)

/** 用户名本地规则：3~20 位，字母开头，字母/数字/下划线 */
const USERNAME_RE = /^[a-zA-Z][a-zA-Z0-9_]{2,19}$/

/** 防抖句柄 */
let debounceTimer: ReturnType<typeof setTimeout> | null = null

/** 失焦时触发重名校验（本地规则先过） */
function onUsernameBlur() {
  const name = form.username.trim()
  if (!name) {
    usernameAvailable.value = null
    return
  }
  if (!USERNAME_RE.test(name)) {
    usernameAvailable.value = false
    showToast('用户名需 3~20 位，字母开头，仅含字母/数字/下划线')
    return
  }

  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(async () => {
    checking.value = true
    try {
      usernameAvailable.value = await checkUsernameAvailable(name)
      if (!usernameAvailable.value) {
        showToast('用户名已被占用')
      }
    } catch (e: any) {
      usernameAvailable.value = null
      showToast(e?.message || '重名校验失败')
    } finally {
      checking.value = false
    }
  }, 300)
}

function validate(): string | null {
  const name = form.username.trim()
  if (!name) return '请输入用户名'
  if (!USERNAME_RE.test(name)) return '用户名需 3~20 位，字母开头，仅含字母/数字/下划线'

  const pwd = form.password
  if (!pwd) return '请输入密码'
  if (pwd.length < 6) return '密码至少 6 位'

  if (form.confirmPassword !== pwd) return '两次输入的密码不一致'

  return null
}

async function handleRegister() {
  const err = validate()
  if (err) {
    showToast(err)
    return
  }

  loading.value = true
  try {
    await register(form.username.trim(), form.password)
    showToast({ message: '注册成功，请登录', type: 'success' })
    // 注册完成回到登录页，并预填账号
    router.replace({
      name: 'Login',
      query: { username: form.username.trim() },
    })
  } catch (e: any) {
    showToast(e?.message || '注册失败')
  } finally {
    loading.value = false
  }
}

function goLogin() {
  router.replace({ name: 'Login' })
}
</script>

<template>
  <div class="login-page">
    <div class="login-logo">¥</div>

    <div class="login-head">
      <h1>创建账号</h1>
      <p>多账本 · 多账单 · 智能记账</p>
    </div>

    <div class="login-card">
      <van-field
        v-model="form.username"
        label="用户名"
        placeholder="3~20 位，字母开头"
        autocomplete="username"
        @blur="onUsernameBlur"
      >
        <template #button>
          <span v-if="checking" style="font-size: 12px; color: var(--muted)">校验中…</span>
          <span
            v-else-if="usernameAvailable === true"
            style="font-size: 12px; color: #07c160"
          >
            可用
          </span>
          <span
            v-else-if="usernameAvailable === false"
            style="font-size: 12px; color: #ee0a24"
          >
            已占用
          </span>
        </template>
      </van-field>

      <van-field
        v-model="form.password"
        type="password"
        label="密码"
        placeholder="至少 6 位"
        autocomplete="new-password"
      />

      <van-field
        v-model="form.confirmPassword"
        type="password"
        label="确认密码"
        placeholder="再次输入密码"
        autocomplete="new-password"
      />

      <van-button
        round
        color="#FEDA44"
        class="login-btn"
        :loading="loading"
        loading-text="注册中..."
        @click="handleRegister"
      >
        注 册
      </van-button>

      <div class="login-foot" style="margin-top: 14px; cursor: pointer" @click="goLogin">
        已有账号？<span style="color: var(--ink)">返回登录</span>
      </div>
    </div>
  </div>
</template>
