<template>
  <div v-if="habit" class="detail-page">
    <div class="detail-header">
      <button class="back-btn" @click="handleBack">← 返回</button>
      <div class="habit-header-info">
        <div class="habit-icon-large" :style="{ backgroundColor: habit.color }">
          {{ habit.icon }}
        </div>
        <h1>{{ habit.name }}</h1>
      </div>
      <div class="header-actions">
        <button class="icon-btn" @click="handleEdit">✏️</button>
        <button class="icon-btn danger" @click="handleDelete">🗑️</button>
      </div>
    </div>

    <div class="today-checkin">
      <button class="checkin-btn" :class="{ checked: isChecked }" @click="toggleCheckin">
        <span v-if="isChecked">✓ 今日已打卡</span>
        <span v-else>点击打卡</span>
      </button>
    </div>

    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-value">{{ streakValue }}</div>
        <div class="stat-label">当前连续</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">{{ maxStreakValue }}</div>
        <div class="stat-label">最高连续</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">{{ monthlyRateValue }}%</div>
        <div class="stat-label">本月完成率</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">{{ totalDays }}</div>
        <div class="stat-label">总打卡天数</div>
      </div>
    </div>

    <div class="calendar-section">
      <h2>打卡日历</h2>
      <div class="calendar-header">
        <button @click="prevMonth">←</button>
        <span>{{ currentMonthLabel }}</span>
        <button @click="nextMonth">→</button>
      </div>
      <div class="calendar-weekdays">
        <span v-for="day in weekdays" :key="day">{{ day }}</span>
      </div>
      <div class="calendar-days">
        <div
          v-for="day in calendarDays"
          :key="day.date"
          class="calendar-day"
          :class="{
            'other-month': !day.isCurrentMonth,
            'checked': day.isChecked,
            'today': day.isToday,
            'makeup': day.isMakeup,
            'future': day.isFuture
          }"
          @click="handleDayClick(day)"
        >
          {{ day.day }}
        </div>
      </div>
      <p class="calendar-hint">💡 可以点击过去 7 天内的日期补打卡</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import type { Habit } from '@/types'
import { useHabitStore } from '@/stores/habit'
import { useToday } from '@/composables/useToday'
import { toLocalDateStr, dayNumber } from '@/utils/date'
import { currentStreak, maxStreak, monthlyRate } from '@/utils/stats'

interface Props {
  habit: Habit
}

const props = defineProps<Props>()
const emit = defineEmits<{
  (e: 'back'): void
  (e: 'edit', habit: Habit): void
  (e: 'delete', habit: Habit): void
}>()

const habitStore = useHabitStore()
const currentMonth = ref(new Date())
const weekdays = ['日', '一', '二', '三', '四', '五', '六']
const today = useToday()

const dates = computed(() => habitStore.getCheckinDateSet(props.habit.id))
const isChecked = computed(() => habitStore.hasCheckin(props.habit.id, today.value))

const streakValue = computed(() => currentStreak(dates.value, today.value))
const maxStreakValue = computed(() => maxStreak(dates.value))
const monthlyRateValue = computed(() => monthlyRate(dates.value, new Date().getFullYear(), new Date().getMonth()))
const totalDays = computed(() => dates.value.size)

const currentMonthLabel = computed(() => {
  return `${currentMonth.value.getFullYear()}年${currentMonth.value.getMonth() + 1}月`
})

interface CalendarCell {
  date: string
  day: number
  isCurrentMonth: boolean
  isToday: boolean
  isChecked: boolean
  isMakeup: boolean
  isFuture: boolean
}

const calendarDays = computed<CalendarCell[]>(() => {
  const year = currentMonth.value.getFullYear()
  const month = currentMonth.value.getMonth()

  const days: CalendarCell[] = []
  const firstDay = new Date(year, month, 1)
  const lastDay = new Date(year, month + 1, 0)
  const todayStr = today.value

  // 上月补位（本地日期，不用 toISOString 避免 UTC 偏移）
  for (let d = 1 - firstDay.getDay(); d <= 0; d++) {
    const date = new Date(year, month, d)
    days.push(makeCell(date, false, todayStr))
  }

  // 本月每一天
  for (let d = 1; d <= lastDay.getDate(); d++) {
    const date = new Date(year, month, d)
    days.push(makeCell(date, true, todayStr))
  }

  // 下月补位，凑满 6 行
  const remaining = 42 - days.length
  for (let d = 1; d <= remaining; d++) {
    const date = new Date(year, month + 1, d)
    days.push(makeCell(date, false, todayStr))
  }

  return days
})

function makeCell(date: Date, isCurrentMonth: boolean, todayStr: string): CalendarCell {
  const dateStr = toLocalDateStr(date)
  const record = habitStore.getCheckinRecord(props.habit.id, dateStr)
  return {
    date: dateStr,
    day: date.getDate(),
    isCurrentMonth,
    isToday: dateStr === todayStr,
    isChecked: !!record,
    isMakeup: record?.type === 'makeup',
    isFuture: dateStr > todayStr
  }
}

const toggleCheckin = async () => {
  if (isChecked.value) {
    await habitStore.removeCheckin(props.habit.id, today.value)
  } else {
    await habitStore.addCheckin(props.habit.id, today.value, 'normal')
  }
}

