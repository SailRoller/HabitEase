import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { User } from '@/types'
import { db } from '@/utils/db'

const AUTH_KEY = 'habitease_auth'

export const useAuthStore = defineStore('auth', () => {
  const currentUser = ref<User | null>(null)
  const rememberMe = ref(false)
  const isInitialized = ref(false)

  // 启动时不自动登录，总是显示登录界面
  const loadAuthState = () => {
    try {
      const saved = localStorage.getItem(AUTH_KEY)
      if (saved) {
        const data = JSON.parse(saved)
        rememberMe.value = data.rememberMe || false
      }
      // 总是从登录界面开始
      currentUser.value = null
    } catch (e) {
      console.error('Failed to load auth state:', e)
    }
  }

  // 保存登录状态到 localStorage
  const saveAuthState = () => {
    try {
      localStorage.setItem(AUTH_KEY, JSON.stringify({
        user: currentUser.value,
        rememberMe: rememberMe.value
      }))
    } catch (e) {
      console.error('Failed to save auth state:', e)
    }
  }

  const init = async () => {
    await db.init()
    loadAuthState()
    isInitialized.value = true
  }

  const register = async (username: string, password: string): Promise<boolean> => {
    // 检查用户名是否已存在
    const existingUser = await db.getUserByUsername(username)
    if (existingUser) {
      return false
    }

    // 创建新用户
    const newUser: User = {
      id: Date.now().toString(),
      username,
      password,
      createdAt: new Date().toISOString()
    }
    await db.addUser(newUser)
    return true
  }

  const login = async (username: string, password: string, remember: boolean): Promise<boolean> => {
    const user = await db.getUserByUsername(username)
    if (user && user.password === password) {
      currentUser.value = user
      rememberMe.value = remember
      saveAuthState()
      return true
    }
    return false
  }

  const logout = () => {
    currentUser.value = null
    localStorage.removeItem(AUTH_KEY)
  }

  // 注销账号：密码二次验证后删除用户及所有数据
  const deleteAccount = async (password: string): Promise<boolean> => {
    if (!currentUser.value) return false
    if (currentUser.value.password !== password) return false

    await db.deleteUser(currentUser.value.id)
    logout()
    return true
  }

  const isLoggedIn = computed(() => currentUser.value !== null)

  return {
    currentUser,
    rememberMe,
    isInitialized,
    init,
    register,
    login,
    logout,
    deleteAccount,
    isLoggedIn
  }
})
