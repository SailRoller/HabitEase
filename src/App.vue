<template>
  <div class="app">
    <!-- 启动初始化中 -->
    <div v-if="!authStore.isInitialized" class="boot-screen">
      <div class="boot-spinner"></div>
    </div>

    <!-- 未登录时显示登录/注册 -->
    <div v-else-if="!authStore.isLoggedIn">
      <Login v-if="showLogin" @switch-to-register="showLogin = false" />
      <Register v-else @switch-to-login="showLogin = true" />
    </div>

    <!-- 已登录时显示主页面 -->
    <template v-else>
      <div v-if="!selectedHabit" class="home-page">
        <header class="app-header">
          <div class="header-left">
            <h1>HabitEase</h1>
          </div>
          <div class="header-right">
            <div class="user-menu-wrapper">
              <div class="user-info" @click="toggleUserMenu">
                <span class="user-avatar">{{ authStore.currentUser?.username.charAt(0).toUpperCase() }}</span>
                <span class="user-name">{{ authStore.currentUser?.username }}</span>
                <span class="dropdown-arrow" :class="{ open: showUserMenu }">▾</span>
              </div>
              <transition name="dropdown">
                <div v-if="showUserMenu" class="user-dropdown">
                  <button class="dropdown-item" @click="handleExport">
                    <span class="dropdown-icon">💾</span>
                    导出数据备份
                  </button>
                  <button class="dropdown-item" @click="handleImport">
                    <span class="dropdown-icon">📂</span>
                    导入数据备份
                  </button>
                  <div class="dropdown-divider"></div>
                  <button class="dropdown-item" @click="handleLogout">
                    <span class="dropdown-icon">🚪</span>
                    退出登录
                  </button>
                  <button class="dropdown-item danger" @click="handleDeleteAccount">
                    <span class="dropdown-icon">🗑️</span>
                    注销账号
                  </button>
                </div>
              </transition>
            </div>
          </div>
        </header>
        <div class="today-stats-wrapper">
          <span class="date">{{ todayLabel }}</span>
          <span class="stats">{{ completedToday }}/{{ habits.length }} 已完成</span>
        </div>

        <main class="main-content">
          <!-- 数据加载中（避免闪现「还没有习惯」的空状态） -->
          <div v-if="!habitStore.isLoaded" class="empty-state">
            <div class="boot-spinner dark"></div>
          </div>

          <div v-else-if="habits.length === 0" class="empty-state">
            <div class="empty-icon">📝</div>
            <h2>还没有习惯</h2>
            <p>点击下方按钮创建你的第一个习惯</p>
          </div>

          <div v-else class="habits-list">
            <HabitCard v-for="habit in habits" :key="habit.id" :habit="habit" @click="handleHabitClick" />
          </div>
        </main>

        <button class="floating-btn" @click="showCreateModal = true">
          <span class="plus-icon">+</span>
          <span class="btn-text">创建习惯</span>
        </button>
      </div>

      <!-- 详情页面（按 id 实时解析，编辑后标题立即更新） -->
      <HabitDetail
        v-else
        :habit="selectedHabit"
        @back="selectedHabitId = null"
        @edit="handleEditHabit"
        @delete="handleDeleteHabit"
      />

      <!-- 创建/编辑习惯弹窗 -->
      <CreateHabitModal :visible="showCreateModal" :habit="editingHabit" @close="closeModal" @save="handleSaveHabit" />

      <!-- 注销账号弹窗 -->
      <DeleteAccountModal :visible="showDeleteModal" @close="showDeleteModal = false" @deleted="handleAccountDeleted" />
    </template>

    <Toast />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useHabitStore } from './stores/habit'
import { useAuthStore } from './stores/auth'
import { db } from './utils/db'
import { useToday } from './composables/useToday'
import { showToast } from './utils/toast'
import HabitCard from './components/HabitCard.vue'
import CreateHabitModal from './components/CreateHabitModal.vue'
import HabitDetail from './components/HabitDetail.vue'
import DeleteAccountModal from './components/DeleteAccountModal.vue'
import Login from './components/Login.vue'
import Register from './components/Register.vue'
import Toast from './components/Toast.vue'
import type { Habit, HabitPayload } from './types'

const habitStore = useHabitStore()
const authStore = useAuthStore()

const showLogin = ref(true)
const showCreateModal = ref(false)
const showDeleteModal = ref(false)
const showUserMenu = ref(false)
const selectedHabitId = ref<string | null>(null)
const editingHabit = ref<Habit | undefined>()

// 共享的「今天」，跨天后自动刷新
const today = useToday()

const todayLabel = computed(() => {
  void today.value // 依赖今天，跨天时刷新标签
  const options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long'
  }
  return new Date().toLocaleDateString('zh-CN', options)
})

const habits = computed(() => habitStore.activeHabits)

const selectedHabit = computed(
  () => habitStore.habits.find(h => h.id === selectedHabitId.value) ?? null
)

const completedToday = computed(() => {
  return habits.value.filter(h => habitStore.hasCheckin(h.id, today.value)).length
})

// 初始化应用
onMounted(() => {
  authStore.init()
  document.addEventListener('click', handleClickOutside)
})

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
})

const handleLogout = () => {
  showUserMenu.value = false
  selectedHabitId.value = null
  showCreateModal.value = false
  authStore.logout()
}

const toggleUserMenu = () => {
  showUserMenu.value = !showUserMenu.value
}

const handleDeleteAccount = () => {
  showUserMenu.value = false
  showDeleteModal.value = true
}

