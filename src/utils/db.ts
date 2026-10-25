import type { User, Habit, CheckinRecord, CheckinType } from '@/types'

/**
 * 渲染进程数据门面。
 * Electron 环境走 IPC（SQLite，主进程）；纯浏览器 `npm run dev` 时回退到
 * localStorage（仅供开发调试，密码明文存储，不用于打包应用）。
 */

export interface RegisterResult {
  ok: boolean
  error?: 'duplicate' | 'invalid'
}

export interface ImportResult {
  ok: boolean
  error?: string
  userIds?: string[]
}

export interface RememberedCredential {
  username: string
  password: string
}

const isElectron = typeof window !== 'undefined' && !!window.electronAPI

// ---------- 浏览器回退：记住密码直接存 localStorage（仅开发调试用） ----------
const DEV_CRED_KEY = 'habitease_dev_remembered'

// ---------- 浏览器回退实现 ----------

interface DevDB {
  users: Array<User & { password: string }>
  habits: Habit[]
  checkinRecords: CheckinRecord[]
}

const DEV_KEY = 'habitease_dev_db'

function devRead(): DevDB {
  try {
    const raw = localStorage.getItem(DEV_KEY)
    if (raw) {
      const d = JSON.parse(raw)
      if (d && Array.isArray(d.users)) return d as DevDB
    }
  } catch {
    // 损坏数据当作空库
  }
  return { users: [], habits: [], checkinRecords: [] }
}

function devWrite(d: DevDB) {
  localStorage.setItem(DEV_KEY, JSON.stringify(d))
}

export const db = {
  async register(username: string, password: string): Promise<RegisterResult> {
    if (isElectron) return window.electronAPI.register(username, password)
    const name = username.trim()
    if (name.length < 3 || password.length < 6) return { ok: false, error: 'invalid' }
    const d = devRead()
    if (d.users.some(u => u.username === name)) return { ok: false, error: 'duplicate' }
    d.users.push({
      id: crypto.randomUUID(),
      username: name,
      password,
      createdAt: new Date().toISOString()
    })
    devWrite(d)
    return { ok: true }
  },

  async login(username: string, password: string): Promise<User | null> {
    if (isElectron) return window.electronAPI.login(username, password)
    const u = devRead().users.find(x => x.username === username.trim())
    if (!u || u.password !== password) return null
    return { id: u.id, username: u.username, createdAt: u.createdAt }
  },

  async deleteUser(userId: string, password: string): Promise<boolean> {
    if (isElectron) return window.electronAPI.deleteUser(userId, password)
    const d = devRead()
    const u = d.users.find(x => x.id === userId)
    if (!u || u.password !== password) return false
    d.users = d.users.filter(x => x.id !== userId)
    d.habits = d.habits.filter(h => h.userId !== userId)
    d.checkinRecords = d.checkinRecords.filter(r => r.userId !== userId)
    devWrite(d)
    return true
  },

  async saveRemembered(username: string, password: string): Promise<boolean> {
    if (isElectron) return window.electronAPI.saveRemembered(username, password)
    localStorage.setItem(DEV_CRED_KEY, JSON.stringify({ username, password }))
    return true
  },

  async getRemembered(): Promise<RememberedCredential | null> {
    if (isElectron) return window.electronAPI.getRemembered()
    try {
      const raw = localStorage.getItem(DEV_CRED_KEY)
      if (!raw) return null
      const cred = JSON.parse(raw)
      if (typeof cred?.username === 'string' && typeof cred?.password === 'string') return cred
      return null
    } catch {
      return null
    }
  },

  async clearRemembered(): Promise<boolean> {
    if (isElectron) return window.electronAPI.clearRemembered()
    localStorage.removeItem(DEV_CRED_KEY)
    return true
  },

  async getHabits(userId: string): Promise<Habit[]> {
    if (isElectron) return window.electronAPI.getHabits(userId)
    return devRead().habits.filter(h => h.userId === userId)
  },

  async upsertHabit(habit: Habit): Promise<boolean> {
    if (isElectron) return window.electronAPI.upsertHabit(habit)
    const d = devRead()
    const index = d.habits.findIndex(h => h.id === habit.id)
    if (index === -1) d.habits.push(habit)
    else d.habits[index] = habit
    devWrite(d)
    return true
  },

  async deleteHabit(habitId: string): Promise<boolean> {
    if (isElectron) return window.electronAPI.deleteHabit(habitId)
    const d = devRead()
    d.habits = d.habits.filter(h => h.id !== habitId)
    d.checkinRecords = d.checkinRecords.filter(r => r.habitId !== habitId)
    devWrite(d)
    return true
  },

  async getCheckinRecords(userId: string): Promise<CheckinRecord[]> {
    if (isElectron) return window.electronAPI.getCheckinRecords(userId)
    return devRead().checkinRecords.filter(r => r.userId === userId)
  },

  async addCheckin(record: CheckinRecord): Promise<boolean> {
    if (isElectron) return window.electronAPI.addCheckin(record)
    const d = devRead()
    d.checkinRecords = d.checkinRecords.filter(r => !(r.habitId === record.habitId && r.date === record.date))
    d.checkinRecords.push(record)
    devWrite(d)
    return true
  },

  async removeCheckin(habitId: string, date: string): Promise<boolean> {
    if (isElectron) return window.electronAPI.removeCheckin(habitId, date)
    const d = devRead()
    const before = d.checkinRecords.length
    d.checkinRecords = d.checkinRecords.filter(r => !(r.habitId === habitId && r.date === date))
    devWrite(d)
    return d.checkinRecords.length < before
  },

  async exportData(): Promise<{ filePath: string } | null> {
    if (isElectron) return window.electronAPI.exportData()
    return null // 浏览器环境不支持文件导出
  },

  async importData(): Promise<ImportResult> {
    if (isElectron) return window.electronAPI.importData()
    return { ok: false, error: 'unsupported' }
  }
}

export type { CheckinType }
