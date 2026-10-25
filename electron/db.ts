import { DatabaseSync } from 'node:sqlite'
import type { StatementSync } from 'node:sqlite'
import * as crypto from 'crypto'
import * as fs from 'fs'
import * as path from 'path'
import type { User, Habit, CheckinRecord, CheckinType, BackupData } from '../shared/types'

/**
 * SQLite 数据层（主进程）。
 * - WAL 模式：写操作崩溃安全，读写不互相阻塞
 * - checkin_records 上 UNIQUE(habit_id, date)：同一习惯一天最多一条记录
 * - 旧版 electron-store 的 habitease.json 会在首次启动时自动迁移并改名备份
 */

let db: DatabaseSync | null = null

// ---------- 密码（scrypt + 随机盐，绝不落明文） ----------

function hashPassword(password: string): { hash: string; salt: string } {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(password, salt, 64).toString('hex')
  return { hash, salt }
}

function verifyPassword(password: string, hash: string, salt: string): boolean {
  const candidate = crypto.scryptSync(password, salt, 64)
  const expected = Buffer.from(hash, 'hex')
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected)
}

// ---------- 行 <-> 对象映射 ----------

interface UserRow {
  id: string
  username: string
  password_hash: string
  salt: string
  created_at: string
}

interface HabitRow {
  id: string
  user_id: string
  name: string
  icon: string
  color: string
  created_at: string
  archived: number
  sort_order: number
}

interface RecordRow {
  id: string
  user_id: string
  habit_id: string
  date: string
  type: string
  timestamp: string
}

/** node:sqlite 的 .all() 返回宽泛的 Record 类型，这里统一收敛成具体行类型 */
function allRows<T>(stmt: StatementSync, ...params: (string | number | null)[]): T[] {
  return stmt.all(...params) as unknown as T[]
}

function habitFromRow(r: HabitRow): Habit {
  return {
    id: r.id,
    userId: r.user_id,
    name: r.name,
    icon: r.icon,
    color: r.color,
    createdAt: r.created_at,
    archived: !!r.archived,
    order: r.sort_order
  }
}

function recordFromRow(r: RecordRow): CheckinRecord {
  return {
    id: r.id,
    userId: r.user_id,
    habitId: r.habit_id,
    date: r.date,
    type: (r.type === 'makeup' ? 'makeup' : 'normal') as CheckinType,
    timestamp: r.timestamp
  }
}

// ---------- 输入校验（IPC 边界不信任渲染进程） ----------

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export function isValidHabit(v: unknown): v is Habit {
  const h = v as Habit
  return (
    !!h &&
    typeof h.id === 'string' && h.id.length > 0 &&
    typeof h.userId === 'string' && h.userId.length > 0 &&
    typeof h.name === 'string' && h.name.trim().length > 0 && h.name.length <= 100 &&
    typeof h.icon === 'string' &&
    typeof h.color === 'string' &&
    typeof h.createdAt === 'string' &&
    typeof h.archived === 'boolean' &&
    typeof h.order === 'number' && Number.isFinite(h.order)
  )
}

export function isValidCheckin(v: unknown): v is CheckinRecord {
  const r = v as CheckinRecord
  return (
    !!r &&
    typeof r.id === 'string' && r.id.length > 0 &&
    typeof r.userId === 'string' && r.userId.length > 0 &&
    typeof r.habitId === 'string' && r.habitId.length > 0 &&
    typeof r.date === 'string' && DATE_RE.test(r.date) &&
    (r.type === 'normal' || r.type === 'makeup') &&
    typeof r.timestamp === 'string'
  )
}

// ---------- 初始化与迁移 ----------

