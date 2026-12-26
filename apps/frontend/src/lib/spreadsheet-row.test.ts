import { describe, expect, it } from 'vitest'
import { summarizeSpreadsheet } from './spreadsheet-row'
import type { SpreadsheetRow } from '@/types/finance'

let nextId = 1
function row(attrs: Partial<SpreadsheetRow>): SpreadsheetRow {
  return {
    id: nextId++,
    debitType: 'Despesa',
    debitName: 'Item',
    transactionType: 'Expense',
    dueDate: '2026-12-10T12:00:00Z',
    amount: 0,
    isPaid: false,
    isOverdue: false,
    currency: 'BRL',
    categoryId: 1,
    categoryLabel: 'Outros',
    categoryColorHex: null,
    creditCardLabel: null,
    creditCardColorHex: null,
    bankAccountId: null,
    bankAccountLabel: null,
    bankAccountColorHex: null,
    paymentDate: null,
    paymentMethod: null,
    ...attrs,
  }
}

describe('summarizeSpreadsheet', () => {
  it('splits income, paid, open and overdue expenses', () => {
    const summary = summarizeSpreadsheet([
      row({ transactionType: 'Income', debitType: 'Receita', amount: 9500, isPaid: true }),
      row({ transactionType: 'Income', debitType: 'Receita', amount: 500 }),
      row({ amount: 52.9, isPaid: true }),
      row({ amount: 0.1, isPaid: true }),
      row({ amount: 0.2 }),
      row({ amount: 100, isOverdue: true }),
    ])

    expect(summary).toEqual({
      income: 10000,
      incomeReceived: 9500,
      incomeCount: 2,
      expense: 153.2,
      expenseCount: 4,
      paid: 53,
      paidCount: 2,
      open: 100.2,
      openCount: 2,
      overdue: 100,
      overdueCount: 1,
      balance: 9846.8,
    })
  })

  it('ignores transfers between own accounts', () => {
    const summary = summarizeSpreadsheet([
      row({ transactionType: 'Income', debitType: 'Receita', amount: 100, isPaid: true }),
      row({ transactionType: 'Income', debitType: 'Transferência', amount: 2000, isPaid: true }),
      row({ debitType: 'Transferência', amount: 2000, isPaid: true }),
    ])

    expect(summary).toMatchObject({ income: 100, incomeCount: 1, expense: 0, expenseCount: 0, paid: 0, balance: 100 })
  })

  it('returns zeros for an empty list', () => {
    const summary = summarizeSpreadsheet([])
    expect(summary.income).toBe(0)
    expect(summary.expense).toBe(0)
    expect(summary.balance).toBe(0)
    expect(summary.openCount).toBe(0)
  })
})
