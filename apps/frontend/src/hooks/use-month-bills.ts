import { useMemo } from 'react'
import type { PeriodRange } from '@/lib/api/finance'
import { useRecurringPending, useTransactions } from '@/hooks/use-finance'
import type { RecurringPendingItem, Transaction, TransactionType } from '@/types/finance'

// One row of the "Contas do mês" checklist: either a recurring template that
// hasn't been launched this month yet, or a real ledger transaction.
export type MonthBill =
  | {
      key: string
      source: 'recurring'
      description: string
      category: string
      type: TransactionType
      amount: number
      dueDate: string // yyyy-mm-dd
      isPaid: false
      pending: RecurringPendingItem
    }
  | {
      key: string
      source: 'transaction'
      description: string
      category: string
      type: TransactionType
      amount: number
      dueDate: string // yyyy-mm-dd
      isPaid: boolean
      transaction: Transaction
    }

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

export function dueDateFor(year: number, month: number, day: number): string {
  const lastDay = new Date(year, month, 0).getDate()
  const safeDay = Math.min(Math.max(day, 1), lastDay)
  return `${year}-${pad2(month)}-${pad2(safeDay)}`
}

function isoToDateInput(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10)
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function todayInput(): string {
  return isoToDateInput(new Date().toISOString())
}

export function useMonthBills(range: PeriodRange, year: number, month: number) {
  const recurring = useRecurringPending(range)
  const transactions = useTransactions(range)

  const bills = useMemo(() => {
    const fromRecurring: MonthBill[] = (recurring.data ?? []).map((item) => ({
      key: `r-${item.templateId}`,
      source: 'recurring',
      description: item.description,
      category: item.category,
      type: item.type,
      amount: item.suggestedAmount,
      dueDate: dueDateFor(year, month, item.suggestedDueDay),
      isPaid: false,
      pending: item,
    }))
    const fromLedger: MonthBill[] = (transactions.data ?? []).map((tx) => ({
      key: `t-${tx.id}`,
      source: 'transaction',
      description: tx.description,
      category: tx.category,
      type: tx.type,
      amount: tx.amount,
      dueDate: isoToDateInput(tx.date),
      isPaid: tx.isPaid,
      transaction: tx,
    }))
    return [...fromRecurring, ...fromLedger].sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  }, [recurring.data, transactions.data, year, month])

  const open = bills.filter((bill) => !bill.isPaid)
  const done = bills.filter((bill) => bill.isPaid)

  const sum = (items: MonthBill[], type: TransactionType) =>
    items.filter((bill) => bill.type === type).reduce((total, bill) => total + bill.amount, 0)

  return {
    bills,
    open,
    done,
    openExpenseCount: open.filter((bill) => bill.type === 'Expense').length,
    openExpenseTotal: sum(open, 'Expense'),
    openIncomeTotal: sum(open, 'Income'),
    // Recurring templates not launched yet still count toward the month forecast.
    notLaunchedExpense: sum(
      open.filter((bill) => bill.source === 'recurring'),
      'Expense',
    ),
    notLaunchedIncome: sum(
      open.filter((bill) => bill.source === 'recurring'),
      'Income',
    ),
    isLoading: recurring.isLoading || transactions.isLoading,
  }
}
