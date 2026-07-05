export interface User {
  id: string
  username: string
  password: string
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

export interface CheckinRecord {
  id: string
  userId: string
  habitId: string
  date: string
  type: 'normal' | 'makeup'
  timestamp: string
}

export interface HabitStats {
  habitId: string
  totalDays: number
  currentStreak: number
  maxStreak: number
  monthlyRate: number
}