export function initDatabase(userDataPath: string): void {
  if (db) return
  db = new DatabaseSync(path.join(userDataPath, 'habitease.db'))
  db.exec('PRAGMA journal_mode = WAL;')
  db.exec('PRAGMA foreign_keys = ON;')
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS habits (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      created_at TEXT NOT NULL,
      archived INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS checkin_records (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      habit_id TEXT NOT NULL,
      date TEXT NOT NULL,
      type TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      UNIQUE (habit_id, date)
    );
    CREATE INDEX IF NOT EXISTS idx_habits_user ON habits(user_id);
    CREATE INDEX IF NOT EXISTS idx_records_user ON checkin_records(user_id);
  `)
  migrateLegacyStore(userDataPath)
}

export function closeDatabase(): void {
  if (db) {
    db.close()
    db = null
  }
}

/**
 * 迁移旧版 electron-store 数据文件（userData/habitease.json）。
 * 仅当数据库中还没有任何用户时执行，避免重复导入；
 * 迁移完成后将旧文件改名为 habitease.json.migrated 保留备份。
 */
function migrateLegacyStore(userDataPath: string): void {
  const legacyPath = path.join(userDataPath, 'habitease.json')
  if (!fs.existsSync(legacyPath)) return
  try {
    const raw = JSON.parse(fs.readFileSync(legacyPath, 'utf-8')) as {
      users?: Array<{ id?: string; username?: string; password?: string; createdAt?: string }>
      habits?: unknown[]
      checkinRecords?: unknown[]
    }
    const count = (
      db!.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }
    ).c

    if (count === 0 && Array.isArray(raw.users)) {
      db!.exec('BEGIN')
      try {
        for (const u of raw.users) {
          if (typeof u?.id !== 'string' || typeof u?.username !== 'string' || typeof u?.password !== 'string') continue
          const { hash, salt } = hashPassword(u.password)
          db!
            .prepare('INSERT OR REPLACE INTO users (id, username, password_hash, salt, created_at) VALUES (?, ?, ?, ?, ?)')
            .run(u.id, u.username, hash, salt, typeof u.createdAt === 'string' ? u.createdAt : new Date().toISOString())
        }
        for (const h of raw.habits ?? []) {
          if (isValidHabit(h)) insertHabit(h)
        }
        for (const r of raw.checkinRecords ?? []) {
          if (isValidCheckin(r)) {
            db!
              .prepare('INSERT OR REPLACE INTO checkin_records (id, user_id, habit_id, date, type, timestamp) VALUES (?, ?, ?, ?, ?, ?)')
              .run(r.id, r.userId, r.habitId, r.date, r.type, r.timestamp)
          }
        }
        db!.exec('COMMIT')
        console.log('[db] 旧版 JSON 数据已迁移到 SQLite')
      } catch (e) {
        db!.exec('ROLLBACK')
        throw e
      }
    }
    fs.renameSync(legacyPath, legacyPath + '.migrated')
  } catch (e) {
    console.error('[db] 旧数据迁移失败（不影响继续使用新数据库）:', e)
  }
}

// ---------- 用户 ----------

export function registerUser(username: string, password: string): { ok: boolean; error?: string } {
  if (username.length < 3 || username.length > 30) return { ok: false, error: 'invalid' }
  if (password.length < 6 || password.length > 100) return { ok: false, error: 'invalid' }
  const existing = db!.prepare('SELECT id FROM users WHERE username = ?').get(username)
  if (existing) return { ok: false, error: 'duplicate' }
  const id = crypto.randomUUID()
  const { hash, salt } = hashPassword(password)
  db!
    .prepare('INSERT INTO users (id, username, password_hash, salt, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(id, username, hash, salt, new Date().toISOString())
  return { ok: true }
}

export function verifyLogin(username: string, password: string): User | null {
  const row = db!.prepare('SELECT * FROM users WHERE username = ?').get(username) as UserRow | undefined
  if (!row) return null
  if (!verifyPassword(password, row.password_hash, row.salt)) return null
  return { id: row.id, username: row.username, createdAt: row.created_at }
}

/** 密码二次验证后删除用户及其全部数据（单事务，保证原子性） */
export function deleteUser(userId: string, password: string): boolean {
  const row = db!.prepare('SELECT * FROM users WHERE id = ?').get(userId) as UserRow | undefined
  if (!row || !verifyPassword(password, row.password_hash, row.salt)) return false
  db!.exec('BEGIN')
  try {
    db!.prepare('DELETE FROM checkin_records WHERE user_id = ?').run(userId)
    db!.prepare('DELETE FROM habits WHERE user_id = ?').run(userId)
    db!.prepare('DELETE FROM users WHERE id = ?').run(userId)
    db!.exec('COMMIT')
    return true
  } catch (e) {
    db!.exec('ROLLBACK')
    throw e
  }
}

// ---------- 习惯 ----------

function insertHabit(h: Habit): void {
  db!
    .prepare(
      `INSERT INTO habits (id, user_id, name, icon, color, created_at, archived, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         user_id = excluded.user_id,
         name = excluded.name,
         icon = excluded.icon,
         color = excluded.color,
         created_at = excluded.created_at,
         archived = excluded.archived,
         sort_order = excluded.sort_order`
    )
    .run(h.id, h.userId, h.name, h.icon, h.color, h.createdAt, h.archived ? 1 : 0, h.order)
}

export function getHabits(userId: string): Habit[] {
  const rows = allRows<HabitRow>(db!.prepare('SELECT * FROM habits WHERE user_id = ? ORDER BY sort_order, created_at'), userId)
  return rows.map(habitFromRow)
}

export function upsertHabit(habit: Habit): boolean {
  if (!isValidHabit(habit)) return false
  insertHabit(habit)
  return true
}

export function deleteHabitCascade(habitId: string): boolean {
  db!.exec('BEGIN')
  try {
    db!.prepare('DELETE FROM checkin_records WHERE habit_id = ?').run(habitId)
    db!.prepare('DELETE FROM habits WHERE id = ?').run(habitId)
    db!.exec('COMMIT')
    return true
  } catch (e) {
    db!.exec('ROLLBACK')
    throw e
  }
}

// ---------- 打卡记录 ----------

export function getCheckinRecords(userId: string): CheckinRecord[] {
  const rows = allRows<RecordRow>(db!.prepare('SELECT * FROM checkin_records WHERE user_id = ? ORDER BY date'), userId)
  return rows.map(recordFromRow)
}

export function addCheckin(record: CheckinRecord): boolean {
  if (!isValidCheckin(record)) return false
  db!
    .prepare(
      `INSERT INTO checkin_records (id, user_id, habit_id, date, type, timestamp)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(habit_id, date) DO UPDATE SET type = excluded.type, timestamp = excluded.timestamp`
    )
    .run(record.id, record.userId, record.habitId, record.date, record.type, record.timestamp)
  return true
}

export function removeCheckin(habitId: string, date: string): boolean {
  const result = db!.prepare('DELETE FROM checkin_records WHERE habit_id = ? AND date = ?').run(habitId, date)
  return result.changes > 0
}

// ---------- 备份导出 / 导入 ----------

export function exportAll(): BackupData {
  const users = allRows<UserRow>(db!.prepare('SELECT * FROM users')).map(r => ({
    id: r.id,
    username: r.username,
    createdAt: r.created_at,
    passwordHash: r.password_hash,
    salt: r.salt
  }))
  const habits = allRows<HabitRow>(db!.prepare('SELECT * FROM habits')).map(habitFromRow)
  const checkinRecords = allRows<RecordRow>(db!.prepare('SELECT * FROM checkin_records')).map(recordFromRow)
  return { version: 1, exportedAt: new Date().toISOString(), users, habits, checkinRecords }
}

function isBackupData(v: unknown): v is BackupData {
  const b = v as BackupData
  return (
    !!b &&
    b.version === 1 &&
    Array.isArray(b.users) &&
    Array.isArray(b.habits) &&
    Array.isArray(b.checkinRecords) &&
    b.users.every(
      u =>
        typeof u?.id === 'string' &&
        typeof u?.username === 'string' &&
        typeof u?.passwordHash === 'string' &&
        typeof u?.salt === 'string' &&
        typeof u?.createdAt === 'string'
    ) &&
    b.habits.every(isValidHabit) &&
    b.checkinRecords.every(isValidCheckin)
  )
}

export function replaceAll(parsed: unknown): { ok: boolean; error?: string; userIds?: string[] } {
  if (!isBackupData(parsed)) return { ok: false, error: 'invalid' }
  db!.exec('BEGIN')
  try {
    db!.exec('DELETE FROM checkin_records; DELETE FROM habits; DELETE FROM users;')
    for (const u of parsed.users) {
      db!
        .prepare('INSERT INTO users (id, username, password_hash, salt, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(u.id, u.username, u.passwordHash, u.salt, u.createdAt)
    }
    for (const h of parsed.habits) insertHabit(h)
    for (const r of parsed.checkinRecords) {
      db!
        .prepare('INSERT INTO checkin_records (id, user_id, habit_id, date, type, timestamp) VALUES (?, ?, ?, ?, ?, ?)')
        .run(r.id, r.userId, r.habitId, r.date, r.type, r.timestamp)
    }
    db!.exec('COMMIT')
    return { ok: true, userIds: parsed.users.map(u => u.id) }
  } catch (e) {
    db!.exec('ROLLBACK')
    console.error('[db] 导入备份失败:', e)
    return { ok: false, error: 'invalid' }
  }
}
