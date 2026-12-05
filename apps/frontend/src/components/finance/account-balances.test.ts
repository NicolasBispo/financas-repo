import { describe, expect, it } from 'vitest'
import { balanceDay, parseMoney } from './account-balances'

describe('parseMoney', () => {
  it('reads Brazilian and plain formats', () => {
    expect(parseMoney('10.234,56')).toBe(10234.56)
    expect(parseMoney('R$ 1.000')).toBe(1000)
    expect(parseMoney('10234.56')).toBe(10234.56)
    expect(parseMoney('-50,5')).toBe(-50.5)
    expect(parseMoney('')).toBeNaN()
  })
})

describe('balanceDay', () => {
  it('uses today in the current month', () => {
    expect(balanceDay(2026, 12, '2026-12-05')).toEqual({ date: '2026-12-05', start: '2026-12-01' })
  })
  it('uses the last day of a past month', () => {
    expect(balanceDay(2026, 11, '2026-12-05')).toEqual({ date: '2026-11-30', start: '2026-11-01' })
  })
  it('falls back to today for a future month', () => {
    expect(balanceDay(2027, 1, '2026-12-05')).toEqual({ date: '2026-12-05', start: '2026-12-01' })
  })
})
