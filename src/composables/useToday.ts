import { ref } from 'vue'
import { todayStr } from '@/utils/date'

/**
 * 全局共享的「今天」。
 * 应用常驻不关时，模块级常量 `const today = new Date()...` 跨天后不会更新，
 * 打卡会记到昨天。这里用共享 ref 定期校验并在跨天时自动刷新。
 */
const today = ref(todayStr())
let started = false

function refresh() {
  const t = todayStr()
  if (t !== today.value) today.value = t
}

export function useToday() {
  if (!started && typeof window !== 'undefined') {
    started = true
    setInterval(refresh, 30_000)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') refresh()
    })
  }
  return today
}
