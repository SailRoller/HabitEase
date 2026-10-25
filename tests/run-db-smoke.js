/**
 * SQLite 数据层冒烟测试（Node 直接运行，不经 Electron）。
 * 覆盖：初始化、注册/登录/密码哈希、习惯与打卡 CRUD、
 * 旧 JSON 迁移、导出/导入、删除用户级联。
 */
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const db = require('../dist-electron/electron/db.js')

async function main() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'habitease-test-'))
  db.initDatabase(tmp)

  // 1. 注册与登录
  let r = db.registerUser('alice', 'password123')
  assert.deepStrictEqual(r, { ok: true }, '注册应成功')
  r = db.registerUser('alice', 'other-pass')
  assert.strictEqual(r.error, 'duplicate', '重复用户名应被拒绝')
  r = db.registerUser('ab', 'password123')
  assert.strictEqual(r.error, 'invalid', '过短用户名应被拒绝')

  assert.strictEqual(db.verifyLogin('alice', 'wrongpass'), null, '错误密码应登录失败')
  const user = db.verifyLogin('alice', 'password123')
  assert.ok(user && user.username === 'alice' && user.id, '正确密码应登录成功')
  assert.strictEqual('password' in user, false, 'User 对象不应携带密码字段')
  assert.ok(!fs.readFileSync(path.join(tmp, 'habitease.db'), 'utf-8').includes('password123'), '数据库文件中不得出现明文密码')

  // 2. 习惯 CRUD
  const habit = {
    id: crypto.randomUUID(),
    userId: user.id,
    name: '每天阅读',
    icon: '📖',
    color: '#4CAF50',
    createdAt: new Date().toISOString(),
    archived: false,
    order: 0
  }
  assert.strictEqual(db.upsertHabit({ ...habit, name: '   ' }), false, '非法习惯应被拒绝')
  assert.strictEqual(db.upsertHabit(habit), true)
  let habits = db.getHabits(user.id)
  assert.strictEqual(habits.length, 1)
  assert.strictEqual(habits[0].name, '每天阅读')
  assert.strictEqual(typeof habits[0].archived, 'boolean', 'archived 应映射回 boolean')

  // 3. 打卡：添加、同日幂等、取消
  const rec = {
    id: crypto.randomUUID(),
    userId: user.id,
    habitId: habit.id,
    date: '2026-10-25',
    type: 'normal',
    timestamp: new Date().toISOString()
  }
  assert.strictEqual(db.addCheckin(rec), true)
  assert.strictEqual(
    db.addCheckin({ ...rec, id: crypto.randomUUID(), type: 'makeup' }),
    true,
    '同日重复打卡应幂等合并（UNIQUE 约束）'
  )
  let records = db.getCheckinRecords(user.id)
  assert.strictEqual(records.length, 1, '同一天只应有一条记录')
  assert.strictEqual(records[0].type, 'makeup', '后写覆盖类型')
  assert.strictEqual(db.addCheckin({ ...rec, date: 'not-a-date' }), false, '非法日期应被拒绝')
  assert.strictEqual(db.removeCheckin(habit.id, '2026-10-25'), true)
  assert.strictEqual(db.getCheckinRecords(user.id).length, 0)

  // 4. 导出 / 导入（往返）
  db.addCheckin(rec)
  const backup = db.exportAll()
  assert.strictEqual(backup.version, 1)
  assert.strictEqual(backup.users.length, 1)
  assert.strictEqual(backup.checkinRecords.length, 1)
  assert.strictEqual(db.replaceAll({ garbage: true }).ok, false, '非法备份应被拒绝')
  const imported = db.replaceAll(JSON.parse(JSON.stringify(backup)))
  assert.strictEqual(imported.ok, true, '合法备份应导入成功')
  assert.deepStrictEqual(imported.userIds, [user.id])
  assert.strictEqual(db.getCheckinRecords(user.id).length, 1, '导入后数据应保留')

  // 5. 删除习惯级联
  db.deleteHabitCascade(habit.id)
  assert.strictEqual(db.getHabits(user.id).length, 0)
  assert.strictEqual(db.getCheckinRecords(user.id).length, 0, '删除习惯应级联删除打卡')

  // 6. 删除用户（密码验证 + 级联）
  assert.strictEqual(db.deleteUser(user.id, 'wrongpass'), false, '错误密码不得删除')
  db.upsertHabit(habit)
  db.addCheckin(rec)
  assert.strictEqual(db.deleteUser(user.id, 'password123'), true)
  assert.strictEqual(db.getHabits(user.id).length, 0)

  db.closeDatabase()

  // 7. 旧版 electron-store JSON 自动迁移（含明文密码 → 哈希）
  const legacy = {
    users: [{ id: 'u-legacy', username: 'bob', password: 'plainpw', createdAt: '2025-01-01T00:00:00.000Z' }],
    habits: [
      {
        id: 'h-legacy',
        userId: 'u-legacy',
        name: '旧习惯',
        icon: '🏃',
        color: '#2196F3',
        createdAt: '2025-01-02T00:00:00.000Z',
        archived: false,
        order: 0
      }
    ],
    checkinRecords: [
      {
        id: 'r-legacy',
        userId: 'u-legacy',
        habitId: 'h-legacy',
        date: '2026-10-24',
        type: 'makeup',
        timestamp: '2026-10-24T10:00:00.000Z'
      }
    ]
  }
  fs.writeFileSync(path.join(tmp, 'habitease.json'), JSON.stringify(legacy))
  db.initDatabase(tmp) // 重新打开 → 触发迁移
  const bob = db.verifyLogin('bob', 'plainpw')
  assert.ok(bob, '迁移后旧明文密码应可登录（已哈希）')
  const migratedHabits = db.getHabits('u-legacy')
  assert.strictEqual(migratedHabits.length, 1)
  assert.strictEqual(migratedHabits[0].name, '旧习惯')
  assert.strictEqual(db.getCheckinRecords('u-legacy').length, 1)
  assert.ok(fs.existsSync(path.join(tmp, 'habitease.json.migrated')), '旧文件应被改名备份')
  db.closeDatabase()

  fs.rmSync(tmp, { recursive: true, force: true })
  console.log('✅ SQLite 数据层冒烟测试全部通过')
}

main().catch(e => {
  console.error('❌ 冒烟测试失败:', e)
  process.exit(1)
})
