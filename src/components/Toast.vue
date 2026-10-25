<template>
  <div class="toast-stack" aria-live="polite">
    <transition-group name="toast">
      <div v-for="t in toasts" :key="t.id" class="toast" :class="t.type">
        <span class="toast-icon">{{ t.type === 'success' ? '✓' : '⚠' }}</span>
        <span>{{ t.message }}</span>
      </div>
    </transition-group>
  </div>
</template>

<script setup lang="ts">
import { useToasts } from '@/utils/toast'

const toasts = useToasts()
</script>

<style scoped>
.toast-stack {
  position: fixed;
  top: 20px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  gap: 10px;
  z-index: 3000;
  pointer-events: none;
}

.toast {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 20px;
  border-radius: 12px;
  background: white;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.16);
  font-size: 14px;
  font-weight: 600;
}

.toast.success {
  color: #2e7d32;
}

.toast.error {
  color: #c62828;
}

.toast-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  color: white;
  font-size: 13px;
  flex-shrink: 0;
}

.toast.success .toast-icon {
  background: #4caf50;
}

.toast.error .toast-icon {
  background: #e53935;
}

.toast-enter-active,
.toast-leave-active {
  transition: all 0.25s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}
</style>
