# frozen_string_literal: true

class CreateBankBalanceCheckpoints < ActiveRecord::Migration[8.1]
  def change
    create_table :bank_balance_checkpoints do |t|
      t.references :user, null: false, foreign_key: true
      t.references :bank_account, null: false, foreign_key: true, index: false
      t.date :checked_on, null: false
      t.decimal :balance, precision: 14, scale: 2, null: false
      # What the app expected on that day before the real balance was typed in;
      # the gap is money that moved without being registered.
      t.decimal :expected_balance, precision: 14, scale: 2
      t.timestamps
    end
    add_index :bank_balance_checkpoints, %i[bank_account_id checked_on], unique: true
  end
end
