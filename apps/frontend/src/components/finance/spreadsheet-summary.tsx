import { ArrowDownLeft, ArrowUpRight, CircleAlert, CircleCheck, Wallet } from 'lucide-react'
import { formatCurrency } from '@/lib/format'
import type { SpreadsheetSummary as Summary } from '@/lib/spreadsheet-row'
import { cn } from '@/lib/utils'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

interface Props {
  summary: Summary
  currency: string
  isLoading: boolean
  filtered: boolean
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`
}

export function SpreadsheetSummary({ summary, currency, isLoading, filtered }: Props) {
  const money = (value: number) => formatCurrency(value, currency)
  const paidShare = summary.expense > 0 ? Math.min(100, (summary.paid / summary.expense) * 100) : 0

  const items = [
    {
      label: 'Receitas',
      value: money(summary.income),
      hint:
        summary.incomeCount === 0
          ? 'Nenhuma receita'
          : `${money(summary.incomeReceived)} recebido · ${plural(summary.incomeCount, 'lançamento', 'lançamentos')}`,
      icon: ArrowUpRight,
      accent: 'text-emerald-600',
    },
    {
      label: 'Despesas',
      value: money(summary.expense),
      hint: plural(summary.expenseCount, 'lançamento', 'lançamentos'),
      icon: ArrowDownLeft,
      accent: 'text-foreground',
      bar: paidShare,
    },
    {
      label: 'Pagos',
      value: money(summary.paid),
      hint:
        summary.expenseCount === 0
          ? 'Nada a pagar'
          : `${plural(summary.paidCount, 'conta', 'contas')} · ${Math.round(paidShare)}% das despesas`,
      icon: CircleCheck,
      accent: 'text-emerald-600',
    },
    {
      label: 'Em aberto',
      value: money(summary.open),
      hint:
        summary.openCount === 0
          ? 'Tudo pago'
          : summary.overdueCount > 0
            ? `${plural(summary.openCount, 'conta', 'contas')} · ${money(summary.overdue)} atrasado`
            : plural(summary.openCount, 'conta', 'contas'),
      icon: CircleAlert,
      accent: summary.overdueCount > 0 ? 'text-destructive' : summary.openCount > 0 ? 'text-amber-600' : 'text-emerald-600',
    },
    {
      label: 'Saldo',
      value: money(summary.balance),
      hint: 'Receitas − despesas',
      icon: Wallet,
      accent: summary.balance >= 0 ? 'text-emerald-600' : 'text-destructive',
    },
  ]

  return (
    <section aria-label="Resumo da planilha" className="space-y-2">
      <p className="text-xs text-muted-foreground">
        {filtered ? 'Resumo dos lançamentos filtrados' : 'Resumo do mês'}
      </p>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        {items.map((item) => (
          <Card key={item.label} className={cn(item.label === 'Saldo' && 'col-span-2 md:col-span-1')}>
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
              {item.bar !== undefined ? (
                <div
                  className="h-1.5 overflow-hidden rounded-full bg-muted"
                  role="progressbar"
                  aria-label="Parte das despesas já paga"
                  aria-valuenow={Math.round(item.bar)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className="h-full rounded-full bg-emerald-500" style={{ width: `${isLoading ? 0 : item.bar}%` }} />
                </div>
              ) : null}
              <span className="truncate text-xs text-muted-foreground">{isLoading ? ' ' : item.hint}</span>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  )
}
