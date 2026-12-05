import { useState } from 'react'
import { Settings2 } from 'lucide-react'
import { formatCurrency, formatDate } from '@/lib/format'
import { Button } from '@/components/ui/button'
import {
  AutoDebitBadge,
  PaymentLinkButton,
  PaymentSettingsDialog,
} from '@/components/finance/payment-settings-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import type { BankAccount, InstallmentPlan } from '@/types/finance'

interface InstallmentsListProps {
  plans?: InstallmentPlan[]
  isLoading: boolean
  banks?: BankAccount[]
}

export function InstallmentsList({ plans, isLoading, banks = [] }: InstallmentsListProps) {
  const [settingsFor, setSettingsFor] = useState<InstallmentPlan | null>(null)

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-14 w-full" />
        ))}
      </div>
    )
  }

  if (!plans || plans.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        Nenhum parcelamento ativo.
      </div>
    )
  }

  return (
    <>
    <ul className="divide-y divide-border rounded-lg border border-border">
      {plans.map((plan) => {
        const paid = plan.paidInstallments ?? plan.totalInstallments - plan.remainingInstallments
        const progress = plan.totalInstallments > 0 ? (paid / plan.totalInstallments) * 100 : 0
        const remaining = plan.remainingInstallments
        return (
          <li key={plan.id} className="space-y-2 px-4 py-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{plan.description}</p>
                <p className="text-xs text-muted-foreground">
                  {remaining === 1 ? 'Falta 1 parcela' : `Faltam ${remaining} parcelas`} · próx.{' '}
                  {formatDate(plan.nextPaymentDate)}
                </p>
                <AutoDebitBadge settings={plan} />
              </div>
              <div className="flex shrink-0 items-start gap-0.5">
                <PaymentLinkButton url={plan.paymentUrl} />
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Link e débito automático"
                  title="Link e débito automático"
                  onClick={() => setSettingsFor(plan)}
                >
                  <Settings2 className="size-4" />
                </Button>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-sm font-semibold tabular-nums">
                  {formatCurrency(plan.installmentAmount, plan.currency)}
                  <span className="text-xs font-normal text-muted-foreground">/mês</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  total {formatCurrency(plan.totalAmount, plan.currency)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
              </div>
              <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                {paid}/{plan.totalInstallments} pagas
              </span>
            </div>
          </li>
        )
      })}
    </ul>
      {settingsFor ? (
        <PaymentSettingsDialog
          targetId={settingsFor.id}
          description={settingsFor.description}
          settings={settingsFor}
          banks={banks}
          open
          onOpenChange={(open) => !open && setSettingsFor(null)}
        />
      ) : null}
    </>
  )
}
