import { contextBridge, ipcRenderer } from 'electron'
import type { User, Habit, CheckinRecord } from './types'

contextBridge.exposeInMainWorld('electronAPI', {
  // 用户相关
  getUsers: () => ipcRenderer.invoke('db:getUsers'),
  getUserByUsername: (username: string) => ipcRenderer.invoke('db:getUserByUsername', username),
  addUser: (user: User) => ipcRenderer.invoke('db:addUser', user),
  deleteUser: (userId: string) => ipcRenderer.invoke('db:deleteUser', userId),

  // 习惯相关
  getHabits: (userId?: string) => ipcRenderer.invoke('db:getHabits', userId),
  setHabits: (userId: string, habits: Habit[]) => ipcRenderer.invoke('db:setHabits', userId, habits),
  
  // 打卡记录相关
  getCheckinRecords: (userId?: string) => ipcRenderer.invoke('db:getCheckinRecords', userId),
  setCheckinRecords: (userId: string, records: CheckinRecord[]) => ipcRenderer.invoke('db:setCheckinRecords', userId, records),
})
