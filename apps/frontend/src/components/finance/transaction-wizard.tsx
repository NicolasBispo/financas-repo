import { useEffect, useState, type ReactNode } from 'react'
import { Loader2, Plus } from 'lucide-react'
import {
  useCreateInstallment,
  useCreateRecurring,
  useCreateTransaction,
  useCreateTransfer,
} from '@/hooks/use-finance'
import { addMonthsToDateInput, formatCurrency } from '@/lib/format'
import { normalizeAmountInput, parseFlexibleAmount } from '@/lib/parse-amount'
import { COMMON_CURRENCIES, type BankAccount, type Category, type CreditCard } from '@/types/finance'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DateField } from '@/components/ui/date-field'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

type Mode = 'expense' | 'income' | 'transfer' | 'installment' | 'recurring'

const MODES: { value: Mode; label: string }[] = [
  { value: 'expense', label: 'Despesa' },
  { value: 'income', label: 'Receita' },
  { value: 'transfer', label: 'Transferência entre contas' },
  { value: 'installment', label: 'Parcelamento' },
  { value: 'recurring', label: 'Recorrente' },
]

const FREQUENCIES = ['Daily', 'Weekly', 'Monthly', 'Yearly'] as const
const FREQUENCY_LABELS: Record<string, string> = {
  Daily: 'Diária',
  Weekly: 'Semanal',
  Monthly: 'Mensal',
  Yearly: 'Anual',
}

// Sentinel value for the "create a new category" option in the category select.
const NEW_CATEGORY = '__new__'
// Transfer side for an account the app doesn't track.
const OUTSIDE = 'outside'

interface Parcel {
  amount: string
  dueDate: string
}

function todayInput(): string {
  return new Date().toISOString().slice(0, 10)
}

function toIso(dateInput: string): string {
  return new Date(`${dateInput}T12:00:00`).toISOString()
}

// Even split (last parcel absorbs the rounding remainder) with monthly due dates.
function buildParcels(total: number, count: number, startInput: string): Parcel[] {
  const safeCount = Math.max(1, Math.floor(count))
  const base = Math.round((total / safeCount) * 100) / 100
  const remainder = Math.round((total - base * safeCount) * 100) / 100
  return Array.from({ length: safeCount }, (_, index) => ({
    amount: (index === safeCount - 1 ? base + remainder : base).toFixed(2),
    dueDate: addMonthsToDateInput(startInput, index),
  }))
}

interface TransactionWizardProps {
  categories: Category[]
  creditCards: CreditCard[]
  banks: BankAccount[]
  defaultCurrency: string
  defaultMode?: Mode
  defaultRecurringType?: 'Income' | 'Expense'
  trigger?: ReactNode
}

