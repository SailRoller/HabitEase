import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import type { Habit, CheckinRecord } from '@/types'
import { db } from '@/utils/db'
import { useAuthStore } from './auth'

export const useHabitStore = defineStore('habit', () => {
  const authStore = useAuthStore()

  const habits = ref<Habit[]>([])
  const checkinRecords = ref<CheckinRecord[]>([])
  const isLoaded = ref(false)

  // 从数据库加载当前用户的数据
  const loadUserData = async () => {
    if (!authStore.currentUser) return

    console.log('[HabitStore] 加载用户数据:', authStore.currentUser.id)
    
    try {
      const savedHabits = await db.getHabits(authStore.currentUser.id)
      const savedRecords = await db.getCheckinRecords(authStore.currentUser.id)
      
      habits.value = savedHabits
      checkinRecords.value = savedRecords
      isLoaded.value = true
      
      console.log('[HabitStore] 数据加载成功:', { habits: habits.value.length, records: checkinRecords.value.length })
    } catch (e) {
      console.error('[HabitStore] 数据加载失败:', e)
    }
  }

  // 保存数据到数据库
  const saveUserData = async () => {
    if (!authStore.currentUser) return

    console.log('[HabitStore] 保存用户数据:', authStore.currentUser.id)
    
    try {
      await db.setHabits(authStore.currentUser.id, habits.value)
      await db.setCheckinRecords(authStore.currentUser.id, checkinRecords.value)
      console.log('[HabitStore] 数据保存成功')
    } catch (e) {
      console.error('[HabitStore] 数据保存失败:', e)
    }
  }

  // 监听用户登录状态，加载或清理数据
  watch(
    () => authStore.currentUser,
    (newUser) => {
      if (newUser) {
        loadUserData()
      } else {
        // 用户退出，清空本地数据
        habits.value = []
        checkinRecords.value = []
        isLoaded.value = false
      }
    },
    { immediate: true }
  )

  const activeHabits = computed(() => 
    habits.value.filter(h => !h.archived).sort((a, b) => a.order - b.order)
  )

  const addHabit = async (habit: Omit<Habit, 'userId'>) => {
    if (!authStore.currentUser) return

    console.log('[HabitStore] 添加习惯:', habit)
    
    habits.value.push({
      ...habit,
      userId: authStore.currentUser.id
    })
    
    await saveUserData()
  }

  const updateHabit = async (id: string, updates: Partial<Habit>) => {
    const index = habits.value.findIndex(h => h.id === id)
    if (index !== -1) {
      habits.value[index] = { ...habits.value[index], ...updates }
      await saveUserData()
    }
  }

  const deleteHabit = async (id: string) => {
    habits.value = habits.value.filter(h => h.id !== id)
    checkinRecords.value = checkinRecords.value.filter(r => r.habitId !== id)
    await saveUserData()
  }

  const addCheckin = async (record: Omit<CheckinRecord, 'userId'>) => {
    if (!authStore.currentUser) return

    checkinRecords.value.push({
      ...record,
      userId: authStore.currentUser.id
    })
    
    await saveUserData()
  }

  const removeCheckin = async (habitId: string, date: string) => {
    if (!authStore.currentUser) return

    checkinRecords.value = checkinRecords.value.filter(
      r => !(r.habitId === habitId && r.date === date)
    )
    
    await saveUserData()
  }

  const getCheckinRecords = (habitId: string) => {
    return checkinRecords.value.filter(r => r.habitId === habitId)
  }

  const hasCheckedInToday = (habitId: string, date: string) => {
    return checkinRecords.value.some(r => r.habitId === habitId && r.date === date)
  }

  const getCheckinRecord = (habitId: string, date: string) => {
    return checkinRecords.value.find(r => r.habitId === habitId && r.date === date)
  }

  return {
    habits,
    checkinRecords,
    activeHabits,
    addHabit,
    updateHabit,
    deleteHabit,
    addCheckin,
    removeCheckin,
    getCheckinRecords,
    getCheckinRecord,
    hasCheckedInToday
  }
})
