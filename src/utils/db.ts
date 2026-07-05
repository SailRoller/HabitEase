import type { User, Habit, CheckinRecord } from '../types'

// 检测是否在 Electron 环境中
const isElectron = typeof window !== 'undefined' && window.electronAPI

// 浏览器回退存储 (用于开发模式)
const browserStorage = {
  getData: () => {
    try {
      const data = localStorage.getItem('habitease_db')
      return data ? JSON.parse(data) : { users: [], habits: [], checkinRecords: [] }
    } catch (e) {
      return { users: [], habits: [], checkinRecords: [] }
    }
  },
  setData: (data: any) => {
    try {
      localStorage.setItem('habitease_db', JSON.stringify(data))
    } catch (e) {
      console.error('Failed to save to localStorage:', e)
    }
  }
}

export class Database {
  async init() {
    // 数据库初始化
  }

  // 用户相关
  async getUsers(): Promise<User[]> {
    if (isElectron) {
      return window.electronAPI.getUsers()
    }
    return browserStorage.getData().users
  }

  async getUserByUsername(username: string): Promise<User | null> {
    if (isElectron) {
      return window.electronAPI.getUserByUsername(username)
    }
    const users = browserStorage.getData().users
    return users.find((u: User) => u.username === username) || null
  }

  async addUser(user: User): Promise<void> {
    if (isElectron) {
      await window.electronAPI.addUser(user)
    } else {
      const data = browserStorage.getData()
      data.users.push(user)
      browserStorage.setData(data)
    }
  }

  async deleteUser(userId: string): Promise<void> {
    if (isElectron) {
      await window.electronAPI.deleteUser(userId)
    } else {
      const data = browserStorage.getData()
      data.users = data.users.filter((u: User) => u.id !== userId)
      data.habits = data.habits.filter((h: Habit) => h.userId !== userId)
      data.checkinRecords = data.checkinRecords.filter((r: CheckinRecord) => r.userId !== userId)
      browserStorage.setData(data)
    }
  }

  // 习惯相关
  async getHabits(userId?: string): Promise<Habit[]> {
    console.log('[db:getHabits] 前端调用，用户ID:', userId)
    if (isElectron) {
      const result = await window.electronAPI.getHabits(userId)
      console.log('[db:getHabits] 从 Electron 获取到:', result)
      return result
    }
    const habits = browserStorage.getData().habits
    if (!userId) return habits
    return habits.filter((h: Habit) => h.userId === userId)
  }

  async setHabits(userId: string, habits: Habit[]): Promise<void> {
    console.log('[db:setHabits] 前端调用，用户ID:', userId, '保存习惯:', habits)
    if (isElectron) {
      // 确保我们传的是纯对象，不是 Proxy
      const plainHabits = JSON.parse(JSON.stringify(habits))
      await window.electronAPI.setHabits(userId, plainHabits)
      console.log('[db:setHabits] Electron 保存成功')
    } else {
      const data = browserStorage.getData()
      const otherHabits = data.habits.filter((h: Habit) => h.userId !== userId)
      data.habits = [...otherHabits, ...habits]
      browserStorage.setData(data)
    }
  }

  // 打卡记录相关
  async getCheckinRecords(userId?: string): Promise<CheckinRecord[]> {
    if (isElectron) {
      return window.electronAPI.getCheckinRecords(userId)
    }
    const records = browserStorage.getData().checkinRecords
    if (!userId) return records
    return records.filter((r: CheckinRecord) => r.userId === userId)
  }

  async setCheckinRecords(userId: string, records: CheckinRecord[]): Promise<void> {
    if (isElectron) {
      // 确保我们传的是纯对象，不是 Proxy
      const plainRecords = JSON.parse(JSON.stringify(records))
      await window.electronAPI.setCheckinRecords(userId, plainRecords)
    } else {
      const data = browserStorage.getData()
      const otherRecords = data.checkinRecords.filter((r: CheckinRecord) => r.userId !== userId)
      data.checkinRecords = [...otherRecords, ...records]
      browserStorage.setData(data)
    }
  }
}

export const db = new Database()
