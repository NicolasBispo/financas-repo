# frozen_string_literal: true

# Money moved between the user's own accounts: it changes account balances but
# is neither income nor expense. Each side points to the other.
class AddTransferToFinancialTransactions < ActiveRecord::Migration[8.1]
  disable_ddl_transaction!

  def change
    add_column :financial_transactions, :transfer, :boolean, default: false, null: false
    add_column :financial_transactions, :transfer_pair_id, :bigint
    add_index :financial_transactions, :transfer_pair_id, algorithm: :concurrently
  end
end
