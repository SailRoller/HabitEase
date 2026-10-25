import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import type { Habit, CheckinRecord, CheckinType, HabitPayload } from '@/types'
import { db } from '@/utils/db'
import { useAuthStore } from './auth'
import { showToast } from '@/utils/toast'

export const useHabitStore = defineStore('habit', () => {
  const authStore = useAuthStore()

  const habits = ref<Habit[]>([])
  const checkinRecords = ref<CheckinRecord[]>([])
  const isLoaded = ref(false)

  // 从数据库加载当前用户的数据
  const loadUserData = async () => {
    const user = authStore.currentUser
    if (!user) return
    try {
      const [savedHabits, savedRecords] = await Promise.all([
        db.getHabits(user.id),
        db.getCheckinRecords(user.id)
      ])
      // 加载期间用户可能已切换/退出，丢弃过期结果
      if (authStore.currentUser?.id !== user.id) return
      habits.value = savedHabits
      checkinRecords.value = savedRecords
      isLoaded.value = true
    } catch (e) {
      console.error('[HabitStore] 数据加载失败:', e)
      showToast('数据加载失败，请重启应用重试', 'error')
    }
  }

  // 监听用户登录状态，加载或清理数据
  watch(
    () => authStore.currentUser,
    newUser => {
      if (newUser) {
        loadUserData()
      } else {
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

  /**
   * habitId → date → record 的索引。
   * 旧版每次查询都对全量记录线性扫描，所有卡片一起重算是卡顿主因之一；
   * 这里一次建索引，所有 hasCheckin / 统计查询都变 O(1)。
   */
  const checkinIndex = computed(() => {
    const index = new Map<string, Map<string, CheckinRecord>>()
    for (const r of checkinRecords.value) {
      let byDate = index.get(r.habitId)
      if (!byDate) {
        byDate = new Map()
        index.set(r.habitId, byDate)
      }
      byDate.set(r.date, r)
    }
    return index
  })

  const hasCheckin = (habitId: string, date: string): boolean =>
    checkinIndex.value.get(habitId)?.has(date) ?? false

  const getCheckinRecord = (habitId: string, date: string): CheckinRecord | undefined =>
    checkinIndex.value.get(habitId)?.get(date)

  const getCheckinDateSet = (habitId: string): ReadonlySet<string> => {
    const byDate = checkinIndex.value.get(habitId)
    return byDate ? new Set(byDate.keys()) : new Set<string>()
  }

  const nextOrder = () => habits.value.reduce((max, h) => Math.max(max, h.order), -1) + 1

  /** 统一的持久化 + 错误提示 */
  const persist = async (action: () => Promise<boolean>, failMessage: string): Promise<boolean> => {
    try {
      const ok = await action()
      if (!ok) showToast(failMessage, 'error')
      return ok
    } catch (e) {
      console.error(e)
      showToast(failMessage, 'error')
      return false
    }
  }

  // ---------- 习惯（细粒度写：只写这一条，不再全量保存） ----------

  const addHabit = async (payload: HabitPayload): Promise<boolean> => {
    const user = authStore.currentUser
    if (!user) return false
    const habit: Habit = {
      id: crypto.randomUUID(),
      userId: user.id,
      name: payload.name.trim(),
      icon: payload.icon,
      color: payload.color,
      createdAt: new Date().toISOString(),
      archived: false,
      order: nextOrder()
    }
    const ok = await persist(() => db.upsertHabit(habit), '保存习惯失败')
    if (ok) habits.value.push(habit)
    return ok
  }

  const updateHabit = async (id: string, updates: Partial<Habit>): Promise<boolean> => {
    const index = habits.value.findIndex(h => h.id === id)
    if (index === -1) return false
    const updated = { ...habits.value[index], ...updates }
    const ok = await persist(() => db.upsertHabit(updated), '保存习惯失败')
    if (ok) habits.value[index] = updated
    return ok
  }

  const deleteHabit = async (id: string): Promise<boolean> => {
    const ok = await persist(() => db.deleteHabit(id), '删除习惯失败')
    if (ok) {
      habits.value = habits.value.filter(h => h.id !== id)
      checkinRecords.value = checkinRecords.value.filter(r => r.habitId !== id)
    }
    return ok
  }

  // ---------- 打卡 ----------

  const addCheckin = async (habitId: string, date: string, type: CheckinType = 'normal'): Promise<boolean> => {
    const user = authStore.currentUser
    if (!user) return false
    const record: CheckinRecord = {
      id: crypto.randomUUID(),
      userId: user.id,
      habitId,
      date,
      type,
      timestamp: new Date().toISOString()
    }
    const ok = await persist(() => db.addCheckin(record), '打卡保存失败')
    if (ok) {
      // 同一习惯同一天只保留一条（数据库 UNIQUE 约束兜底）
      const index = checkinRecords.value.findIndex(r => r.habitId === habitId && r.date === date)
      if (index === -1) checkinRecords.value.push(record)
      else checkinRecords.value[index] = record
    }
    return ok
  }

  const removeCheckin = async (habitId: string, date: string): Promise<boolean> => {
    const ok = await persist(() => db.removeCheckin(habitId, date), '取消打卡失败')
    if (ok) {
      checkinRecords.value = checkinRecords.value.filter(r => !(r.habitId === habitId && r.date === date))
    }
    return ok
  }

  return {
    habits,
    checkinRecords,
    isLoaded,
    activeHabits,
    loadUserData,
    addHabit,
    updateHabit,
    deleteHabit,
    addCheckin,
    removeCheckin,
    hasCheckin,
    getCheckinRecord,
    getCheckinDateSet
  }
})
