# frozen_string_literal: true

# A real balance read from the bank on a given day ("conferência de saldo").
# The app derives every other day's balance from the nearest checkpoint plus
# the paid entries linked to the account.
class BankBalanceCheckpoint < ApplicationRecord
  belongs_to :user
  belongs_to :bank_account

  validates :checked_on, presence: true, uniqueness: { scope: :bank_account_id }
  validates :balance, presence: true
end
