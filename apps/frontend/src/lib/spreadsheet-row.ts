import type { SpreadsheetRow } from '@/types/finance'
import type { UpdateSpreadsheetRowPayload } from '@/lib/api/finance'

export function spreadsheetRowPayload(
  row: SpreadsheetRow,
  overrides: Partial<UpdateSpreadsheetRowPayload> = {},
): UpdateSpreadsheetRowPayload {
  return {
    debitName: row.debitName,
    dueDate: row.dueDate,
    amount: row.amount,
    isPaid: row.isPaid,
    currency: row.currency,
    bankAccountId: row.bankAccountId,
    paymentDate: row.paymentDate,
    paymentMethod: row.paymentMethod,
    ...overrides,
  }
}

export function spreadsheetRowStatusClass(row: SpreadsheetRow): string {
  if (row.isPaid) return 'bg-emerald-500/15'
  if (row.isOverdue) return 'bg-red-500/15'
  return 'bg-amber-400/15'
}

export interface SpreadsheetSummary {
  income: number
  incomeReceived: number
  incomeCount: number
  expense: number
  expenseCount: number
  paid: number
  paidCount: number
  open: number
  openCount: number
  overdue: number
  overdueCount: number
  balance: number
}

// Totals of the rows on screen, so they follow every filter applied.
// "Pagos / em aberto / atrasados" count only expenses; income has its own "recebido".
// Transfers between own accounts are neither income nor expense.
export function summarizeSpreadsheet(rows: SpreadsheetRow[]): SpreadsheetSummary {
  const cents = (value: number) => Math.round(value * 100)
  const total = {
    income: 0, incomeReceived: 0, incomeCount: 0, expense: 0, expenseCount: 0,
    paid: 0, paidCount: 0, open: 0, openCount: 0, overdue: 0, overdueCount: 0,
  }

  for (const row of rows) {
    if (row.debitType === 'Transferência') continue
    const amount = cents(row.amount)
    if (row.transactionType === 'Income') {
      total.income += amount
      total.incomeCount += 1
      if (row.isPaid) total.incomeReceived += amount
      continue
    }
    total.expense += amount
    total.expenseCount += 1
    if (row.isPaid) {
      total.paid += amount
      total.paidCount += 1
    } else {
      total.open += amount
      total.openCount += 1
      if (row.isOverdue) {
        total.overdue += amount
        total.overdueCount += 1
      }
    }
  }

  const reais = (value: number) => value / 100
  return {
    income: reais(total.income),
    incomeReceived: reais(total.incomeReceived),
    incomeCount: total.incomeCount,
    expense: reais(total.expense),
    expenseCount: total.expenseCount,
    paid: reais(total.paid),
    paidCount: total.paidCount,
    open: reais(total.open),
    openCount: total.openCount,
    overdue: reais(total.overdue),
    overdueCount: total.overdueCount,
    balance: reais(total.income - total.expense),
  }
}
