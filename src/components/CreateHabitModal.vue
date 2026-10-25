<template>
  <div v-if="visible" class="modal-overlay" @click.self="handleClose">
    <div class="modal-content">
      <div class="modal-header">
        <h2>{{ editMode ? '编辑习惯' : '创建习惯' }}</h2>
        <button class="close-btn" @click="handleClose">×</button>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label>习惯名称</label>
          <input v-model="form.name" type="text" placeholder="例如：每天阅读30分钟" maxlength="50" @input="nameError = ''" />
          <div v-if="nameError" class="name-error">{{ nameError }}</div>
        </div>
        <div class="form-group">
          <label>图标</label>
          <div class="icon-picker">
            <button 
              v-for="icon in iconOptions" 
              :key="icon"
              class="icon-option"
              :class="{ selected: form.icon === icon }"
              @click="form.icon = icon"
            >
              {{ icon }}
            </button>
          </div>
        </div>
        <div class="form-group">
          <label>主题色</label>
          <div class="color-picker">
            <button 
              v-for="color in colorOptions" 
              :key="color"
              class="color-option"
              :class="{ selected: form.color === color }"
              :style="{ backgroundColor: color }"
              @click="form.color = color"
            />
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" @click="handleClose">取消</button>
        <button class="btn btn-primary" @click="handleSave">保存</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import type { Habit, HabitPayload } from '@/types'

interface Props {
  visible: boolean
  habit?: Habit
}

const props = defineProps<Props>()
const emit = defineEmits<{
  (e: 'close'): void
  (e: 'save', habit: HabitPayload & { id?: string }): void
}>()

const editMode = ref(false)
const form = ref({
  name: '',
  icon: '📖',
  color: '#4CAF50'
})
const nameError = ref('')

const iconOptions = ['📖', '🏃', '💧', '🧘', '✍️', '🎨', '🎯', '💪', '☕', '📝']
const colorOptions = ['#4CAF50', '#2196F3', '#9C27B0', '#FF9800', '#F44336', '#00BCD4']

watch(
  () => props.visible,
  val => {
    if (val && props.habit) {
      editMode.value = true
      form.value = {
        name: props.habit.name,
        icon: props.habit.icon,
        color: props.habit.color
      }
    } else if (val) {
      editMode.value = false
      form.value = {
        name: '',
        icon: '📖',
        color: '#4CAF50'
      }
    }
    nameError.value = ''
  }
)

const handleClose = () => {
  emit('close')
}

const handleSave = () => {
  const name = form.value.name.trim()
  if (!name) {
    nameError.value = '请输入习惯名称'
    return
  }
  emit('save', {
    name,
    icon: form.value.icon,
    color: form.value.color,
    id: props.habit?.id
  })
}
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  background: white;
  border-radius: 16px;
  width: 90%;
  max-width: 480px;
  max-height: 90vh;
  overflow: auto;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24px;
  border-bottom: 1px solid #eee;
}

.modal-header h2 {
  margin: 0;
  font-size: 20px;
}

.close-btn {
  width: 36px;
  height: 36px;
  border: none;
  background: #f5f5f5;
  border-radius: 50%;
  font-size: 24px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-body {
  padding: 24px;
}

.form-group {
  margin-bottom: 24px;
}

.form-group label {
  display: block;
  margin-bottom: 8px;
  font-weight: 600;
  color: #333;
}

.form-group input {
  width: 100%;
  padding: 12px;
  border: 2px solid #eee;
  border-radius: 8px;
  font-size: 16px;
  transition: border-color 0.2s;
}

.form-group input:focus {
  outline: none;
  border-color: #4CAF50;
}

.name-error {
  margin-top: 6px;
  font-size: 13px;
  color: #c62828;
}

.icon-picker, .color-picker {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.icon-option {
  width: 48px;
  height: 48px;
  border: 2px solid #eee;
  border-radius: 12px;
  font-size: 24px;
  cursor: pointer;
  background: white;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.icon-option:hover, .icon-option.selected {
  border-color: #4CAF50;
  background: #f0fff4;
}

.color-option {
  width: 48px;
  height: 48px;
  border: 3px solid transparent;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;
}

.color-option:hover, .color-option.selected {
  border-color: #333;
  transform: scale(1.1);
}

.modal-footer {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
  padding: 24px;
  border-top: 1px solid #eee;
}

.btn {
  padding: 12px 24px;
  border-radius: 8px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  border: none;
  transition: all 0.2s;
}

.btn-secondary {
  background: #f5f5f5;
  color: #666;
}

.btn-secondary:hover {
  background: #e0e0e0;
}

.btn-primary {
  background: #4CAF50;
  color: white;
}

.btn-primary:hover {
  background: #45a049;
}
</style>