<template>
  <div class="app">
    <!-- 未登录时显示登录/注册 -->
    <div v-if="!authStore.isLoggedIn">
      <Login 
        v-if="showLogin"
        @switch-to-register="showLogin = false"
      />
      <Register 
        v-else
        @switch-to-login="showLogin = true"
      />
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
          <div v-if="habits.length === 0" class="empty-state">
            <div class="empty-icon">📝</div>
            <h2>还没有习惯</h2>
            <p>点击下方按钮创建你的第一个习惯</p>
          </div>

          <div v-else class="habits-list">
            <HabitCard 
              v-for="habit in habits" 
              :key="habit.id" 
              :habit="habit"
              @click="handleHabitClick"
            />
          </div>
        </main>

        <button class="floating-btn" @click="showCreateModal = true">
          <span class="plus-icon">+</span>
          <span class="btn-text">创建习惯</span>
        </button>
      </div>

      <!-- 详情页面 -->
      <HabitDetail 
        v-else
        :habit="selectedHabit"
        @back="selectedHabit = null"
        @edit="handleEditHabit"
        @delete="handleDeleteHabit"
      />

      <!-- 创建/编辑习惯弹窗 -->
      <CreateHabitModal 
        :visible="showCreateModal" 
        :habit="editingHabit"
        @close="closeModal"
        @save="handleSaveHabit"
      />

      <!-- 注销账号弹窗 -->
      <DeleteAccountModal 
        :visible="showDeleteModal"
        @close="showDeleteModal = false"
        @deleted="handleAccountDeleted"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useHabitStore } from './stores/habit'
import { useAuthStore } from './stores/auth'
import HabitCard from './components/HabitCard.vue'
import CreateHabitModal from './components/CreateHabitModal.vue'
import HabitDetail from './components/HabitDetail.vue'
import DeleteAccountModal from './components/DeleteAccountModal.vue'
import Login from './components/Login.vue'
import Register from './components/Register.vue'
import type { Habit } from './types'

const habitStore = useHabitStore()
const authStore = useAuthStore()

const showLogin = ref(true)
const showCreateModal = ref(false)
const showDeleteModal = ref(false)
const showUserMenu = ref(false)
const selectedHabit = ref<Habit | null>(null)
const editingHabit = ref<Habit | undefined>()

const today = new Date().toISOString().split('T')[0]

const todayLabel = computed(() => {
  const now = new Date()
  const options: Intl.DateTimeFormatOptions = { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric',
    weekday: 'long'
  }
  return now.toLocaleDateString('zh-CN', options)
})

const habits = computed(() => habitStore.activeHabits)

const completedToday = computed(() => {
  return habits.value.filter(h => habitStore.hasCheckedInToday(h.id, today)).length
})

// 初始化应用
onMounted(async () => {
  await authStore.init()
  document.addEventListener('click', handleClickOutside)
})

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
})

const handleLogout = () => {
  showUserMenu.value = false
  selectedHabit.value = null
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
  selectedHabit.value = null
  showCreateModal.value = false
}

// 点击外部关闭下拉菜单
const handleClickOutside = (e: MouseEvent) => {
  const target = e.target as HTMLElement
  if (!target.closest('.user-menu-wrapper')) {
    showUserMenu.value = false
  }
}

const handleHabitClick = (habit: Habit) => {
  selectedHabit.value = habit
}

const handleEditHabit = (habit: Habit) => {
  editingHabit.value = habit
  showCreateModal.value = true
}

const handleDeleteHabit = async (habit: Habit) => {
  await habitStore.deleteHabit(habit.id)
  selectedHabit.value = null
}

const handleSaveHabit = async (data: Partial<Habit>) => {
  console.log('[App.vue] handleSaveHabit 被调用，传入数据:', data)
  try {
    if (data.id) {
      // 编辑
      console.log('[App.vue] 调用 updateHabit')
      await habitStore.updateHabit(data.id, data)
    } else {
      // 创建
      console.log('[App.vue] 调用 addHabit')
      const newHabit = {
        id: Date.now().toString(),
        name: data.name!,
        icon: data.icon!,
        color: data.color!,
        createdAt: new Date().toISOString(),
        archived: false,
        order: habitStore.habits.length
      }
      console.log('[App.vue] 准备添加的新习惯:', newHabit)
      await habitStore.addHabit(newHabit)
    }
    console.log('[App.vue] 习惯保存成功')
  } catch (e) {
    console.error('[App.vue] 保存习惯失败:', e)
  }
  closeModal()
}

const closeModal = () => {
  showCreateModal.value = false
  editingHabit.value = undefined
}
</script>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: #f5f7fa;
}

#app {
  width: 100%;
  min-height: 100vh;
}

.app {
  min-height: 100vh;
  position: relative;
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
  min-width: 160px;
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
  color: #4CAF50;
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
  background: linear-gradient(135deg, #4CAF50 0%, #45a049 100%);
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