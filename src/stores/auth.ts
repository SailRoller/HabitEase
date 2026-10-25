import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { User } from '@/types'
import { db } from '@/utils/db'
import type { RegisterResult, RememberedCredential } from '@/utils/db'

export const useAuthStore = defineStore('auth', () => {
  const currentUser = ref<User | null>(null)
  /** 记住的登录凭据（Electron 下由主进程 DPAPI 加密存储） */
  const rememberedCredential = ref<RememberedCredential | null>(null)
  const isInitialized = ref(false)

  const init = async () => {
    rememberedCredential.value = await db.getRemembered()
    isInitialized.value = true
  }

  const register = async (username: string, password: string): Promise<RegisterResult> => {
    return db.register(username.trim(), password)
  }

  const login = async (username: string, password: string, remember: boolean): Promise<boolean> => {
    const name = username.trim()
    const user = await db.login(name, password)
    if (!user) return false
    currentUser.value = user
    if (remember) {
      const ok = await db.saveRemembered(name, password)
      rememberedCredential.value = ok ? { username: name, password } : null
    } else {
      await db.clearRemembered()
      rememberedCredential.value = null
    }
    return true
  }

  const logout = () => {
    currentUser.value = null
    // 保留记住的凭据，下次登录自动回填
  }

  /** 注销账号：密码二次验证后删除用户及所有数据 */
  const deleteAccount = async (password: string): Promise<boolean> => {
    if (!currentUser.value) return false
    const ok = await db.deleteUser(currentUser.value.id, password)
    if (ok) {
      await db.clearRemembered()
      rememberedCredential.value = null
      logout()
    }
    return ok
  }

  const isLoggedIn = computed(() => currentUser.value !== null)

  return {
    currentUser,
    rememberedCredential,
    isInitialized,
    init,
    register,
    login,
    logout,
    deleteAccount,
    isLoggedIn
  }
})
