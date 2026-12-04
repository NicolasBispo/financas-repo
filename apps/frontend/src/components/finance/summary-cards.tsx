import { ArrowDownLeft, ArrowUpRight, CircleAlert, Wallet } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/format'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { FinanceSummary } from '@/types/finance'

interface SummaryCardsProps {
  summary?: FinanceSummary
  currency: string
  isLoading: boolean
  // Fixed bills/income for the month that haven't been launched yet.
  notLaunchedExpense: number
  notLaunchedIncome: number
  openExpenseTotal: number
  openExpenseCount: number
}

export function SummaryCards({
  summary,
  currency,
  isLoading,
  notLaunchedExpense,
  notLaunchedIncome,
  openExpenseTotal,
  openExpenseCount,
}: SummaryCardsProps) {
  const money = (value: number) => formatCurrency(value, currency)

  const income = (summary?.totalIncome ?? 0) + notLaunchedIncome
  const expenses = (summary?.totalPurchases ?? 0) + notLaunchedExpense
  const forecast = income - expenses
  const received = summary?.receivedIncome ?? 0
  const paid = summary?.paidExpenses ?? 0

  const items = [
    {
      label: 'Entradas do mês',
      value: money(income),
      hint: income === 0 ? 'Nenhuma receita lançada' : `${money(received)} já recebido`,
      icon: ArrowUpRight,
      accent: 'text-emerald-600',
    },
    {
      label: 'Saídas do mês',
      value: money(expenses),
      hint: `${money(paid)} já pago`,
      icon: ArrowDownLeft,
      accent: 'text-foreground',
    },
    {
      label: 'Falta pagar',
      value: money(openExpenseTotal),
      hint:
        openExpenseCount === 0
          ? 'Tudo pago'
          : `${openExpenseCount} ${openExpenseCount === 1 ? 'conta' : 'contas'} em aberto`,
      icon: CircleAlert,
      accent: openExpenseCount === 0 ? 'text-emerald-600' : 'text-amber-600',
    },
    {
      label: 'Sobra prevista',
      value: money(forecast),
      hint: 'Entradas − saídas, contando as fixas',
      icon: Wallet,
      accent: forecast >= 0 ? 'text-emerald-600' : 'text-destructive',
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map((item) => (
        <Card key={item.label}>
          <CardContent className="flex flex-col gap-1.5 p-4">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-xs font-medium">{item.label}</span>
              <item.icon className="size-4" />
            </div>
            {isLoading ? (
              <Skeleton className="h-7 w-24" />
            ) : (
              <span className={cn('text-xl font-semibold tabular-nums', item.accent)}>{item.value}</span>
            )}
            <span className="truncate text-xs text-muted-foreground">{isLoading ? ' ' : item.hint}</span>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