const handleDayClick = async (day: CalendarCell) => {
  if (!day.isCurrentMonth || day.isFuture) return

  if (day.isChecked) {
    await habitStore.removeCheckin(props.habit.id, day.date)
    return
  }

  // 今天点击日历 = 正常打卡，与顶部按钮一致；只有过去 7 天内才算补卡
  if (day.date === today.value) {
    await habitStore.addCheckin(props.habit.id, day.date, 'normal')
    return
  }

  const daysDiff = dayNumber(today.value) - dayNumber(day.date)
  if (daysDiff >= 1 && daysDiff <= 7) {
    await habitStore.addCheckin(props.habit.id, day.date, 'makeup')
  }
}

const prevMonth = () => {
  currentMonth.value = new Date(currentMonth.value.getFullYear(), currentMonth.value.getMonth() - 1)
}

const nextMonth = () => {
  currentMonth.value = new Date(currentMonth.value.getFullYear(), currentMonth.value.getMonth() + 1)
}

const handleBack = () => emit('back')
const handleEdit = () => emit('edit', props.habit)
const handleDelete = async () => {
  if (confirm('确定要删除这个习惯吗？这将同时删除所有历史数据。')) {
    await habitStore.deleteHabit(props.habit.id)
    emit('back')
  }
}
</script>

<style scoped>
.detail-page {
  min-height: 100vh;
  background: #f8f9fa;
  padding: 24px;
}

.detail-header {
  display: flex;
  align-items: center;
  gap: 16px;
  background: white;
  padding: 24px;
  border-radius: 16px;
  margin-bottom: 24px;
}

.back-btn {
  padding: 8px 16px;
  border: none;
  background: #f5f5f5;
  border-radius: 8px;
  cursor: pointer;
  font-size: 14px;
}

.habit-header-info {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
}

.habit-icon-large {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32px;
  color: white;
  flex-shrink: 0;
}

.habit-header-info h1 {
  margin: 0;
  font-size: 24px;
  overflow-wrap: break-word;
}

.header-actions {
  display: flex;
  gap: 8px;
}

.icon-btn {
  width: 40px;
  height: 40px;
  border: none;
  border-radius: 8px;
  font-size: 20px;
  cursor: pointer;
  background: #f5f5f5;
}

.icon-btn.danger:hover {
  background: #ffebee;
}

.today-checkin {
  margin-bottom: 24px;
}

.checkin-btn {
  width: 100%;
  padding: 24px;
  border: none;
  border-radius: 16px;
  font-size: 20px;
  font-weight: 600;
  cursor: pointer;
  background: #4caf50;
  color: white;
  transition: all 0.2s;
}

.checkin-btn:hover {
  transform: scale(1.02);
}

.checkin-btn.checked {
  background: #8bc34a;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 24px;
}

.stat-card {
  background: white;
  padding: 24px;
  border-radius: 12px;
  text-align: center;
}

.stat-value {
  font-size: 32px;
  font-weight: 700;
  color: #4caf50;
}

.stat-label {
  margin-top: 8px;
  font-size: 14px;
  color: #666;
}

.calendar-section {
  background: white;
  padding: 24px;
  border-radius: 16px;
}

.calendar-section h2 {
  margin: 0 0 24px 0;
}

.calendar-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  font-size: 18px;
  font-weight: 600;
}

.calendar-header button {
  width: 40px;
  height: 40px;
  border: none;
  background: #f5f5f5;
  border-radius: 8px;
  font-size: 18px;
  cursor: pointer;
}

.calendar-weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  font-weight: 700;
  margin-bottom: 12px;
  color: #333;
  font-size: 14px;
}

.calendar-days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 8px;
}

.calendar-day {
  aspect-ratio: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  cursor: pointer;
  font-size: 15px;
  font-weight: 600;
  transition: all 0.2s;
  color: #1a1a1a;
  background: #f8f9fa;
}

.calendar-day:hover {
  background: #e9ecef;
  transform: scale(1.05);
}

.calendar-day.other-month {
  color: #adb5bd;
  background: transparent;
}

.calendar-day.other-month:hover {
  background: #f1f3f5;
}

.calendar-day.future {
  color: #ced4da;
  background: #fbfbfc;
  cursor: not-allowed;
}

.calendar-day.future:hover {
  transform: none;
  background: #fbfbfc;
}

.calendar-day.checked {
  background: linear-gradient(135deg, #4caf50 0%, #45a049 100%);
  color: white;
  box-shadow: 0 4px 12px rgba(76, 175, 80, 0.3);
}

.calendar-day.makeup {
  background: linear-gradient(135deg, #ff9800 0%, #f57c00 100%);
  color: white;
  box-shadow: 0 4px 12px rgba(255, 152, 0, 0.3);
}

.calendar-day.today {
  border: 2px solid #667eea;
  color: #667eea;
  background: #f0f4ff;
}

.calendar-day.today:hover {
  background: #e8efff;
}

.calendar-hint {
  margin: 16px 0 0;
  font-size: 13px;
  color: #999;
  text-align: center;
}
</style>
