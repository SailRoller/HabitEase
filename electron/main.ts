import { app, BrowserWindow, ipcMain } from 'electron'
import * as path from 'path'
import Store from 'electron-store'
import type { User, Habit, CheckinRecord } from './types'

interface Database {
  users: User[]
  habits: Habit[]
  checkinRecords: CheckinRecord[]
}

const defaultData: Database = {
  users: [],
  habits: [],
  checkinRecords: []
}

// 初始化 electron-store
const store = new Store({
  defaults: defaultData,
  name: 'habitease'
})

console.log('====================================')
console.log('Electron Store 数据位置:', store.path)
console.log('当前存储的数据:', store.store)
console.log('====================================')

let mainWindow: BrowserWindow | null = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    icon: path.join(__dirname, '../build/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  })

  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:3001')
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

// 用户相关 IPC
ipcMain.handle('db:getUsers', () => {
  const users = store.get('users') || []
  console.log('[db:getUsers] 返回用户列表:', users)
  return users
})

ipcMain.handle('db:getUserByUsername', (_event, username: string) => {
  const users = store.get('users') || []
  const user = users.find((u: User) => u.username === username) || null
  console.log('[db:getUserByUsername] 查找用户:', username, '找到:', user)
  return user
})

ipcMain.handle('db:addUser', (_event, user: User) => {
  console.log('[db:addUser] 添加用户:', user)
  const users = store.get('users') || []
  users.push(user)
  store.set('users', users)
  console.log('[db:addUser] 保存后的用户列表:', store.get('users'))
  return true
})

// 删除用户及其所有数据
ipcMain.handle('db:deleteUser', (_event, userId: string) => {
  console.log('[db:deleteUser] 删除用户:', userId)
  const users = store.get('users') || []
  const habits = store.get('habits') || []
  const records = store.get('checkinRecords') || []

  store.set('users', users.filter((u: User) => u.id !== userId))
  store.set('habits', habits.filter((h: Habit) => h.userId !== userId))
  store.set('checkinRecords', records.filter((r: CheckinRecord) => r.userId !== userId))

  console.log('[db:deleteUser] 删除完成，剩余用户数:', (store.get('users') || []).length)
  return true
})

// 习惯相关 IPC
ipcMain.handle('db:getHabits', (_event, userId?: string) => {
  const habits = store.get('habits') || []
  const filtered = userId ? habits.filter((h: Habit) => h.userId === userId) : habits
  console.log('[db:getHabits] 用户ID:', userId, '返回习惯:', filtered)
  return filtered
})

ipcMain.handle('db:setHabits', (_event, userId: string, habits: Habit[]) => {
  console.log('[db:setHabits] 保存用户', userId, '的习惯:', habits)
  const allHabits = store.get('habits') || []
  const otherHabits = allHabits.filter((h: Habit) => h.userId !== userId)
  const newHabits = [...otherHabits, ...habits]
  store.set('habits', newHabits)
  console.log('[db:setHabits] 保存后的所有习惯:', store.get('habits'))
  return true
})

// 打卡记录相关 IPC
ipcMain.handle('db:getCheckinRecords', (_event, userId?: string) => {
  const records = store.get('checkinRecords') || []
  const filtered = userId ? records.filter((r: CheckinRecord) => r.userId === userId) : records
  console.log('[db:getCheckinRecords] 用户ID:', userId, '返回记录:', filtered)
  return filtered
})

ipcMain.handle('db:setCheckinRecords', (_event, userId: string, records: CheckinRecord[]) => {
  console.log('[db:setCheckinRecords] 保存用户', userId, '的打卡记录:', records)
  const allRecords = store.get('checkinRecords') || []
  const otherRecords = allRecords.filter((r: CheckinRecord) => r.userId !== userId)
  const newRecords = [...otherRecords, ...records]
  store.set('checkinRecords', newRecords)
  console.log('[db:setCheckinRecords] 保存后的所有记录:', store.get('checkinRecords'))
  return true
})

app.on('ready', createWindow)

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow()
  }
})
