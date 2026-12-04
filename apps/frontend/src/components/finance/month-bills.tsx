import { useState } from 'react'
import { Check, ChevronDown, Loader2, MoreHorizontal, RefreshCw, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  useBulkSetPaid,
  useCreateRecurringOccurrence,
  useSkipRecurringPeriod,
  useUpdateRecurring,
} from '@/hooks/use-finance'
import { todayInput, type MonthBill } from '@/hooks/use-month-bills'
import { cn } from '@/lib/utils'
import { dateInputToBR, formatCurrency } from '@/lib/format'
import { normalizeAmountInput, parseFlexibleAmount } from '@/lib/parse-amount'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DateField } from '@/components/ui/date-field'
import { Skeleton } from '@/components/ui/skeleton'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { BankAccount } from '@/types/finance'

interface MonthBillsProps {
  open: MonthBill[]
  done: MonthBill[]
  isLoading: boolean
  year: number
  month: number
  currency: string
  banks: BankAccount[]
}

function endOfMonthIso(year: number, month: number): string {
  const lastDay = new Date(year, month, 0).getDate()
  return new Date(year, month - 1, lastDay, 23, 59, 59).toISOString()
}

function toNoonIso(dateInput: string): string {
  return new Date(`${dateInput}T12:00:00`).toISOString()
}

function paidLabel(bill: MonthBill): string {
  return bill.type === 'Income' ? 'Recebi' : 'Paguei'
}

function BillMeta({ bill }: { bill: MonthBill }) {
  const parts: string[] = [bill.category]
  if (bill.source === 'recurring') parts.push('fixa do mês')
  if (bill.source === 'transaction') {
    const tx = bill.transaction
    if (tx.creditCardName) parts.push(tx.creditCardName)
    if (tx.installmentNumber && tx.totalInstallments) {
      parts.push(`parcela ${tx.installmentNumber} de ${tx.totalInstallments}`)
    }
  }
  return <p className="truncate text-xs text-muted-foreground">{parts.join(' · ')}</p>
}

function DueBadge({ bill }: { bill: MonthBill }) {
  const today = todayInput()
  const overdue = !bill.isPaid && bill.dueDate < today
  const isToday = !bill.isPaid && bill.dueDate === today
  return (
    <span
      className={cn(
        'w-12 shrink-0 text-center text-xs tabular-nums',
        overdue ? 'font-semibold text-destructive' : 'text-muted-foreground',
        isToday && 'font-semibold text-amber-600',
      )}
      title={overdue ? 'Vencida' : isToday ? 'Vence hoje' : 'Vencimento'}
    >
      {dateInputToBR(bill.dueDate).slice(0, 5)}
    </span>
  )
}

