import type { User, Habit, CheckinRecord } from '../shared/types'
import type { RegisterResult, ImportResult, RememberedCredential } from './utils/db'

declare global {
  interface Window {
    electronAPI: {
      // 用户
      register: (username: string, password: string) => Promise<RegisterResult>
      login: (username: string, password: string) => Promise<User | null>
      deleteUser: (userId: string, password: string) => Promise<boolean>

      // 记住密码
      saveRemembered: (username: string, password: string) => Promise<boolean>
      getRemembered: () => Promise<RememberedCredential | null>
      clearRemembered: () => Promise<boolean>

      // 习惯
      getHabits: (userId: string) => Promise<Habit[]>
      upsertHabit: (habit: Habit) => Promise<boolean>
      deleteHabit: (habitId: string) => Promise<boolean>

      // 打卡记录
      getCheckinRecords: (userId: string) => Promise<CheckinRecord[]>
      addCheckin: (record: CheckinRecord) => Promise<boolean>
      removeCheckin: (habitId: string, date: string) => Promise<boolean>

      // 备份
      exportData: () => Promise<{ filePath: string } | null>
      importData: () => Promise<ImportResult>
    }
  }
}

export {}
