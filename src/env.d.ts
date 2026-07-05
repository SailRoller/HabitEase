import type { User, Habit, CheckinRecord } from './types'

interface ElectronAPI {
  // 用户相关
  getUsers: () => Promise<User[]>
  getUserByUsername: (username: string) => Promise<User | null>
  addUser: (user: User) => Promise<boolean>
  deleteUser: (userId: string) => Promise<boolean>
  
  // 习惯相关
  getHabits: (userId?: string) => Promise<Habit[]>
  setHabits: (userId: string, habits: Habit[]) => Promise<boolean>
  
  // 打卡记录相关
  getCheckinRecords: (userId?: string) => Promise<CheckinRecord[]>
  setCheckinRecords: (userId: string, records: CheckinRecord[]) => Promise<boolean>
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}

export {}
