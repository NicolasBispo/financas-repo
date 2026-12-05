import { useEffect, useState, type ReactNode } from 'react'
import { ExternalLink, Landmark, Loader2 } from 'lucide-react'
import { useUpdatePaymentSettings } from '@/hooks/use-finance'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { BankAccount, PaymentSettings } from '@/types/finance'

interface Props {
  // Any charge of the plan (or the template/root id): the API resolves the source.
  targetId: number
  description: string
  settings: PaymentSettings
  banks: BankAccount[]
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function PaymentSettingsDialog({ targetId, description, settings, banks, open, onOpenChange }: Props) {
  const update = useUpdatePaymentSettings()
  const [paymentUrl, setPaymentUrl] = useState('')
  const [autoDebit, setAutoDebit] = useState(false)
  const [autoDebitDay, setAutoDebitDay] = useState('')
  const [bankAccountId, setBankAccountId] = useState('')

  useEffect(() => {
    if (!open) return
    setPaymentUrl(settings.paymentUrl ?? '')
    setAutoDebit(settings.autoDebit)
    setAutoDebitDay(settings.autoDebitDay ? String(settings.autoDebitDay) : '')
    setBankAccountId(settings.autoDebitBankAccountId ? String(settings.autoDebitBankAccountId) : '')
  }, [open, settings])

  const day = autoDebitDay ? Number(autoDebitDay) : null
  const dayValid = day === null || (Number.isInteger(day) && day >= 1 && day <= 31)
  const canSave = dayValid && (!autoDebit || Boolean(bankAccountId))

  function save() {
    update.mutate(
      {
        id: targetId,
        payload: {
          paymentUrl: paymentUrl.trim() || null,
          autoDebit,
          autoDebitDay: autoDebit ? day : null,
          bankAccountId: bankAccountId ? Number(bankAccountId) : null,
        },
      },
      { onSuccess: () => onOpenChange(false) },
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Pagamento de {description}</DialogTitle>
          <DialogDescription>Vale para todas as parcelas / meses desta conta.</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="payment-url">Link para consultar / pegar o boleto</Label>
            <Input
              id="payment-url"
              placeholder="ex.: www.cpfl.com.br/agencia-virtual"
              value={paymentUrl}
              onChange={(event) => setPaymentUrl(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Aparece um botão <ExternalLink className="inline size-3" /> na conta para abrir o site direto.
            </p>
          </div>

          <div className="space-y-3 rounded-lg border border-border p-3">
            <label className="flex items-start gap-2 text-sm">
              <Checkbox
                checked={autoDebit}
                onCheckedChange={(value) => setAutoDebit(value === true)}
                className="mt-0.5"
              />
              <span>
                <span className="font-medium">Débito automático</span>
                <span className="block text-xs text-muted-foreground">
                  Fica em aberto até o dia do débito e é marcada como paga sozinha nesse dia.
                </span>
              </span>
            </label>

            {autoDebit ? (
              <div className="grid grid-cols-[6rem_1fr] gap-3">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Dia do débito</Label>
                  <Input
                    type="number"
                    min={1}
                    max={31}
                    placeholder="venc."
                    value={autoDebitDay}
                    onChange={(event) => setAutoDebitDay(event.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Conta debitada</Label>
                  <Select value={bankAccountId} onValueChange={setBankAccountId}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Escolha a conta" />
                    </SelectTrigger>
                    <SelectContent>
                      {banks.map((bank) => (
                        <SelectItem key={bank.id} value={String(bank.id)}>
                          {bank.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <p className="col-span-2 text-xs text-muted-foreground">
                  Deixe o dia vazio para usar o dia do vencimento.
                </p>
              </div>
            ) : null}
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={save} disabled={update.isPending || !canSave}>
            {update.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// Small "open the bill's site" button, shown when the bill has a link.
export function PaymentLinkButton({ url }: { url: string | null }) {
  if (!url) return null
  return (
    <Button size="icon-sm" variant="ghost" asChild>
      <a href={url} target="_blank" rel="noopener noreferrer" aria-label="Abrir site do boleto" title="Abrir site do boleto">
        <ExternalLink className="size-4" />
      </a>
    </Button>
  )
}

// "débito automático dia 10 · NUBANK" label for meta lines.
export function autoDebitLabel(settings: PaymentSettings): string | null {
  if (!settings.autoDebit) return null
  const day = settings.autoDebitDay ? ` dia ${settings.autoDebitDay}` : ''
  const bank = settings.autoDebitBankName ? ` · ${settings.autoDebitBankName}` : ''
  return `débito automático${day}${bank}`
}

export function AutoDebitBadge({ settings }: { settings: PaymentSettings }): ReactNode {
  const label = autoDebitLabel(settings)
  if (!label) return null
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-sky-700 dark:text-sky-400">
      <Landmark className="size-3" />
      {label}
    </span>
  )
}
