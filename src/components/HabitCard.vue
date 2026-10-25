<template>
  <div class="habit-card" @click="handleClick">
    <div class="habit-icon" :style="{ backgroundColor: habit.color }">
      {{ habit.icon }}
    </div>
    <div class="habit-info">
      <h3 class="habit-name">{{ habit.name }}</h3>
      <div class="habit-streak">
        <span>🔥 {{ streak }}天连续</span>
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
import { useToday } from '@/composables/useToday'
import { currentStreak } from '@/utils/stats'

interface Props {
  habit: Habit
}

const props = defineProps<Props>()
const emit = defineEmits<{
  (e: 'click', habit: Habit): void
}>()

const habitStore = useHabitStore()
const today = useToday()

const isChecked = computed(() => habitStore.hasCheckin(props.habit.id, today.value))

// 基于索引的日期集合，统计计算 O(streak)
const dates = computed(() => habitStore.getCheckinDateSet(props.habit.id))
const streak = computed(() => currentStreak(dates.value, today.value))

const toggleCheckin = async () => {
  if (isChecked.value) {
    await habitStore.removeCheckin(props.habit.id, today.value)
  } else {
    await habitStore.addCheckin(props.habit.id, today.value, 'normal')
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
  flex-shrink: 0;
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
  flex-shrink: 0;
}

.habit-check.checked {
  background: #4caf50;
  border-color: #4caf50;
  color: white;
  font-size: 20px;
}

.habit-check:hover {
  border-color: #4caf50;
}
</style>
