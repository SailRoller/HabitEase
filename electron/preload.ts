import { contextBridge, ipcRenderer } from 'electron'
import type { User, Habit, CheckinRecord } from '../shared/types'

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

contextBridge.exposeInMainWorld('electronAPI', {
  // 用户
  register: (username: string, password: string): Promise<RegisterResult> =>
    ipcRenderer.invoke('auth:register', username, password),
  login: (username: string, password: string): Promise<User | null> =>
    ipcRenderer.invoke('auth:login', username, password),
  deleteUser: (userId: string, password: string): Promise<boolean> =>
    ipcRenderer.invoke('auth:deleteUser', userId, password),

  // 记住密码（主进程 DPAPI 加密存储）
  saveRemembered: (username: string, password: string): Promise<boolean> =>
    ipcRenderer.invoke('auth:saveRemembered', username, password),
  getRemembered: (): Promise<RememberedCredential | null> =>
    ipcRenderer.invoke('auth:getRemembered'),
  clearRemembered: (): Promise<boolean> => ipcRenderer.invoke('auth:clearRemembered'),

  // 习惯（细粒度）
  getHabits: (userId: string): Promise<Habit[]> => ipcRenderer.invoke('data:getHabits', userId),
  upsertHabit: (habit: Habit): Promise<boolean> => ipcRenderer.invoke('data:upsertHabit', habit),
  deleteHabit: (habitId: string): Promise<boolean> => ipcRenderer.invoke('data:deleteHabit', habitId),

  // 打卡记录（细粒度）
  getCheckinRecords: (userId: string): Promise<CheckinRecord[]> =>
    ipcRenderer.invoke('data:getCheckinRecords', userId),
  addCheckin: (record: CheckinRecord): Promise<boolean> => ipcRenderer.invoke('data:addCheckin', record),
  removeCheckin: (habitId: string, date: string): Promise<boolean> =>
    ipcRenderer.invoke('data:removeCheckin', habitId, date),

  // 备份
  exportData: (): Promise<{ filePath: string } | null> => ipcRenderer.invoke('data:export'),
  importData: (): Promise<ImportResult> => ipcRenderer.invoke('data:import')
})
