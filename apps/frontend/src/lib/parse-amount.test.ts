import { describe, expect, it } from 'vitest'
import { amountFieldDisplay, normalizeAmountInput, parseFlexibleAmount } from './parse-amount'

describe('parseFlexibleAmount', () => {
  it('parses dot decimals', () => {
    expect(parseFlexibleAmount('12.34')).toBe(12.34)
  })

  it('parses comma decimals', () => {
    expect(parseFlexibleAmount('12,34')).toBe(12.34)
  })

  it('parses brazilian thousands format', () => {
    expect(parseFlexibleAmount('1.234,56')).toBe(1234.56)
  })
})

describe('normalizeAmountInput', () => {
  it('converts comma to dot while typing', () => {
    expect(normalizeAmountInput('12,3')).toBe('12.3')
  })

  it('normalizes pasted brazilian values', () => {
    expect(normalizeAmountInput('1.234,56')).toBe('1234.56')
  })
})

describe('amountFieldDisplay', () => {
  // Intl puts a non-breaking space after "R$".
  const plain = (text: string) => text.replace(/\u00a0/g, ' ')

  it('shows the currency format while idle', () => {
    expect(plain(amountFieldDisplay('23.97', 'BRL', false))).toBe('R$ 23,97')
    expect(plain(amountFieldDisplay('1234.5', 'BRL', false))).toBe('R$ 1.234,50')
    expect(plain(amountFieldDisplay('250', 'BRL', false))).toBe('R$ 250,00')
  })

  it('shows the bare number with a comma while editing', () => {
    expect(amountFieldDisplay('23.97', 'BRL', true)).toBe('23,97')
    expect(amountFieldDisplay('23.', 'BRL', true)).toBe('23,')
  })

  it('leaves an empty or invalid value as typed', () => {
    expect(amountFieldDisplay('', 'BRL', false)).toBe('')
    expect(amountFieldDisplay('.', 'BRL', false)).toBe('.')
  })
})
