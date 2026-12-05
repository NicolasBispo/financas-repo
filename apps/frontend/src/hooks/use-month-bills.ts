import { useMemo } from 'react'
import type { PeriodRange } from '@/lib/api/finance'
import { useRecurringPending, useTransactions } from '@/hooks/use-finance'
import type { PaymentSettings, RecurringPendingItem, Transaction, TransactionType } from '@/types/finance'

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
  | {
      // A template charged several times in the month, with its charges.
      key: string
      source: 'group'
      description: string
      category: string
      type: TransactionType
      amount: number // sum of this month's charges
      dueDate: string // first charge, or the template's usual day
      isPaid: false
      pending: RecurringPendingItem
      charges: Transaction[]
      unpaidAmount: number
      unpaidCount: number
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

// Débito automático with its own day: the charge is due on that day.
function withDebitDay(dateInput: string, settings: PaymentSettings): string {
  if (!settings.autoDebit || !settings.autoDebitDay) return dateInput
  const [year, month] = dateInput.split('-').map(Number)
  return dueDateFor(year, month, settings.autoDebitDay)
}

export function todayInput(): string {
  return isoToDateInput(new Date().toISOString())
}

export function useMonthBills(range: PeriodRange, year: number, month: number) {
  const recurring = useRecurringPending(range)
  const transactions = useTransactions(range)

  const bills = useMemo(() => {
    const pending = recurring.data ?? []
    const multiIds = new Set(pending.filter((item) => item.multiplePerMonth).map((item) => item.templateId))
    // Transfers between own accounts are neither bills nor income.
    const ledger = (transactions.data ?? []).filter((tx) => !tx.isTransfer)

    const groups: MonthBill[] = pending
      .filter((item) => item.multiplePerMonth)
      .map((item) => {
        const charges = ledger
          .filter((tx) => tx.parentTransactionId === item.templateId)
          .sort((a, b) => a.date.localeCompare(b.date))
        const unpaid = charges.filter((tx) => !tx.isPaid)
        return {
          key: `g-${item.templateId}`,
          source: 'group',
          description: item.description,
          category: item.category,
          type: item.type,
          amount: charges.reduce((total, tx) => total + tx.amount, 0),
          dueDate: charges[0] ? isoToDateInput(charges[0].date) : dueDateFor(year, month, item.suggestedDueDay),
          isPaid: false,
          pending: item,
          charges,
          unpaidAmount: unpaid.reduce((total, tx) => total + tx.amount, 0),
          unpaidCount: unpaid.length,
        }
      })

    const fromRecurring: MonthBill[] = pending.filter((item) => !item.multiplePerMonth).map((item) => ({
      key: `r-${item.templateId}`,
      source: 'recurring',
      description: item.description,
      category: item.category,
      type: item.type,
      amount: item.suggestedAmount,
      dueDate: withDebitDay(dueDateFor(year, month, item.suggestedDueDay), item),
      isPaid: false,
      pending: item,
    }))
    const fromLedger: MonthBill[] = ledger
      .filter((tx) => tx.parentTransactionId == null || !multiIds.has(tx.parentTransactionId))
      .map((tx) => ({
      key: `t-${tx.id}`,
      source: 'transaction',
      description: tx.description,
      category: tx.category,
      type: tx.type,
      amount: tx.amount,
      dueDate: withDebitDay(isoToDateInput(tx.date), tx),
      isPaid: tx.isPaid,
      transaction: tx,
    }))
    return [...groups, ...fromRecurring, ...fromLedger].sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  }, [recurring.data, transactions.data, year, month])

  const open = bills.filter((bill) => !bill.isPaid)
  const done = bills.filter((bill) => bill.isPaid)

  // What is still owed: groups count only their unpaid charges.
  const owed = (bill: MonthBill) => (bill.source === 'group' ? bill.unpaidAmount : bill.amount)
  const sum = (items: MonthBill[], type: TransactionType) =>
    items.filter((bill) => bill.type === type).reduce((total, bill) => total + owed(bill), 0)
  const openCount = (type: TransactionType) =>
    open
      .filter((bill) => bill.type === type)
      .reduce((count, bill) => count + (bill.source === 'group' ? bill.unpaidCount : 1), 0)

  return {
    bills,
    open,
    done,
    openExpenseCount: openCount('Expense'),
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
