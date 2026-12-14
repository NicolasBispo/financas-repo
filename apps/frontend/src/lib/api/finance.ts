import { api } from './client'
import type {
  BankAccount,
  BankBalance,
  Category,
  CreditCard,
  CreditCardInvoiceSummary,
  FinanceSettings,
  FinanceSummary,
  InstallmentPlan,
  PaymentSettings,
  RecurringPendingItem,
  RecurringPlan,
  RecurringSkippedItem,
  SpreadsheetRow,
  Transaction,
  TransactionDetail,
  TransactionType,
  RecurrenceFrequency,
} from '@/types/finance'

export interface PeriodRange {
  start: string
  end: string
}

// ── Settings ───────────────────────────────────────────────────────────────

export async function getSettings(): Promise<FinanceSettings> {
  const { data } = await api.get('/finance/settings')
  return data
}

export async function updateSettings(defaultCurrency: string): Promise<FinanceSettings> {
  const { data } = await api.put('/finance/settings', { defaultCurrency })
  return data
}

// ── Summary ──────────────────────────────────────────────────────────────--

export async function getSummary(range: PeriodRange): Promise<FinanceSummary> {
  const { data } = await api.get('/finance/summary', { params: range })
  return data
}

// ── Categories ───────────────────────────────────────────────────────────--

export interface CategoryPayload {
  name: string
  colorHex?: string | null
  icon?: string | null
}

export async function getCategories(): Promise<Category[]> {
  const { data } = await api.get('/finance/categories')
  return data
}

export async function createCategory(payload: CategoryPayload): Promise<Category> {
  const { data } = await api.post('/finance/categories', payload)
  return data
}

export async function updateCategory(id: number, payload: CategoryPayload): Promise<Category> {
  const { data } = await api.put(`/finance/categories/${id}`, payload)
  return data
}

// ── Credit cards ─────────────────────────────────────────────────────────--

export interface CreditCardPayload {
  name: string
  colorHex?: string | null
  bankName?: string | null
  networkBrand?: string | null
  lastFourDigits?: string | null
  notes?: string | null
}

export async function getCreditCards(): Promise<CreditCard[]> {
  const { data } = await api.get('/finance/credit-cards')
  return data
}

export async function createCreditCard(payload: CreditCardPayload): Promise<CreditCard> {
  const { data } = await api.post('/finance/credit-cards', payload)
  return data
}

export async function updateCreditCard(id: number, payload: CreditCardPayload): Promise<CreditCard> {
  const { data } = await api.put(`/finance/credit-cards/${id}`, payload)
  return data
}

export async function deleteCreditCard(id: number): Promise<void> {
  await api.delete(`/finance/credit-cards/${id}`)
}

export async function getCreditCardSummary(
  id: number,
  year: number,
  month: number,
): Promise<CreditCardInvoiceSummary> {
  const { data } = await api.get(`/finance/credit-cards/${id}/summary`, { params: { year, month } })
  return data
}

export async function getCreditCardTransactions(
  id: number,
  year: number,
  month: number,
): Promise<Transaction[]> {
  const { data } = await api.get(`/finance/credit-cards/${id}/transactions`, {
    params: { year, month },
  })
  return data
}

// ── Bank accounts ────────────────────────────────────────────────────────--

export interface BankPayload {
  name: string
  colorHex?: string | null
  institutionName?: string | null
  defaultCurrency?: string | null
  notes?: string | null
}

export async function getBanks(): Promise<BankAccount[]> {
  const { data } = await api.get('/finance/banks')
  return data
}

export async function createBank(payload: BankPayload): Promise<BankAccount> {
  const { data } = await api.post('/finance/banks', payload)
  return data
}

export async function updateBank(id: number, payload: BankPayload): Promise<BankAccount> {
  const { data } = await api.put(`/finance/banks/${id}`, payload)
  return data
}

export async function deleteBank(id: number): Promise<void> {
  await api.delete(`/finance/banks/${id}`)
}

// ── Bank balances (conferência de saldo) ──────────────────────────────────

export async function getBankBalances(params: { date: string; start: string }): Promise<BankBalance[]> {
  const { data } = await api.get('/finance/banks/balances', { params })
  return data
}

export async function createBalanceCheckpoint(
  bankId: number,
  payload: { date: string; balance: number },
): Promise<BankBalance> {
  const { data } = await api.post(`/finance/banks/${bankId}/checkpoints`, payload)
  return data
}

export async function deleteBalanceCheckpoint(bankId: number, id: number): Promise<void> {
  await api.delete(`/finance/banks/${bankId}/checkpoints/${id}`)
}

export interface TransferPayload {
  fromBankAccountId: number | null
  toBankAccountId: number | null
  amount: number
  date: string
  description?: string
}

export async function createTransfer(payload: TransferPayload): Promise<Transaction[]> {
  const { data } = await api.post('/finance/transfers', payload)
  return data
}

// ── Transactions ─────────────────────────────────────────────────────────--

export interface TransactionFilters extends PeriodRange {
  categories?: number[]
}

export interface CreateTransactionPayload {
  description: string
  amount: number
  type: TransactionType
  categoryId?: number
  category?: string
  date?: string
  currency?: string
  creditCardId?: number | null
  bankAccountId?: number | null
  isPaid?: boolean
}

export async function getTransactions(filters: TransactionFilters): Promise<Transaction[]> {
  const { data } = await api.get('/finance/transactions', {
    params: {
      start: filters.start,
      end: filters.end,
      categories: filters.categories?.length ? filters.categories.join(',') : undefined,
    },
  })
  return data
}

export async function getTransaction(id: number): Promise<TransactionDetail> {
  const { data } = await api.get(`/finance/transactions/${id}`)
  return data
}

