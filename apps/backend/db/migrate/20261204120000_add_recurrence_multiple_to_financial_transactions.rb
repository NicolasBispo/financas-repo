# frozen_string_literal: true

# Recurring templates that can be charged several times in the same month
# (e.g. therapy sessions): the template stays pending all month long and
# accepts any number of occurrences.
class AddRecurrenceMultipleToFinancialTransactions < ActiveRecord::Migration[8.1]
  def change
    add_column :financial_transactions, :recurrence_multiple, :boolean, default: false, null: false
  end
end
