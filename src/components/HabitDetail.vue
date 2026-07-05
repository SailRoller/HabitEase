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
        <div class="stat-value">{{ currentStreak }}</div>
        <div class="stat-label">当前连续</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">{{ maxStreak }}</div>
        <div class="stat-label">最高连续</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">{{ monthlyRate }}%</div>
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
          v-for="day in calendarDays" :key="day.date"
          class="calendar-day"
          :class="{ 
            'other-month': !day.isCurrentMonth,
            'checked': day.isChecked,
            'today': day.isToday,
            'makeup': day.isMakeup
          }"
          @click="handleDayClick(day)"
        >
          {{ day.day }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import type { Habit } from '@/types'
import { useHabitStore } from '@/stores/habit'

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

const today = new Date().toISOString().split('T')[0]

const isChecked = computed(() => {
  return habitStore.hasCheckedInToday(props.habit.id, today)
})

const currentMonthLabel = computed(() => {
  return `${currentMonth.value.getFullYear()}年${currentMonth.value.getMonth() + 1}月`
})

const calendarDays = computed(() => {
  const year = currentMonth.value.getFullYear()
  const month = currentMonth.value.getMonth()
  
  const days: any[] = []
  const firstDay = new Date(year, month, 1)
  const lastDay = new Date(year, month + 1, 0)
  
  // 添加上月剩余天数
  for (let i = 0; i < firstDay.getDay(); i++) {
    const day = new Date(year, month, -i)
    days.unshift({
      date: day.toISOString().split('T')[0],
      day: day.getDate(),
      isCurrentMonth: false,
      isToday: false,
      isChecked: false,
      isMakeup: false
    })
  }
  
  // 添加本月天数
  for (let i = 1; i <= lastDay.getDate(); i++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`
    const checkin = habitStore.getCheckinRecords(props.habit.id).find(r => r.date === dateStr)
    days.push({
      date: dateStr,
      day: i,
      isCurrentMonth: true,
      isToday: dateStr === today,
      isChecked: !!checkin,
      isMakeup: checkin?.type === 'makeup'
    })
  }
  
  // 添加下月天数
  const remaining = 42 - days.length
  for (let i = 1; i <= remaining; i++) {
    const day = new Date(year, month + 1, i)
    days.push({
      date: day.toISOString().split('T')[0],
      day: day.getDate(),
      isCurrentMonth: false,
      isToday: false,
      isChecked: false,
      isMakeup: false
    })
  }
  
  return days
})

const currentStreak = computed(() => {
  let streak = 0
  let checkDate = new Date()
  
  while (true) {
    const dateStr = checkDate.toISOString().split('T')[0]
    if (habitStore.hasCheckedInToday(props.habit.id, dateStr)) {
      streak++
      checkDate.setDate(checkDate.getDate() - 1)
    } else {
      break
    }
  }
  return streak
})

const maxStreak = computed(() => {
  let max = 0
  let current = 0
  const checkins = habitStore.getCheckinRecords(props.habit.id)
  const dates = checkins.map(c => c.date).sort()
  
  // 简化的最高连续计算
  for (let i = 0; i < dates.length; i++) {
    if (i === 0) {
      current = 1
      max = 1
    } else {
      const prev = new Date(dates[i - 1])
      const curr = new Date(dates[i])
      const diff = (curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24)
      if (diff === 1) {
        current++
        if (current > max) max = current
      } else {
        current = 1
      }
    }
  }
  return max
})

const monthlyRate = computed(() => {
  const now = new Date()
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  let count = 0
  
  for (let i = 1; i <= daysInMonth; i++) {
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`
    if (habitStore.hasCheckedInToday(props.habit.id, dateStr)) count++
  }
  
  return Math.round((count / daysInMonth) * 100)
})

const totalDays = computed(() => {
  return habitStore.getCheckinRecords(props.habit.id).length
})

const toggleCheckin = async () => {
  if (!isChecked.value) {
    // 添加打卡
    await habitStore.addCheckin({
      id: Date.now().toString(),
      habitId: props.habit.id,
      date: today,
      type: 'normal',
      timestamp: new Date().toISOString()
    })
  } else {
    // 取消打卡
    await habitStore.removeCheckin(props.habit.id, today)
  }
}

const prevMonth = () => {
  currentMonth.value = new Date(currentMonth.value.getFullYear(), currentMonth.value.getMonth() - 1)
}

const nextMonth = () => {
  currentMonth.value = new Date(currentMonth.value.getFullYear(), currentMonth.value.getMonth() + 1)
}

const handleDayClick = async (day: any) => {
  if (day.isCurrentMonth) {
    if (day.isChecked) {
      // 取消打卡
      await habitStore.removeCheckin(props.habit.id, day.date)
    } else {
      // 只对今天或过去7天内的日期可以补打卡
      if (day.date <= today) {
        const diff = (new Date(today).getTime() - new Date(day.date).getTime())
        const daysDiff = Math.floor(diff / (1000 * 60 * 60 * 24))
        if (daysDiff <= 7) {
          await habitStore.addCheckin({
            id: Date.now().toString(),
            habitId: props.habit.id,
            date: day.date,
            type: 'makeup',
            timestamp: new Date().toISOString()
          })
        }
      }
    }
  }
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
}

.habit-header-info h1 {
  margin: 0;
  font-size: 24px;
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
  background: #4CAF50;
  color: white;
  transition: all 0.2s;
}

.checkin-btn:hover {
  transform: scale(1.02);
}

.checkin-btn.checked {
  background: #8BC34A;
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
  color: #4CAF50;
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

.calendar-day.checked {
  background: linear-gradient(135deg, #4CAF50 0%, #45a049 100%);
  color: white;
  box-shadow: 0 4px 12px rgba(76, 175, 80, 0.3);
}

.calendar-day.makeup {
  background: linear-gradient(135deg, #FF9800 0%, #f57c00 100%);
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
</style>