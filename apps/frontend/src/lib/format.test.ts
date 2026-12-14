import { describe, expect, it } from 'vitest'
import { endOfMonthIso, monthRange } from './format'

describe('endOfMonthIso', () => {
  it('returns the last second of the month in UTC', () => {
    expect(endOfMonthIso(2026, 12)).toBe('2026-12-31T23:59:59.000Z')
    expect(endOfMonthIso(2028, 2)).toBe('2028-02-29T23:59:59.000Z')
  })

  it('ends before the next month range starts', () => {
    expect(endOfMonthIso(2026, 12) < monthRange(2027, 1).start).toBe(true)
    expect(endOfMonthIso(2026, 12)).toBe(monthRange(2026, 12).end)
  })
})