const handleAccountDeleted = () => {
  showDeleteModal.value = false
  selectedHabitId.value = null
  showCreateModal.value = false
}

const handleExport = async () => {
  showUserMenu.value = false
  const result = await db.exportData()
  if (result) showToast('备份已导出')
}

const handleImport = async () => {
  showUserMenu.value = false
  if (!window.confirm('导入备份将覆盖当前所有账号、习惯和打卡记录，确定继续吗？')) return
  const result = await db.importData()
  if (!result.ok) {
    if (result.error !== 'cancelled') showToast('导入失败，请检查备份文件', 'error')
    return
  }
  showToast('备份已导入')
  // 当前账号在备份中不存在时回到登录页，否则重新加载该用户数据
  const currentId = authStore.currentUser?.id
  if (!currentId || !result.userIds?.includes(currentId)) {
    authStore.logout()
  } else {
    await habitStore.loadUserData()
  }
}

// 点击外部关闭下拉菜单
const handleClickOutside = (e: MouseEvent) => {
  const target = e.target as HTMLElement
  if (!target.closest('.user-menu-wrapper')) {
    showUserMenu.value = false
  }
}

const handleHabitClick = (habit: Habit) => {
  selectedHabitId.value = habit.id
}

const handleEditHabit = (habit: Habit) => {
  editingHabit.value = habit
  showCreateModal.value = true
}

const handleDeleteHabit = async (habit: Habit) => {
  await habitStore.deleteHabit(habit.id)
  selectedHabitId.value = null
}

const handleSaveHabit = async (data: Partial<Habit> & HabitPayload) => {
  if (data.id) {
    await habitStore.updateHabit(data.id, {
      name: data.name.trim(),
      icon: data.icon,
      color: data.color
    })
  } else {
    await habitStore.addHabit({
      name: data.name,
      icon: data.icon,
      color: data.color
    })
  }
  closeModal()
}

const closeModal = () => {
  showCreateModal.value = false
  editingHabit.value = undefined
}
</script>

<style scoped>
.app {
  min-height: 100vh;
  position: relative;
}

.boot-screen {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
}

.boot-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid rgba(102, 126, 234, 0.2);
  border-top-color: #667eea;
  border-radius: 50%;
  animation: boot-spin 0.8s linear infinite;
}

.boot-spinner.dark {
  border-color: rgba(0, 0, 0, 0.08);
  border-top-color: #667eea;
  margin: 60px auto;
}

@keyframes boot-spin {
  to {
    transform: rotate(360deg);
  }
}

.home-page {
  max-width: 600px;
  margin: 0 auto;
  padding: 24px;
  padding-bottom: 120px;
}

.app-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.header-left h1 {
  font-size: 28px;
  font-weight: 700;
  color: #1a1a1a;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.user-menu-wrapper {
  position: relative;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 6px 10px;
  border-radius: 10px;
  transition: background 0.2s;
}

.user-info:hover {
  background: #f0f0f5;
}

.user-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  font-weight: 600;
  font-size: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.user-name {
  font-size: 14px;
  font-weight: 600;
  color: #333;
}

.dropdown-arrow {
  font-size: 12px;
  color: #999;
  transition: transform 0.2s;
}

.dropdown-arrow.open {
  transform: rotate(180deg);
}

.user-dropdown {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  background: white;
  border-radius: 12px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.12);
  padding: 6px;
  min-width: 180px;
  z-index: 200;
}

.dropdown-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 14px;
  border: none;
  background: none;
  border-radius: 8px;
  font-size: 14px;
  color: #333;
  cursor: pointer;
  transition: background 0.15s;
  text-align: left;
}

.dropdown-item:hover {
  background: #f5f7fa;
}

.dropdown-item.danger {
  color: #e53935;
}

.dropdown-item.danger:hover {
  background: #ffebee;
}

.dropdown-icon {
  font-size: 16px;
}

.dropdown-divider {
  height: 1px;
  background: #f0f0f0;
  margin: 4px 8px;
}

.dropdown-enter-active,
.dropdown-leave-active {
  transition: all 0.18s ease;
}

.dropdown-enter-from,
.dropdown-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

.today-stats-wrapper {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 18px;
  background: white;
  border-radius: 14px;
  margin-bottom: 20px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.04);
}

.date {
  font-size: 14px;
  color: #666;
}

.stats {
  font-size: 15px;
  font-weight: 600;
  color: #4caf50;
}

.main-content {
  margin-bottom: 24px;
}

.empty-state {
  text-align: center;
  padding: 60px 24px;
}

.empty-icon {
  font-size: 56px;
  margin-bottom: 16px;
}

.empty-state h2 {
  font-size: 22px;
  margin-bottom: 8px;
  color: #1a1a1a;
}

.empty-state p {
  color: #666;
  font-size: 15px;
}

.habits-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.floating-btn {
  position: fixed;
  bottom: 28px;
  right: 28px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 22px;
  border-radius: 50px;
  border: none;
  background: linear-gradient(135deg, #4caf50 0%, #45a049 100%);
  color: white;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 6px 20px rgba(76, 175, 80, 0.35);
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  z-index: 100;
}

.floating-btn:hover {
  transform: translateY(-3px) scale(1.02);
  box-shadow: 0 10px 28px rgba(76, 175, 80, 0.45);
}

.floating-btn:active {
  transform: translateY(-1px) scale(0.98);
  box-shadow: 0 4px 16px rgba(76, 175, 80, 0.4);
}

.plus-icon {
  font-size: 22px;
  font-weight: 300;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
