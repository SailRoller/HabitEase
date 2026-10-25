/**
 * 本地日期工具。
 *
 * 关键约束：所有持久化的日期都是「本地日期」字符串（YYYY-MM-DD）。
 * 不要使用 `new Date().toISOString().split('T')[0]`——那是 UTC 日期，
 * 在东八区每天 0:00–8:00 会得到「昨天」，导致打卡记错天、连续天数断裂。
 */

export function toLocalDateStr(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function todayStr(): string {
  return toLocalDateStr(new Date())
}

/** 把 YYYY-MM-DD 解析为本地零点的 Date */
export function parseLocalDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y!, m! - 1, d!)
}

const EPOCH_LOCAL_MIDNIGHT = new Date(1970, 0, 1).getTime()

/**
 * 日期 → 天数序号（整数），用于安全地比较/相减两个日期。
 * 用本地零点计算并取整，避免夏令时产生的 23/25 小时差。
 */
export function dayNumber(s: string): number {
  return Math.round((parseLocalDate(s).getTime() - EPOCH_LOCAL_MIDNIGHT) / 86_400_000)
}

export function isValidDateString(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  // 回程校验：JS Date 会把 2026-13-01 这类溢出日期自动进位，必须确保解析后还是同一天
  return toLocalDateStr(parseLocalDate(s)) === s
}
