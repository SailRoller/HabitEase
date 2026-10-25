import { toLocalDateStr, parseLocalDate, dayNumber } from './date'

/**
 * 当前连续天数。
 * 今天已打卡 → 从今天往前数；今天还没打 → 从昨天往前数（当天结束前 streak 不清零）。
 */
export function currentStreak(dates: ReadonlySet<string>, today: string): number {
  let streak = 0
  const cursor = parseLocalDate(today)
  if (!dates.has(toLocalDateStr(cursor))) {
    cursor.setDate(cursor.getDate() - 1)
  }
  while (dates.has(toLocalDateStr(cursor))) {
    streak++
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

/** 历史最高连续天数，排序后一次遍历 */
export function maxStreak(dates: Iterable<string>): number {
  const sorted = [...dates].sort()
  let max = 0
  let run = 0
  let prev: number | null = null
  for (const d of sorted) {
    const n = dayNumber(d)
    run = prev !== null && n - prev === 1 ? run + 1 : 1
    if (run > max) max = run
    prev = n
  }
  return max
}

/**
 * 月度完成率（0-100，四舍五入取整）。
 * 分母是「该月已经过的天数」而非整月天数，避免月初永远显示 3%。
 * month 为 0-based（与 Date.getMonth() 一致）。
 */
export function monthlyRate(
  dates: ReadonlySet<string>,
  year: number,
  month: number,
  now: Date = new Date()
): number {
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const nowY = now.getFullYear()
  const nowM = now.getMonth()
  let elapsed: number
  if (year < nowY || (year === nowY && month < nowM)) {
    elapsed = daysInMonth // 整月已过去
  } else if (year === nowY && month === nowM) {
    elapsed = Math.max(now.getDate(), 1) // 当月，按今天算
  } else {
    return 0 // 未来月份
  }

  const prefix = `${year}-${String(month + 1).padStart(2, '0')}-`
  let count = 0
  for (const d of dates) {
    if (d.startsWith(prefix)) count++
  }
  return Math.round((count / elapsed) * 100)
}
