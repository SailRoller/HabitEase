import { describe, it, expect } from 'vitest'
import { currentStreak, maxStreak, monthlyRate } from '../src/utils/stats'
import { dayNumber, todayStr } from '../src/utils/date'

function dateSet(...daysAgo: number[]): Set<string> {
  const today = new Date()
  const set = new Set<string>()
  for (const ago of daysAgo) {
    const d = new Date(today)
    d.setDate(d.getDate() - ago)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    set.add(`${y}-${m}-${day}`)
  }
  return set
}

describe('currentStreak', () => {
  it('今天已打卡：从今天起算', () => {
    expect(currentStreak(dateSet(0), todayStr())).toBe(1)
    expect(currentStreak(dateSet(0, 1, 2, 3, 4), todayStr())).toBe(5)
  })

  it('今天未打卡：从昨天起算，当天结束前不清零', () => {
    expect(currentStreak(dateSet(1, 2), todayStr())).toBe(2)
  })

  it('昨天也断了：streak 为 0', () => {
    expect(currentStreak(dateSet(2, 3), todayStr())).toBe(0)
  })

  it('无记录：0', () => {
    expect(currentStreak(new Set(), todayStr())).toBe(0)
  })

  it('跨月/跨年不断裂', () => {
    const today = todayStr()
    const n = dayNumber(today)
    const set = new Set<string>()
    for (let i = 0; i < 40; i++) {
      set.add(dateFromDayNumber(n - i))
    }
    expect(currentStreak(set, today)).toBe(40)
  })
})

function dateFromDayNumber(n: number): string {
  const d = new Date(1970, 0, 1)
  d.setDate(d.getDate() + n)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

describe('maxStreak', () => {
  it('找出最长连续区间', () => {
    expect(maxStreak(['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-05', '2026-01-06'])).toBe(3)
  })

  it('全部连续', () => {
    expect(maxStreak(['2026-01-01', '2026-01-02', '2026-01-03'])).toBe(3)
  })

  it('空集合与单天', () => {
    expect(maxStreak([])).toBe(0)
    expect(maxStreak(['2026-01-01'])).toBe(1)
  })

  it('跨月连续', () => {
    expect(maxStreak(['2026-01-30', '2026-01-31', '2026-02-01'])).toBe(3)
  })
})

describe('monthlyRate', () => {
  const now = new Date(2026, 9, 25) // 2026-10-25

  it('当月按已过天数计算', () => {
    // 10 月打了 10 天，今天是 25 号 → 40%
    const set = new Set<string>()
    for (let d = 1; d <= 10; d++) {
      set.add(`2026-10-${String(d).padStart(2, '0')}`)
    }
    expect(monthlyRate(set, 2026, 9, now)).toBe(40)
  })

  it('整月已过去：按整月天数', () => {
    const set = new Set(['2026-09-01', '2026-09-02', '2026-09-03'])
    expect(monthlyRate(set, 2026, 8, now)).toBe(10) // 3/30
  })

  it('未来月份：0', () => {
    expect(monthlyRate(new Set(['2027-01-01']), 2027, 0, now)).toBe(0)
  })

  it('月初除数至少为 1', () => {
    const firstDay = new Date(2026, 9, 1)
    expect(monthlyRate(new Set(['2026-10-01']), 2026, 9, firstDay)).toBe(100)
  })
})
