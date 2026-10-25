import { app, BrowserWindow, dialog, ipcMain, Menu, safeStorage, shell } from 'electron'
import * as path from 'path'
import * as fs from 'fs'
import {
  initDatabase,
  closeDatabase,
  registerUser,
  verifyLogin,
  deleteUser,
  getHabits,
  upsertHabit,
  deleteHabitCascade,
  getCheckinRecords,
  addCheckin,
  removeCheckin,
  exportAll,
  replaceAll
} from './db'
import type { Habit, CheckinRecord } from '../shared/types'

// 详细日志用 HABITEASE_VERBOSE=1 开启，默认静默（旧版每次操作打印全量数据，
// 是开发模式卡顿的主因之一，也存在数据泄露面）
const verbose = process.env.HABITEASE_VERBOSE === '1'
function log(...args: unknown[]) {
  if (verbose) console.log('[main]', ...args)
}

let mainWindow: BrowserWindow | null = null

// 去掉顶部 File/Edit/View 默认菜单栏（独立小工具应用不需要）
Menu.setApplicationMenu(null)

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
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
    // 编译输出位于 dist-electron/electron/，dist 目录在项目根
    mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'))
  }

  // 禁止在应用内打开新窗口；http(s) 链接交给系统浏览器
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const protocol = new URL(url).protocol
      if (protocol === 'http:' || protocol === 'https:') shell.openExternal(url)
    } catch {
      // 非法 URL 直接拒绝
    }
    return { action: 'deny' }
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

// ---------- 单实例锁：双开会同时写同一个数据库文件，必须阻止 ----------
const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(() => {
    initDatabase(app.getPath('userData'))
    createWindow()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })

  app.on('will-quit', () => {
    closeDatabase()
  })
}

// ---------- IPC：细粒度数据操作（不再全量读写） ----------

ipcMain.handle('auth:register', (_e, username: unknown, password: unknown) => {
  if (typeof username !== 'string' || typeof password !== 'string') return { ok: false, error: 'invalid' }
  const name = username.trim()
  if (name.length < 3 || name.length > 30) return { ok: false, error: 'invalid' }
  if (password.length < 6 || password.length > 100) return { ok: false, error: 'invalid' }
  const result = registerUser(name, password)
  log('register', name, result.ok)
  return result
})

ipcMain.handle('auth:login', (_e, username: unknown, password: unknown) => {
  if (typeof username !== 'string' || typeof password !== 'string') return null
  const user = verifyLogin(username.trim(), password)
  log('login', username, user ? 'ok' : 'failed')
  return user
})

ipcMain.handle('auth:deleteUser', (_e, userId: unknown, password: unknown) => {
  if (typeof userId !== 'string' || typeof password !== 'string') return false
  return deleteUser(userId, password)
})

// ---------- 记住密码（safeStorage / Windows DPAPI 加密，不落明文） ----------

function rememberedCredentialPath(): string {
  return path.join(app.getPath('userData'), 'remembered-credential.json')
}

ipcMain.handle('auth:saveRemembered', (_e, username: unknown, password: unknown) => {
  if (typeof username !== 'string' || typeof password !== 'string') return false
  try {
    if (!safeStorage.isEncryptionAvailable()) return false
    fs.writeFileSync(
      rememberedCredentialPath(),
      JSON.stringify({
        username,
        password: safeStorage.encryptString(password).toString('base64')
      }),
      'utf-8'
    )
    return true
  } catch (e) {
    console.error('[main] 保存记住的密码失败:', e)
    return false
  }
})

ipcMain.handle('auth:getRemembered', () => {
  try {
    const file = rememberedCredentialPath()
    if (!fs.existsSync(file)) return null
    const data = JSON.parse(fs.readFileSync(file, 'utf-8')) as {
      username?: string
      password?: string
    }
    if (typeof data.username !== 'string' || typeof data.password !== 'string') return null
    if (!safeStorage.isEncryptionAvailable()) return null
    return {
      username: data.username,
      password: safeStorage.decryptString(Buffer.from(data.password, 'base64'))
    }
  } catch {
    // 解密失败（如系统凭据变化）视同没有记住的密码
    return null
  }
})

ipcMain.handle('auth:clearRemembered', () => {
  try {
    const file = rememberedCredentialPath()
    if (fs.existsSync(file)) fs.rmSync(file)
    return true
  } catch {
    return false
  }
})

ipcMain.handle('data:getHabits', (_e, userId: unknown) => {
  if (typeof userId !== 'string') return []
  return getHabits(userId)
})

ipcMain.handle('data:upsertHabit', (_e, habit: unknown) => {
  const h = habit as Habit
  if (!upsertHabit(h)) return false
  log('upsertHabit', h?.id)
  return true
})

ipcMain.handle('data:deleteHabit', (_e, habitId: unknown) => {
  if (typeof habitId !== 'string') return false
  return deleteHabitCascade(habitId)
})

ipcMain.handle('data:getCheckinRecords', (_e, userId: unknown) => {
  if (typeof userId !== 'string') return []
  return getCheckinRecords(userId)
})

ipcMain.handle('data:addCheckin', (_e, record: unknown) => {
  const r = record as CheckinRecord
  if (!addCheckin(r)) return false
  log('addCheckin', r?.habitId, r?.date)
  return true
})

ipcMain.handle('data:removeCheckin', (_e, habitId: unknown, date: unknown) => {
  if (typeof habitId !== 'string' || typeof date !== 'string') return false
  return removeCheckin(habitId, date)
})

ipcMain.handle('data:export', async () => {
  const now = new Date()
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`
  const { canceled, filePath } = await dialog.showSaveDialog({
    title: '导出 HabitEase 备份',
    defaultPath: `habitease-backup-${stamp}.json`,
    filters: [{ name: 'JSON 备份', extensions: ['json'] }]
  })
  if (canceled || !filePath) return null
  try {
    fs.writeFileSync(filePath, JSON.stringify(exportAll(), null, 2), 'utf-8')
    return { filePath }
  } catch (e) {
    console.error('[main] 导出失败:', e)
    return null
  }
})

ipcMain.handle('data:import', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: '导入 HabitEase 备份（将覆盖当前全部数据）',
    filters: [{ name: 'JSON 备份', extensions: ['json'] }],
    properties: ['openFile']
  })
  if (canceled || filePaths.length === 0) return { ok: false, error: 'cancelled' }
  try {
    const parsed = JSON.parse(fs.readFileSync(filePaths[0], 'utf-8'))
    return replaceAll(parsed)
  } catch {
    return { ok: false, error: 'invalid' }
  }
})
