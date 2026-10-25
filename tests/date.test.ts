import { describe, it, expect } from 'vitest'
import { toLocalDateStr, parseLocalDate, dayNumber, isValidDateString } from '../src/utils/date'

describe('toLocalDateStr', () => {
  it('按本地时区格式化并补零', () => {
    expect(toLocalDateStr(new Date(2026, 0, 5))).toBe('2026-01-05')
    expect(toLocalDateStr(new Date(2026, 11, 31))).toBe('2026-12-31')
    expect(toLocalDateStr(new Date(2026, 9, 25))).toBe('2026-10-25')
  })

  it('与 toISOString 在本地零点/午夜附近一致（不受 UTC 偏移影响）', () => {
    // 本地 2026-03-10 00:30 —— toISOString 在东八区会给出 2026-03-09
    const d = new Date(2026, 2, 10, 0, 30)
    expect(toLocalDateStr(d)).toBe('2026-03-10')
  })
})

describe('parseLocalDate / dayNumber', () => {
  it('解析为本地零点', () => {
    const d = parseLocalDate('2026-10-25')
    expect(d.getFullYear()).toBe(2026)
    expect(d.getMonth()).toBe(9)
    expect(d.getDate()).toBe(25)
    expect(d.getHours()).toBe(0)
  })

  it('相邻日期的 dayNumber 相差 1（跨月/跨年）', () => {
    expect(dayNumber('2026-01-31') - dayNumber('2026-01-30')).toBe(1)
    expect(dayNumber('2026-02-01') - dayNumber('2026-01-31')).toBe(1)
    expect(dayNumber('2027-01-01') - dayNumber('2026-12-31')).toBe(1)
    // 闰年二月
    expect(dayNumber('2028-03-01') - dayNumber('2028-02-28')).toBe(2)
    expect(dayNumber('2026-03-01') - dayNumber('2026-02-28')).toBe(1)
  })
})

describe('isValidDateString', () => {
  it('接受合法日期', () => {
    expect(isValidDateString('2026-10-25')).toBe(true)
  })

  it('拒绝非法格式与不存在的日期', () => {
    expect(isValidDateString('2026-10-5')).toBe(false)
    expect(isValidDateString('20261301')).toBe(false)
    expect(isValidDateString('2026-13-01')).toBe(false)
    expect(isValidDateString('')).toBe(false)
  })
})
