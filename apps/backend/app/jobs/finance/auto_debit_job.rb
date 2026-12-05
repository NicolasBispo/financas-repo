# frozen_string_literal: true

module Finance
  # Hourly (GoodJob cron): marks débito automático charges as paid once their
  # debit day arrives, and launches auto-debit recurring bills of the month.
  class AutoDebitJob < ApplicationJob
    queue_as :default

    def perform
      ::Finance::AutoDebit.call(FinancialTransaction.all)
    end
  end
end
