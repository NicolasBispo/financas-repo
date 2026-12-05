import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { CheckCheck, Loader2, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatCurrency, formatShortDate } from '@/lib/format'
import { dueDateFor, todayInput } from '@/hooks/use-month-bills'
import { useBankBalances, useCreateBalanceCheckpoint, useDeleteBalanceCheckpoint } from '@/hooks/use-finance'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { DateField } from '@/components/ui/date-field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { BankBalance } from '@/types/finance'

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

// "10.234,56", "1.000", "10234.56", "-50" → number. Returns NaN when it isn't a value.
export function parseMoney(value: string): number {
  const clean = value.replace(/[^\d,.-]/g, '')
  const thousandsOnly = /^-?\d{1,3}(\.\d{3})+$/.test(clean)
  const normalized =
    clean.includes(',') || thousandsOnly ? clean.replace(/\./g, '').replace(',', '.') : clean
  return normalized.trim() === '' ? Number.NaN : Number(normalized)
}

// Day the dashboard shows the balance for: today in the current month, the
// last day of a past month, and today for a future month.
export function balanceDay(year: number, month: number, today = todayInput()): { date: string; start: string } {
  const start = dueDateFor(year, month, 1)
  const end = dueDateFor(year, month, 31)
  if (today < start) return { date: today, start: dueDateFor(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 1) }
  return { date: today > end ? end : today, start }
}

interface Props {
  year: number
  month: number
  currency: string
  // Still to receive / to pay this month (open bills), for the month-end forecast.
  openIncomeTotal: number
  openExpenseTotal: number
}

export function AccountBalances({ year, month, currency, openIncomeTotal, openExpenseTotal }: Props) {
  const today = todayInput()
  const params = balanceDay(year, month, today)
  const balances = useBankBalances(params)
  const [checking, setChecking] = useState<BankBalance | null>(null)
  const money = (value: number) => formatCurrency(value, currency)

  const rows = balances.data ?? []
  const checked = rows.filter((row) => row.balance !== null)
  const total = checked.reduce((sum, row) => sum + (row.balance ?? 0), 0)
  const opening = checked.reduce((sum, row) => sum + (row.openingBalance ?? 0), 0)
  const income = checked.reduce((sum, row) => sum + row.periodIncome, 0)
  const expense = checked.reduce((sum, row) => sum + row.periodExpense, 0)
  const isCurrentMonth = params.date === today && params.start === dueDateFor(year, month, 1)
  const forecast = total + openIncomeTotal - openExpenseTotal
  const prevMonth = MONTHS[(month + 10) % 12]
  const isToday = params.date === today

  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle>Saldo nas contas</CardTitle>
        <CardDescription>
          {isToday ? 'Hoje' : `Em ${formatShortDate(`${params.date}T12:00:00`)}`}, pelo que está lançado desde a
          última conferência.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {balances.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">Cadastre suas contas bancárias para acompanhar o saldo.</p>
        ) : (
          <>
            {checked.length > 0 ? (
              <div className="space-y-2">
                <p className="text-2xl font-semibold tabular-nums">{money(total)}</p>
                {params.start === dueDateFor(year, month, 1) ? (
                  <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 text-xs">
                    <dt className="text-muted-foreground">Veio de {prevMonth}</dt>
                    <dd className="text-right tabular-nums">{money(opening)}</dd>
                    <dt className="text-muted-foreground">Entrou nas contas</dt>
                    <dd className="text-right tabular-nums text-emerald-600">+ {money(income)}</dd>
                    <dt className="text-muted-foreground">Saiu das contas</dt>
                    <dd className="text-right tabular-nums">− {money(expense)}</dd>
                    {isCurrentMonth ? (
                      <>
                        <dt className="mt-1 border-t pt-1 font-medium">Previsão fim do mês</dt>
                        <dd
                          className={cn(
                            'mt-1 border-t pt-1 text-right font-medium tabular-nums',
                            forecast < 0 && 'text-destructive',
                          )}
                          title="Saldo de hoje + o que falta receber − o que falta pagar neste mês"
                        >
                          {money(forecast)}
                        </dd>
                      </>
                    ) : null}
                  </dl>
                ) : null}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Abra o app do banco e clique em <strong>Conferir</strong> em cada conta para informar o saldo de
                hoje. A partir daí o app acompanha sozinho com o que você marca como pago e recebido.
              </p>
            )}

            <ul className="divide-y">
              {rows.map((row) => (
                <AccountRow key={row.bankAccountId} row={row} money={money} onCheck={() => setChecking(row)} />
              ))}
            </ul>
          </>
        )}
      </CardContent>

      <CheckpointDialog
        row={checking}
        currency={currency}
        onOpenChange={(open) => {
          if (!open) setChecking(null)
        }}
      />
    </Card>
  )
}