function OpenRow({
  bill,
  year,
  month,
  currency,
  banks,
}: {
  bill: MonthBill
  year: number
  month: number
  currency: string
  banks: BankAccount[]
}) {
  const createOccurrence = useCreateRecurringOccurrence()
  const skipPeriod = useSkipRecurringPeriod()
  const updateRecurring = useUpdateRecurring()
  const setPaid = useBulkSetPaid()

  const [editing, setEditing] = useState(false)
  const [amount, setAmount] = useState(String(bill.amount))
  const [dueDate, setDueDate] = useState(bill.dueDate)
  const [bankAccountId, setBankAccountId] = useState('none')

  const isBusy =
    createOccurrence.isPending || skipPeriod.isPending || updateRecurring.isPending || setPaid.isPending
  const isIncome = bill.type === 'Income'
  const txCurrency = bill.source === 'transaction' ? bill.transaction.currency : currency

  function launchRecurring(isPaid: boolean, overrides?: { amount: number; dueDate: string }) {
    if (bill.source !== 'recurring') return
    createOccurrence.mutate(
      {
        templateId: bill.pending.templateId,
        amount: overrides?.amount ?? bill.amount,
        dueDate: toNoonIso(overrides?.dueDate ?? bill.dueDate),
        bankAccountId: bankAccountId === 'none' ? null : Number(bankAccountId),
        isPaid,
      },
      { onSuccess: () => setEditing(false) },
    )
  }

  function markPaid() {
    if (bill.source === 'recurring') {
      launchRecurring(true)
      return
    }
    setPaid.mutate(
      { ids: [bill.transaction.id], isPaid: true },
      { onSuccess: () => toast.success(`${bill.description} marcado como ${isIncome ? 'recebido' : 'pago'}.`) },
    )
  }

  const editedAmount = parseFlexibleAmount(amount)
  const canSaveEdit = editedAmount > 0 && Boolean(dueDate)

  return (
    <li className="px-3 py-2.5 sm:px-4">
      <div className="flex items-center gap-3">
        <DueBadge bill={bill} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{bill.description}</p>
          <BillMeta bill={bill} />
        </div>
        <span
          className={cn(
            'shrink-0 text-sm font-semibold tabular-nums',
            isIncome ? 'text-emerald-600' : 'text-foreground',
          )}
        >
          {isIncome ? '+' : ''}
          {formatCurrency(bill.amount, txCurrency)}
        </span>
        <Button size="sm" disabled={isBusy} onClick={markPaid} className="shrink-0">
          {isBusy && !editing ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
          {paidLabel(bill)}
        </Button>
        {bill.source === 'recurring' ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon-sm" variant="ghost" disabled={isBusy} aria-label="Mais opções">
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setEditing((value) => !value)}>
                Ajustar valor / data…
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => launchRecurring(false)}>
                Lançar sem marcar como pago
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => skipPeriod.mutate({ templateId: bill.pending.templateId, year, month })}
              >
                Não tem neste mês
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() =>
                  updateRecurring.mutate({
                    id: bill.pending.templateId,
                    payload: { recurrencePaused: true },
                  })
                }
              >
                Pausar recorrência
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                onClick={() => {
                  if (!window.confirm(`Finalizar "${bill.description}"? Ela não aparecerá em meses futuros.`)) return
                  updateRecurring.mutate({
                    id: bill.pending.templateId,
                    payload: { recurrenceEndDate: endOfMonthIso(year, month) },
                  })
                }}
              >
                Finalizar recorrência
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <span className="size-8 shrink-0" />
        )}
      </div>

      {editing && bill.source === 'recurring' ? (
        <div className="mt-3 grid gap-2 rounded-lg bg-muted/50 p-3 sm:grid-cols-[1fr_1fr_1fr]">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Vencimento</Label>
            <DateField value={dueDate} onChange={setDueDate} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Valor</Label>
            <Input
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(normalizeAmountInput(event.target.value))}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Banco</Label>
            <Select value={bankAccountId} onValueChange={setBankAccountId}>
              <SelectTrigger>
                <SelectValue placeholder="Sem banco" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sem banco</SelectItem>
                {banks.map((bank) => (
                  <SelectItem key={bank.id} value={String(bank.id)}>
                    {bank.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex justify-end gap-2 sm:col-span-3">
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              Cancelar
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={isBusy || !canSaveEdit}
              onClick={() => launchRecurring(false, { amount: editedAmount, dueDate })}
            >
              Lançar em aberto
            </Button>
            <Button
              size="sm"
              disabled={isBusy || !canSaveEdit}
              onClick={() => launchRecurring(true, { amount: editedAmount, dueDate })}
            >
              {createOccurrence.isPending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
              {paidLabel(bill)}
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  )
}

function DoneRow({ bill }: { bill: MonthBill }) {
  const setPaid = useBulkSetPaid()
  if (bill.source !== 'transaction') return null
  const isIncome = bill.type === 'Income'
  return (
    <li className="flex items-center gap-3 px-3 py-2 text-muted-foreground sm:px-4">
      <DueBadge bill={bill} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm">{bill.description}</p>
        <BillMeta bill={bill} />
      </div>
      <span className={cn('shrink-0 text-sm tabular-nums', isIncome && 'text-emerald-600')}>
        {isIncome ? '+' : ''}
        {formatCurrency(bill.amount, bill.transaction.currency)}
      </span>
      <Button
        size="icon-sm"
        variant="ghost"
        disabled={setPaid.isPending}
        aria-label="Desfazer pagamento"
        title={isIncome ? 'Marcar como não recebido' : 'Marcar como não pago'}
        onClick={() => setPaid.mutate({ ids: [bill.transaction.id], isPaid: false })}
      >
        {setPaid.isPending ? <Loader2 className="size-4 animate-spin" /> : <Undo2 className="size-4" />}
      </Button>
    </li>
  )
}

export function MonthBills({ open, done, isLoading, year, month, currency, banks }: MonthBillsProps) {
  const [showDone, setShowDone] = useState(false)

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={index} className="h-12 w-full" />
        ))}
      </div>
    )
  }

  const doneTotal = done.filter((b) => b.type === 'Expense').reduce((sum, b) => sum + b.amount, 0)

  return (
    <div className="space-y-4">
      {open.length === 0 ? (
        <div className="flex flex-col items-center gap-1 rounded-lg border border-dashed border-border p-8 text-center">
          <Check className="size-5 text-emerald-600" />
          <p className="text-sm font-medium">Tudo em dia neste mês.</p>
          <p className="text-xs text-muted-foreground">Nada pendente para pagar ou receber.</p>
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {open.map((bill) => (
            <OpenRow
              key={bill.key}
              bill={bill}
              year={year}
              month={month}
              currency={currency}
              banks={banks}
            />
          ))}
        </ul>
      )}

      {done.length > 0 ? (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setShowDone((value) => !value)}
            className="flex w-full items-center gap-2 text-left text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ChevronDown className={cn('size-4 transition-transform', showDone && 'rotate-180')} />
            Já pagos / recebidos ({done.length}) · {formatCurrency(doneTotal, currency)} em despesas
          </button>
          {showDone ? (
            <ul className="divide-y divide-border rounded-lg border border-border bg-muted/20">
              {done.map((bill) => (
                <DoneRow key={bill.key} bill={bill} />
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <RefreshCw className="size-3" />
        Contas fixas aparecem aqui todo mês automaticamente. Um clique em “Paguei” já lança e dá baixa.
      </p>
    </div>
  )
}
