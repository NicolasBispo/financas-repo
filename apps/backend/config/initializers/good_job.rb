# frozen_string_literal: true

Rails.application.configure do
  # Don't depend on transactions
  config.good_job.enqueue_after_transaction_commit = true
  # Prioritize the queue high over the rest
  config.good_job.queues = 'high,*'
  # Jobs run inside the web process (no separate worker container).
  config.good_job.execution_mode = :async if Rails.env.production?
  config.good_job.enable_cron = Rails.env.production?
  config.good_job.cron = {
    finance_auto_debit: {
      cron: '5 * * * *',
      class: 'Finance::AutoDebitJob',
      description: 'Dá baixa nas contas em débito automático quando chega o dia'
    }
  }
end
