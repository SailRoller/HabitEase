// 主进程与渲染进程共享的领域类型（唯一来源）
export interface User {
  id: string
  username: string
  createdAt: string
}

export interface Habit {
  id: string
  userId: string
  name: string
  icon: string
  color: string
  createdAt: string
  archived: boolean
  order: number
}

export type CheckinType = 'normal' | 'makeup'

export interface CheckinRecord {
  id: string
  userId: string
  habitId: string
  /** 本地日期，格式 YYYY-MM-DD */
  date: string
  type: CheckinType
  timestamp: string
}

/** 创建习惯时组件只需提供的业务字段 */
export interface HabitPayload {
  name: string
  icon: string
  color: string
}

export interface BackupData {
  version: 1
  exportedAt: string
  users: Array<{
    id: string
    username: string
    createdAt: string
    passwordHash: string
    salt: string
  }>
  habits: Habit[]
  checkinRecords: CheckinRecord[]
}