function AccountRow({
  row,
  money,
  onCheck,
}: {
  row: BankBalance
  money: (value: number) => string
  onCheck: () => void
}) {
  const last = row.lastCheckpoint
  return (
    <li className="flex items-center gap-3 py-2">
      <span
        className="size-2.5 shrink-0 rounded-full bg-muted-foreground/40"
        style={row.colorHex ? { backgroundColor: row.colorHex } : undefined}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm">{row.name}</p>
        <p className="text-xs text-muted-foreground">
          {last ? `conferido em ${formatShortDate(`${last.date}T12:00:00`)}` : 'nunca conferido'}
        </p>
      </div>
      <span className={cn('text-sm tabular-nums', row.balance === null && 'text-muted-foreground')}>
        {row.balance === null ? '—' : money(row.balance)}
      </span>
      <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={onCheck}>
        <CheckCheck className="size-3.5" />
        Conferir
      </Button>
    </li>
  )
}

function CheckpointDialog({
  row,
  currency,
  onOpenChange,
}: {
  row: BankBalance | null
  currency: string
  onOpenChange: (open: boolean) => void
}) {
  const create = useCreateBalanceCheckpoint()
  const remove = useDeleteBalanceCheckpoint()
  const [date, setDate] = useState(todayInput())
  const [value, setValue] = useState('')
  const money = (amount: number) => formatCurrency(amount, currency)

  useEffect(() => {
    if (!row) return
    setDate(todayInput())
    setValue('')
  }, [row])

  const amount = parseMoney(value)
  const valid = Number.isFinite(amount)
  const expected = row && row.date === date ? row.balance : null

  function save() {
    if (!row || !valid) return
    create.mutate(
      { bankId: row.bankAccountId, date, balance: amount },
      {
        onSuccess: (result) => {
          const diff = result.lastCheckpoint?.difference ?? null
          if (diff === null || Math.abs(diff) < 0.005) toast.success(`Saldo de ${row.name} conferido.`)
          else
            toast.warning(
              `${row.name}: o banco tem ${money(Math.abs(diff))} ${diff > 0 ? 'a mais' : 'a menos'} do que o lançado. O saldo foi ajustado.`,
            )
          onOpenChange(false)
        },
      },
    )
  }

  return (
    <Dialog open={row !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Conferir saldo · {row?.name}</DialogTitle>
          <DialogDescription>
            Digite o saldo que aparece no app do banco. Ele vira o ponto de partida: daqui pra frente (e pra trás)
            o app calcula pelo que você marca como pago e recebido nesta conta.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Saldo no fim do dia</Label>
            <DateField value={date} onChange={setDate} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="checkpoint-balance" className="text-xs text-muted-foreground">
              Saldo no banco
            </Label>
            <Input
              id="checkpoint-balance"
              inputMode="decimal"
              placeholder="0,00"
              value={value}
              autoFocus
              onChange={(event) => setValue(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') save()
              }}
            />
          </div>
        </div>

        {expected !== null && expected !== undefined ? (
          <p className="text-xs text-muted-foreground">
            Pelo lançado, o app calcula <strong className="text-foreground">{money(expected)}</strong>
            {valid && Math.abs(amount - expected) >= 0.005 ? (
              <>
                {' '}
                — diferença de{' '}
                <strong className={amount < expected ? 'text-destructive' : 'text-emerald-600'}>
                  {money(amount - expected)}
                </strong>
                , que provavelmente é algo não lançado.
              </>
            ) : (
              '.'
            )}
          </p>
        ) : null}

        {row && row.checkpoints.length > 0 ? (
          <div className="space-y-1">
            <p className="text-xs font-medium">Conferências anteriores</p>
            <ul className="divide-y rounded-md border text-xs">
              {row.checkpoints.map((checkpoint) => (
                <li key={checkpoint.id} className="flex items-center gap-2 px-2 py-1.5">
                  <span className="w-12 text-muted-foreground">
                    {formatShortDate(`${checkpoint.date}T12:00:00`)}
                  </span>
                  <span className="flex-1 tabular-nums">{money(checkpoint.balance)}</span>
                  {checkpoint.difference !== null && Math.abs(checkpoint.difference) >= 0.005 ? (
                    <span
                      className={cn(
                        'tabular-nums',
                        checkpoint.difference < 0 ? 'text-destructive' : 'text-emerald-600',
                      )}
                      title="Diferença entre o banco e o que estava lançado"
                    >
                      {checkpoint.difference > 0 ? '+' : ''}
                      {money(checkpoint.difference)}
                    </span>
                  ) : null}
                  <button
                    type="button"
                    className="text-muted-foreground hover:text-destructive"
                    aria-label="Remover conferência"
                    onClick={() => remove.mutate({ bankId: row.bankAccountId, id: checkpoint.id })}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={save} disabled={!valid || create.isPending}>
            {create.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            Salvar saldo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