export async function createTransaction(payload: CreateTransactionPayload): Promise<Transaction> {
  const { data } = await api.post('/finance/transaction', payload)
  return data
}

// ── Installments ─────────────────────────────────────────────────────────--

export interface InstallmentScheduleEntry {
  amount: number
  dueDate: string
}

export interface CreateInstallmentPayload {
  description: string
  totalAmount: number
  count: number
  startDate: string
  categoryId?: number
  category?: string
  currency?: string
  creditCardId?: number | null
  // Optional per-installment amounts/due dates. When provided the backend uses
  // these instead of splitting `totalAmount` evenly across `count`.
  installments?: InstallmentScheduleEntry[]
}

export async function getInstallments(): Promise<InstallmentPlan[]> {
  const { data } = await api.get('/finance/installments')
  return data
}

export async function createInstallment(payload: CreateInstallmentPayload): Promise<Transaction> {
  const { data } = await api.post('/finance/installments', payload)
  return data
}

// ── Recurring ────────────────────────────────────────────────────────────--

export interface CreateRecurringPayload {
  description: string
  amount: number
  type: TransactionType
  frequency: RecurrenceFrequency
  startDate: string
  recurrenceEndDate?: string
  categoryId?: number
  category?: string
  currency?: string
  multiplePerMonth?: boolean
  creditCardId?: number
}

export async function getRecurringPending(range: PeriodRange): Promise<RecurringPendingItem[]> {
  const { data } = await api.get('/finance/recurring/pending', { params: range })
  return data
}

export async function getRecurringSkipped(range: PeriodRange): Promise<RecurringSkippedItem[]> {
  const { data } = await api.get('/finance/recurring/skipped', { params: range })
  return data
}

export async function skipRecurringPeriod(payload: {
  templateId: number
  year: number
  month: number
}): Promise<RecurringSkippedItem> {
  const { data } = await api.post('/finance/recurring/skip', payload)
  return data
}

export async function unskipRecurringPeriod(id: number): Promise<void> {
  await api.delete(`/finance/recurring/skip/${id}`)
}

export async function getRecurringPlans(): Promise<RecurringPlan[]> {
  const { data } = await api.get('/finance/recurring')
  return data
}

export interface UpdateRecurringPayload {
  description?: string
  amount?: number
  type?: TransactionType
  frequency?: RecurrenceFrequency
  startDate?: string
  recurrenceEndDate?: string | null
  recurrencePaused?: boolean
  multiplePerMonth?: boolean
  creditCardId?: number | null
  categoryId?: number
  category?: string
}

export async function updateRecurring(id: number, payload: UpdateRecurringPayload): Promise<RecurringPlan> {
  const { data } = await api.put(`/finance/recurring/${id}`, payload)
  return data
}

export async function deleteRecurring(id: number): Promise<void> {
  await api.delete(`/finance/recurring/${id}`)
}

export async function createRecurring(payload: CreateRecurringPayload): Promise<Transaction> {
  const { data } = await api.post('/finance/recurring', payload)
  return data
}

export async function createRecurringOccurrence(payload: {
  templateId: number
  amount: number
  dueDate: string
  bankAccountId?: number | null
  isPaid?: boolean
}): Promise<Transaction> {
  const { data } = await api.post('/finance/recurring/occurrence', payload)
  return data
}

// ── Spreadsheet ──────────────────────────────────────────────────────────--

export interface SpreadsheetFilters extends PeriodRange {
  types?: string[]
  categories?: number[]
  paid?: 'paid' | 'unpaid'
  banks?: Array<number | 'none'>
  sort?: 'asc' | 'desc'
}

export interface UpdateSpreadsheetRowPayload {
  debitName: string
  dueDate: string
  amount: number
  isPaid: boolean
  currency: string
  bankAccountId?: number | null
  categoryId?: number
  paymentDate?: string | null
  paymentMethod?: string | null
}

export async function getSpreadsheet(filters: SpreadsheetFilters): Promise<SpreadsheetRow[]> {
  const { data } = await api.get('/finance/spreadsheet', {
    params: {
      start: filters.start,
      end: filters.end,
      types: filters.types?.length ? filters.types.join(',') : undefined,
      categories: filters.categories?.length ? filters.categories.join(',') : undefined,
      paid: filters.paid,
      banks: filters.banks?.length ? filters.banks.join(',') : undefined,
      sort: filters.sort,
    },
  })
  return data
}

export async function updateSpreadsheetRow(
  id: number,
  payload: UpdateSpreadsheetRowPayload,
): Promise<Transaction> {
  const { data } = await api.put(`/finance/spreadsheet/${id}`, payload)
  return data
}

export async function deleteSpreadsheetRow(id: number): Promise<void> {
  await api.delete(`/finance/spreadsheet/${id}`)
}

export async function bulkSetPaid(ids: number[], isPaid: boolean): Promise<void> {
  await api.post('/finance/spreadsheet/bulk-paid', { ids, isPaid })
}

export async function bulkDelete(ids: number[]): Promise<void> {
  await api.post('/finance/spreadsheet/bulk-delete', { ids })
}

export async function getPaymentMethods(): Promise<string[]> {
  const { data } = await api.get('/finance/spreadsheet/payment-methods')
  return data
}

// ── Payment link / débito automático ───────────────────────────────────────

export interface PaymentSettingsPayload {
  paymentUrl?: string | null
  autoDebit?: boolean
  autoDebitDay?: number | null
  bankAccountId?: number | null
}

// `id` may be any charge of the plan (or the template itself): the API stores
// the settings on the plan's source.
export async function updatePaymentSettings(
  id: number,
  payload: PaymentSettingsPayload,
): Promise<PaymentSettings> {
  const { data } = await api.put(`/finance/transactions/${id}/payment-settings`, payload)
  return data
}
