import { createFileRoute, getRouteApi, Link } from '@tanstack/react-router'
import { ArrowUpRight, Plus } from 'lucide-react'
import { useMonth } from '@/hooks/use-month'
import { useMonthBills } from '@/hooks/use-month-bills'
import {
  useCategories,
  useCreditCards,
  useBanks,
  useFinanceSettings,
  useInstallments,
  useRecurringSkipped,
  useSummary,
} from '@/hooks/use-finance'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { MonthSelector } from '@/components/finance/month-selector'
import { SummaryCards } from '@/components/finance/summary-cards'
import { MonthBills } from '@/components/finance/month-bills'
import { AccountBalances } from '@/components/finance/account-balances'
import { InstallmentsList } from '@/components/finance/installments-list'
import { RecurringSkippedList } from '@/components/finance/recurring-skipped-list'
import { TransactionWizard } from '@/components/finance/transaction-wizard'
import { SettingsDialog } from '@/components/finance/settings-dialog'

const authedRoute = getRouteApi('/_authed')

export const Route = createFileRoute('/_authed/dashboard')({
  component: DashboardPage,
})

function DashboardPage() {
  const search = authedRoute.useSearch()
  const { year, month, range, label, next, prev } = useMonth(search)

  const settings = useFinanceSettings()
  const summary = useSummary(range)
  const bills = useMonthBills(range, year, month)
  const installments = useInstallments()
  const recurringSkipped = useRecurringSkipped(range)
  const categories = useCategories()
  const creditCards = useCreditCards()
  const banks = useBanks()

  const currency = settings.data?.defaultCurrency ?? 'BRL'
  const hasIncome = (summary.data?.totalIncome ?? 0) > 0 || bills.notLaunchedIncome > 0
  const monthName = label.split(' ')[0]

  const wizardProps = {
    categories: categories.data ?? [],
    creditCards: creditCards.data ?? [],
    banks: banks.data ?? [],
    defaultCurrency: currency,
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Resumo do mês</h1>
          <p className="text-sm text-muted-foreground">O que entrou, o que saiu e o que ainda falta pagar.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MonthSelector label={label} onPrev={prev} onNext={next} />
          <SettingsDialog />
          <TransactionWizard {...wizardProps} />
        </div>
      </div>

      <SummaryCards
        summary={summary.data}
        currency={currency}
        isLoading={summary.isLoading || bills.isLoading}
        notLaunchedExpense={bills.notLaunchedExpense}
        notLaunchedIncome={bills.notLaunchedIncome}
        openExpenseTotal={bills.openExpenseTotal}
        openExpenseCount={bills.openExpenseCount}
      />

      {!summary.isLoading && !bills.isLoading && !hasIncome ? (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-amber-600" />
            <div>
              <p className="text-sm font-medium">Nenhuma entrada em {monthName}.</p>
              <p className="text-xs text-muted-foreground">
                Sem receitas a “sobra prevista” fica negativa. Cadastre o salário / pró-labore como receita
                recorrente uma vez e ele passa a aparecer todo mês para você só confirmar.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            <TransactionWizard
              {...wizardProps}
              defaultMode="income"
              trigger={
                <Button size="sm" variant="outline">
                  Receita avulsa
                </Button>
              }
            />
            <TransactionWizard
              {...wizardProps}
              defaultMode="recurring"
              defaultRecurringType="Income"
              trigger={
                <Button size="sm">
                  <Plus className="size-4" />
                  Receita fixa
                </Button>
              }
            />
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
            <div className="space-y-1">
              <CardTitle>Contas de {monthName}</CardTitle>
              <CardDescription>
                Pagou pelo celular? Clique em “Paguei” e pronto — já fica baixado na planilha.
              </CardDescription>
            </div>
            <Link
              to="/spreadsheet"
              className="shrink-0 text-xs font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground"
            >
              Ver planilha
            </Link>
          </CardHeader>
          <CardContent>
            <MonthBills
              open={bills.open}
              done={bills.done}
              isLoading={bills.isLoading}
              year={year}
              month={month}
              currency={currency}
              banks={banks.data ?? []}
            />
          </CardContent>
        </Card>

        <div className="space-y-6">
          <AccountBalances
            year={year}
            month={month}
            currency={currency}
            openIncomeTotal={bills.openIncomeTotal}
            openExpenseTotal={bills.openExpenseTotal}
          />

          <Card>
            <CardHeader className="space-y-1">
              <CardTitle>Parcelamentos ativos</CardTitle>
              <CardDescription>Compras parceladas que ainda têm parcelas a pagar.</CardDescription>
            </CardHeader>
            <CardContent>
              <InstallmentsList plans={installments.data} isLoading={installments.isLoading} banks={banks.data ?? []} />
            </CardContent>
          </Card>

          {(recurringSkipped.data?.length ?? 0) > 0 ? (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle className="text-sm">Fora deste mês</CardTitle>
                <Link
                  to="/recurring"
                  className="text-xs font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground"
                >
                  Gerenciar fixas
                </Link>
              </CardHeader>
              <CardContent>
                <RecurringSkippedList
                  items={recurringSkipped.data}
                  isLoading={recurringSkipped.isLoading}
                  currency={currency}
                />
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  )
}
