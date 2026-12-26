export type TransactionType = 'Income' | 'Expense'

export type TransactionKind =
  | 'Standalone'
  | 'InstallmentRoot'
  | 'InstallmentPart'
  | 'RecurringRoot'
  | 'RecurringOccurrence'

export type RecurrenceFrequency = 'Daily' | 'Weekly' | 'Monthly' | 'Yearly'

export type SpreadsheetDebitType = 'Recorrente' | 'Parcela' | 'Cartão' | 'Receita' | 'Despesa' | 'Transferência'

// Payment link + débito automático, stored on the bill's source (standalone
// transaction, installment plan or recurring template).
export interface PaymentSettings {
  settingsSourceId: number
  paymentUrl: string | null
  autoDebit: boolean
  autoDebitDay: number | null
  autoDebitBankAccountId: number | null
  autoDebitBankName: string | null
}

export interface Transaction extends PaymentSettings {
  id: number
  description: string
  amount: number
  type: TransactionType
  kind: TransactionKind
  date: string
  category: string
  categoryId: number
  categoryColorHex: string | null
  categoryIcon: string | null
  parentTransactionId: number | null
  installmentNumber: number | null
  totalInstallments: number | null
  recurrenceFrequency: RecurrenceFrequency | null
  isPaid: boolean
  currency: string
  creditCardId: number | null
  creditCardName: string | null
  creditCardColorHex: string | null
  // Money moved between own accounts: not income nor expense.
  isTransfer?: boolean
  transferPairId?: number | null
}

export interface TransactionDetail {
  transaction: Transaction
  installmentSiblings: Transaction[]
}

export interface FinanceSummary {
  totalIncome: number
  totalPurchases: number
  totalFixedCosts: number
  totalInstallments: number
  paidExpenses: number
  unpaidExpenses: number
  unpaidExpensesCount: number
  receivedIncome: number
  balance: number
  budgetProgress: number
  startDate: string
  endDate: string
}

export interface Category {
  id: number
  name: string
  colorHex: string | null
  icon: string | null
}

export interface CreditCard {
  id: number
  name: string
  colorHex: string | null
  bankName: string | null
  networkBrand: string | null
  lastFourDigits: string | null
  notes: string | null
  createdAtUtc: string
}

export interface BankAccount {
  id: number
  name: string
  colorHex: string | null
  institutionName: string | null
  defaultCurrency: string
  notes: string | null
  createdAtUtc: string
}

export interface BalanceCheckpoint {
  id: number
  date: string
  balance: number
  // What the app expected that day before the real balance was typed in.
  expectedBalance: number | null
  difference: number | null
}

export interface BankBalance {
  bankAccountId: number
  name: string
  colorHex: string | null
  date: string
  // null until the account gets its first checkpoint.
  balance: number | null
  openingBalance: number | null
  periodIncome: number
  periodExpense: number
  // Net transfers between own accounts (in − out).
  periodTransfers: number
  lastCheckpoint: BalanceCheckpoint | null
  checkpoints: BalanceCheckpoint[]
}

export interface FinanceSettings {
  defaultCurrency: string
  source: 'user' | 'region'
}

export interface InstallmentPlan extends PaymentSettings {
  id: number
  description: string
  totalAmount: number
  installmentAmount: number
  totalInstallments: number
  paidInstallments: number
  remainingInstallments: number
  currency: string
  startDate: string
  nextPaymentDate: string
}

export interface RecurringPendingItem extends PaymentSettings {
  templateId: number
  description: string
  category: string
  suggestedAmount: number
  suggestedDueDay: number
  type: TransactionType
  frequency: RecurrenceFrequency
  // Charged any number of times in the month (e.g. sessions).
  multiplePerMonth: boolean
  creditCardId: number | null
  creditCardName: string | null
  creditCardColorHex: string | null
}

export interface RecurringPlan extends PaymentSettings {
  id: number
  description: string
  amount: number
  type: TransactionType
  frequency: RecurrenceFrequency
  startDate: string
  recurrenceEndDate: string | null
  category: string
  categoryId: number
  currency: string
  occurrenceCount: number
  lastOccurrenceDate: string | null
  isActive: boolean
  isPaused: boolean
  multiplePerMonth: boolean
  // Fixed bill charged on a credit card: its occurrences land on the invoice.
  creditCardId: number | null
  creditCardName: string | null
  creditCardColorHex: string | null
}

export interface RecurringSkippedItem {
  id: number
  templateId: number
  description: string
  category: string
  suggestedAmount: number
  type: TransactionType
  frequency: RecurrenceFrequency
  year: number
  month: number
}

export interface SpreadsheetRow {
  id: number
  debitType: SpreadsheetDebitType
  debitName: string
  transactionType: 'Income' | 'Expense'
  dueDate: string
  amount: number
  isPaid: boolean
  isOverdue: boolean
  currency: string
  categoryId: number
  categoryLabel: string
  categoryColorHex: string | null
  creditCardLabel: string | null
  creditCardColorHex: string | null
  bankAccountId: number | null
  bankAccountLabel: string | null
  bankAccountColorHex: string | null
  paymentDate: string | null
  paymentMethod: string | null
}

export interface CreditCardInvoiceSummary {
  creditCardId: number
  creditCardName: string
  periodStart: string
  periodEnd: string
  totalAmount: number
  paidAmount: number
  remainingAmount: number
  isPaid: boolean
}

export const COMMON_CURRENCIES = ['BRL', 'USD', 'EUR', 'GBP', 'JPY', 'ARS', 'MXN', 'CAD', 'AUD']