export function TransactionWizard({
  categories,
  creditCards,
  banks,
  defaultCurrency,
  defaultMode = 'expense',
  defaultRecurringType = 'Expense',
  trigger,
}: TransactionWizardProps) {
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<Mode>(defaultMode)

  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [count, setCount] = useState('2')
  const [date, setDate] = useState(todayInput())
  const [currency, setCurrency] = useState(defaultCurrency)
  const [categoryId, setCategoryId] = useState('')
  const [categoryName, setCategoryName] = useState('')
  const [creatingCategory, setCreatingCategory] = useState(false)
  const [creditCardId, setCreditCardId] = useState('none')
  const [bankAccountId, setBankAccountId] = useState('none')
  const [fromAccountId, setFromAccountId] = useState('')
  const [toAccountId, setToAccountId] = useState('')
  const [frequency, setFrequency] = useState('Monthly')
  const [multiplePerMonth, setMultiplePerMonth] = useState(false)
  const [recurringType, setRecurringType] = useState<'Income' | 'Expense'>(defaultRecurringType)
  const [parcels, setParcels] = useState<Parcel[]>([])
  const [error, setError] = useState<string | null>(null)

  const createTransaction = useCreateTransaction()
  const createInstallment = useCreateInstallment()
  const createRecurring = useCreateRecurring()
  const createTransfer = useCreateTransfer()
  const isPending =
    createTransaction.isPending ||
    createInstallment.isPending ||
    createRecurring.isPending ||
    createTransfer.isPending

  const hasCategories = categories.length > 0
  const showCategoryInput = creatingCategory || !hasCategories

  // Recompute the installment schedule whenever the total, count or start date
  // change. Manual per-parcel edits live on top until one of these changes.
  useEffect(() => {
    if (mode !== 'installment') return
    const numericTotal = parseFlexibleAmount(amount)
    const parcelCount = Number(count)
    if (!numericTotal || numericTotal <= 0 || !parcelCount || parcelCount < 1) {
      setParcels([])
      return
    }
    setParcels(buildParcels(numericTotal, parcelCount, date))
  }, [mode, amount, count, date])

  function reset() {
    setMode(defaultMode)
    setDescription('')
    setAmount('')
    setCount('2')
    setDate(todayInput())
    setCurrency(defaultCurrency)
    setCategoryId('')
    setCategoryName('')
    setCreatingCategory(false)
    setCreditCardId('none')
    setBankAccountId('none')
    setFromAccountId('')
    setToAccountId('')
    setFrequency('Monthly')
    setRecurringType(defaultRecurringType)
    setMultiplePerMonth(false)
    setParcels([])
    setError(null)
  }

  function categoryFields() {
    if (showCategoryInput) {
      return { category: categoryName.trim() || undefined }
    }
    return { categoryId: categoryId ? Number(categoryId) : undefined }
  }

  function handleCategorySelect(value: string) {
    if (value === NEW_CATEGORY) {
      setCreatingCategory(true)
      setCategoryId('')
    } else {
      setCategoryId(value)
    }
  }

  function updateParcel(index: number, patch: Partial<Parcel>) {
    setParcels((current) =>
      current.map((parcel, i) => (i === index ? { ...parcel, ...patch } : parcel)),
    )
  }

  const parcelsTotal = parcels.reduce((sum, parcel) => {
    const value = parseFlexibleAmount(parcel.amount)
    return sum + (Number.isFinite(value) ? value : 0)
  }, 0)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)

    if (mode !== 'transfer' && !description.trim()) return setError('Informe uma descrição.')

    const cardId = creditCardId !== 'none' ? Number(creditCardId) : undefined
    const bankId = bankAccountId !== 'none' ? Number(bankAccountId) : undefined

    try {
      if (mode === 'installment') {
        if (parcels.length === 0) return setError('Informe o valor total e a quantidade de parcelas.')
        if (parcels.some((parcel) => !(parseFlexibleAmount(parcel.amount) > 0))) {
          return setError('Cada parcela precisa de um valor maior que zero.')
        }
        await createInstallment.mutateAsync({
          description: description.trim(),
          totalAmount: Number(parcelsTotal.toFixed(2)),
          count: parcels.length,
          startDate: toIso(parcels[0].dueDate),
          currency,
          creditCardId: cardId,
          installments: parcels.map((parcel) => ({
            amount: parseFlexibleAmount(parcel.amount),
            dueDate: toIso(parcel.dueDate),
          })),
          ...categoryFields(),
        })
      } else {
        const numericAmount = parseFlexibleAmount(amount)
        if (!amount || Number.isNaN(numericAmount) || numericAmount <= 0) {
          return setError('Informe um valor válido.')
        }
        if (mode === 'transfer') {
          if (!fromAccountId || !toAccountId) return setError('Escolha a conta de origem e a de destino.')
          if (fromAccountId === toAccountId) return setError('Escolha contas diferentes.')
          const toId = (id: string) => (id === OUTSIDE ? null : Number(id))
          await createTransfer.mutateAsync({
            fromBankAccountId: toId(fromAccountId),
            toBankAccountId: toId(toAccountId),
            amount: numericAmount,
            date,
            description: description.trim() || undefined,
          })
        } else if (mode === 'recurring') {
          await createRecurring.mutateAsync({
            description: description.trim(),
            amount: numericAmount,
            type: recurringType,
            frequency: frequency as 'Monthly',
            startDate: toIso(date),
            currency,
            multiplePerMonth: frequency === 'Monthly' && multiplePerMonth,
            creditCardId: recurringType === 'Expense' ? cardId : undefined,
            ...categoryFields(),
          })
        } else {
          await createTransaction.mutateAsync({
            description: description.trim(),
            amount: numericAmount,
            type: mode === 'income' ? 'Income' : 'Expense',
            date: toIso(date),
            currency,
            creditCardId: mode === 'expense' ? cardId : undefined,
            bankAccountId: bankId,
            ...categoryFields(),
          })
        }
      }
      reset()
      setOpen(false)
    } catch {
      /* errors are surfaced via the mutation's toast */
    }
  }

  const showCreditCard =
    mode === 'expense' || mode === 'installment' || (mode === 'recurring' && recurringType === 'Expense')
  const showBank = (mode === 'expense' || mode === 'income') && banks.length > 0

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value)
        if (value) {
          setMode(defaultMode)
          setRecurringType(defaultRecurringType)
        }
        if (!value) reset()
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <Plus className="size-4" />
            Novo lançamento
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Novo lançamento</DialogTitle>
          <DialogDescription>Adicione um lançamento ao seu controle financeiro.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Tipo</Label>
            <Select value={mode} onValueChange={(value) => setMode(value as Mode)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MODES.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {mode === 'transfer' ? (
              <p className="text-xs text-muted-foreground">
                Muda o saldo das contas, mas não conta como receita nem despesa.
              </p>
            ) : null}
          </div>

          {mode === 'transfer' ? (
            <div className="grid grid-cols-2 gap-3">
              {[
                { id: 'tx-from', label: 'De', value: fromAccountId, onChange: setFromAccountId, placeholder: 'Conta de origem' },
                { id: 'tx-to', label: 'Para', value: toAccountId, onChange: setToAccountId, placeholder: 'Conta de destino' },
              ].map((side) => (
                <div key={side.id} className="min-w-0 space-y-1.5">
                  <Label htmlFor={side.id}>{side.label}</Label>
                  <Select value={side.value} onValueChange={side.onChange}>
                    <SelectTrigger id={side.id} className="w-full">
                      <SelectValue placeholder={side.placeholder} />
                    </SelectTrigger>
                    <SelectContent>
                      {banks.map((bank) => (
                        <SelectItem key={bank.id} value={String(bank.id)}>
                          {bank.name}
                        </SelectItem>
                      ))}
                      <SelectItem value={OUTSIDE}>Outra conta (fora do app)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="tx-desc">{mode === 'transfer' ? 'Descrição (opcional)' : 'Descrição'}</Label>
            <Input
              id="tx-desc"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder={mode === 'transfer' ? 'Ex.: reserva' : 'Ex.: Supermercado'}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="tx-amount">
                {mode === 'installment' ? 'Valor total' : 'Valor'}
              </Label>
              <Input
                id="tx-amount"
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(event) => setAmount(normalizeAmountInput(event.target.value))}
                placeholder="0,00"
              />
            </div>
            {mode === 'installment' ? (
              <div className="space-y-1.5">
                <Label htmlFor="tx-count">Parcelas</Label>
                <Input
                  id="tx-count"
                  type="number"
                  min="1"
                  value={count}
                  onChange={(event) => setCount(event.target.value)}
                />
              </div>
            ) : mode === 'transfer' ? (
              <div className="space-y-1.5">
                <Label htmlFor="tx-date">Data</Label>
                <DateField id="tx-date" value={date} onChange={setDate} />
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label>Moeda</Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COMMON_CURRENCIES.map((code) => (
                      <SelectItem key={code} value={code}>
                        {code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {mode === 'installment' ? (
            <div className="space-y-1.5">
              <Label>Moeda</Label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COMMON_CURRENCIES.map((code) => (
                    <SelectItem key={code} value={code}>
                      {code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          {mode === 'recurring' ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Movimento</Label>
                <Select
                  value={recurringType}
                  onValueChange={(value) => setRecurringType(value as 'Income' | 'Expense')}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Expense">Despesa</SelectItem>
                    <SelectItem value="Income">Receita</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Frequência</Label>
                <Select value={frequency} onValueChange={setFrequency}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FREQUENCIES.map((freq) => (
                      <SelectItem key={freq} value={freq}>
                        {FREQUENCY_LABELS[freq]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          ) : null}

          {mode === 'recurring' && frequency === 'Monthly' ? (
            <label className="flex items-start gap-2 rounded-lg border border-border p-3 text-sm">
              <Checkbox
                id="multiple-new"
                checked={multiplePerMonth}
                onCheckedChange={(value) => setMultiplePerMonth(value === true)}
                className="mt-0.5"
              />
              <span>
                <span className="font-medium">Pode cobrar várias vezes no mês</span>
                <span className="block text-xs text-muted-foreground">
                  Para consultas, sessões, aulas avulsas… No Resumo ela vira um grupo onde você adiciona cada
                  cobrança com a data.
                </span>
              </span>
            </label>
          ) : null}

          {mode !== 'transfer' ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="tx-date">
                  {mode === 'installment' || mode === 'recurring' ? 'Início' : 'Data'}
                </Label>
                <DateField id="tx-date" value={date} onChange={setDate} />
              </div>
              <div className="space-y-1.5">
                <Label>Categoria</Label>
                {showCategoryInput ? (
                  <div className="flex gap-2">
                    <Input
                      value={categoryName}
                      onChange={(event) => setCategoryName(event.target.value)}
                      placeholder="Nova categoria"
                    />
                    {hasCategories ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setCreatingCategory(false)
                          setCategoryName('')
                        }}
                      >
                        Cancelar
                      </Button>
                    ) : null}
                  </div>
                ) : (
                  <Select value={categoryId} onValueChange={handleCategorySelect}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((category) => (
                        <SelectItem key={category.id} value={String(category.id)}>
                          {category.name}
                        </SelectItem>
                      ))}
                      <SelectSeparator />
                      <SelectItem value={NEW_CATEGORY}>+ Criar nova categoria</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </div>
            </div>
          ) : null}

          {mode === 'installment' && parcels.length > 0 ? (
            <div className="space-y-2 rounded-lg border border-border p-3">
              <div className="flex items-center justify-between">
                <Label>Parcelas ({parcels.length})</Label>
                <span className="text-xs text-muted-foreground">
                  Total: {formatCurrency(parcelsTotal, currency)}
                </span>
              </div>
              <div className="space-y-2">
                {parcels.map((parcel, index) => (
                  <div key={index} className="grid grid-cols-[2rem_1fr_1fr] items-center gap-2">
                    <span className="text-xs font-medium text-muted-foreground">{index + 1}.</span>
                    <DateField
                      value={parcel.dueDate}
                      onChange={(value) => updateParcel(index, { dueDate: value })}
                    />
                    <Input
                      type="text"
                      inputMode="decimal"
                      value={parcel.amount}
                      onChange={(event) =>
                        updateParcel(index, { amount: normalizeAmountInput(event.target.value) })
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {showCreditCard && creditCards.length > 0 ? (
            <div className="space-y-1.5">
              <Label>Cartão (opcional)</Label>
              <Select value={creditCardId} onValueChange={setCreditCardId}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem cartão</SelectItem>
                  {creditCards.map((card) => (
                    <SelectItem key={card.id} value={String(card.id)}>
                      {card.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          {showBank ? (
            <div className="space-y-1.5">
              <Label>Banco (opcional)</Label>
              <Select value={bankAccountId} onValueChange={setBankAccountId}>
                <SelectTrigger className="w-full">
                  <SelectValue />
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
          ) : null}

          {error ? <p className="text-sm text-destructive">{error}</p> : null}

          <DialogFooter>
            <Button type="submit" disabled={isPending}>
              {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
