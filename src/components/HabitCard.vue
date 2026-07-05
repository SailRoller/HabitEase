<template>
  <div class="habit-card" @click="handleClick">
    <div class="habit-icon" :style="{ backgroundColor: habit.color }">
      {{ habit.icon }}
    </div>
    <div class="habit-info">
      <h3 class="habit-name">{{ habit.name }}</h3>
      <div class="habit-streak">
        <span>🔥 {{ currentStreak }}天连续</span>
      </div>
    </div>
    <div class="habit-check" :class="{ checked: isChecked }" @click.stop="toggleCheckin">
      <span v-if="isChecked">✓</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Habit } from '@/types'
import { useHabitStore } from '@/stores/habit'

interface Props {
  habit: Habit
}

const props = defineProps<Props>()
const emit = defineEmits<{
  (e: 'click', habit: Habit): void
}>()

const habitStore = useHabitStore()

const today = new Date().toISOString().split('T')[0]

const isChecked = computed(() => {
  return habitStore.hasCheckedInToday(props.habit.id, today)
})

const currentStreak = computed(() => {
  // 简化的连续天数计算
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

const handleClick = () => {
  emit('click', props.habit)
}
</script>

<style scoped>
.habit-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  background: white;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  cursor: pointer;
  transition: all 0.2s;
}

.habit-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
}

.habit-icon {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  color: white;
}

.habit-info {
  flex: 1;
}

.habit-name {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #1a1a1a;
}

.habit-streak {
  margin-top: 4px;
  font-size: 14px;
  color: #666;
}

.habit-check {
  width: 36px;
  height: 36px;
  border: 2px solid #ddd;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s;
}

.habit-check.checked {
  background: #4CAF50;
  border-color: #4CAF50;
  color: white;
  font-size: 20px;
}

.habit-check:hover {
  border-color: #4CAF50;
}
</style>