# frozen_string_literal: true

# Settings that live on the "source" of a bill (standalone transaction,
# installment root or recurring template) and apply to all its charges:
# - payment_url: page where the bill/boleto can be looked up (CPFL, Sabesp,
#   prefeitura...).
# - auto_debit / auto_debit_day: the charge is paid by débito automático on
#   that day of the month (defaults to the due day), from bank_account_id.
class AddPaymentLinkAndAutoDebitToFinancialTransactions < ActiveRecord::Migration[8.1]
  def change
    add_column :financial_transactions, :payment_url, :string
    add_column :financial_transactions, :auto_debit, :boolean, default: false, null: false
    add_column :financial_transactions, :auto_debit_day, :integer
  end
end
