<template>
  <transition name="modal-fade">
    <div v-if="visible" class="modal-overlay" @click.self="handleClose">
      <div class="modal-container">
        <div class="modal-header">
          <span class="warning-icon">⚠️</span>
          <h2>注销账号</h2>
        </div>

        <div class="modal-body">
          <div class="warning-box">
            <p class="warning-title">此操作不可恢复！</p>
            <p class="warning-text">
              注销后，你的账号、所有习惯和打卡记录将被永久删除，无法恢复。
            </p>
          </div>

          <div class="form-group">
            <label class="form-label">请输入密码以确认身份</label>
            <div class="input-wrapper">
              <span class="input-icon">🔒</span>
              <input
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                placeholder="请输入密码"
                class="form-input"
                :disabled="loading"
                @keyup.enter="handleConfirm"
              />
              <button
                type="button"
                class="toggle-password"
                @click="showPassword = !showPassword"
              >
                {{ showPassword ? '👁️' : '👁️‍🗨️' }}
              </button>
            </div>
          </div>

          <div v-if="error" class="error-message">
            {{ error }}
          </div>

          <label class="confirm-check">
            <input
              v-model="confirmed"
              type="checkbox"
              :disabled="loading"
            />
            <span>我已了解注销后果，确认删除所有数据</span>
          </label>
        </div>

        <div class="modal-footer">
          <button class="btn-cancel" @click="handleClose" :disabled="loading">
            取消
          </button>
          <button
            class="btn-confirm"
            :disabled="loading || !password || !confirmed"
            @click="handleConfirm"
          >
            <span v-if="loading" class="loading-spinner"></span>
            <span v-else>确认注销</span>
          </button>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useHabitStore } from '../stores/habit'

const props = defineProps<{
  visible: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'deleted'): void
}>()

const authStore = useAuthStore()
const habitStore = useHabitStore()

const password = ref('')
const showPassword = ref(false)
const confirmed = ref(false)
const loading = ref(false)
const error = ref('')

// 弹窗打开时重置状态
watch(() => props.visible, (val) => {
  if (val) {
    password.value = ''
    showPassword.value = false
    confirmed.value = false
    loading.value = false
    error.value = ''
  }
})

const handleClose = () => {
  if (loading.value) return
  emit('close')
}

const handleConfirm = async () => {
  if (!password.value) {
    error.value = '请输入密码'
    return
  }
  if (!confirmed.value) {
    error.value = '请勾选确认'
    return
  }

  loading.value = true
  error.value = ''

  const success = await authStore.deleteAccount(password.value)

  if (success) {
    // 清空习惯数据（store 的 watch 会在 user 变 null 时自动清空，但显式调用更稳妥）
    habitStore.habits = []
    habitStore.checkinRecords = []
    loading.value = false
    emit('deleted')
  } else {
    loading.value = false
    error.value = '密码错误，请重新输入'
  }
}
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 24px;
}

.modal-container {
  background: white;
  border-radius: 20px;
  width: 100%;
  max-width: 440px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
  overflow: hidden;
}

.modal-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 24px 28px 0;
}

.warning-icon {
  font-size: 28px;
}

.modal-header h2 {
  font-size: 20px;
  font-weight: 700;
  color: #1a1a1a;
  margin: 0;
}

.modal-body {
  padding: 20px 28px;
}

.warning-box {
  background: #fff3e0;
  border: 1px solid #ffe0b2;
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 20px;
}

.warning-title {
  font-size: 15px;
  font-weight: 700;
  color: #e65100;
  margin-bottom: 6px;
}

.warning-text {
  font-size: 14px;
  color: #bf360c;
  line-height: 1.5;
}

.form-group {
  margin-bottom: 16px;
}

.form-label {
  display: block;
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin-bottom: 8px;
}

.input-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}

.input-icon {
  position: absolute;
  left: 14px;
  font-size: 18px;
}

.form-input {
  width: 100%;
  padding: 14px 44px;
  border: 2px solid #eee;
  border-radius: 10px;
  font-size: 15px;
  transition: all 0.2s;
}

.form-input:focus {
  outline: none;
  border-color: #e53935;
  box-shadow: 0 0 0 4px rgba(229, 57, 53, 0.1);
}

.form-input:disabled {
  background: #f5f5f5;
  cursor: not-allowed;
}

.toggle-password {
  position: absolute;
  right: 14px;
  background: none;
  border: none;
  font-size: 18px;
  cursor: pointer;
  padding: 4px;
}

.error-message {
  margin-bottom: 16px;
  padding: 10px 14px;
  background: #ffebee;
  color: #c62828;
  border-radius: 8px;
  font-size: 14px;
  text-align: center;
}

.confirm-check {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 14px;
  color: #666;
  cursor: pointer;
  user-select: none;
}

.confirm-check input {
  width: 18px;
  height: 18px;
  margin-top: 1px;
  cursor: pointer;
  flex-shrink: 0;
}

.modal-footer {
  display: flex;
  gap: 12px;
  padding: 0 28px 24px;
}

.btn-cancel,
.btn-confirm {
  flex: 1;
  padding: 14px;
  border: none;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.btn-cancel {
  background: #f5f7fa;
  color: #666;
}

.btn-cancel:hover:not(:disabled) {
  background: #e8eaed;
}

.btn-confirm {
  background: linear-gradient(135deg, #e53935 0%, #c62828 100%);
  color: white;
}

.btn-confirm:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 6px 18px rgba(229, 57, 53, 0.35);
}

.btn-confirm:disabled,
.btn-cancel:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.loading-spinner {
  width: 18px;
  height: 18px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: white;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.2s;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>
