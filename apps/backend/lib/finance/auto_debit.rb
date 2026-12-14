# frozen_string_literal: true

module Finance
  # Settles débito automático charges whose debit day has arrived.
  #
  # The settings live on the source of the charge (the standalone transaction
  # itself, or the installment/recurring root of a part/occurrence). Only the
  # current and previous month are touched, so turning the flag on for an old
  # plan never rewrites its history.
  class AutoDebit
    TIME_ZONE = 'America/Sao_Paulo'
    PAYMENT_METHOD = 'DÉBITO AUTOMÁTICO'

    def self.call(scope, today: Time.current.in_time_zone(TIME_ZONE).to_date)
      new(scope, today).call
    end

    # Day the debit happens for a charge originally due on `date`.
    def self.debit_date(source, date)
      due = date.to_date
      return due if source.auto_debit_day.blank?

      Date.new(due.year, due.month, [source.auto_debit_day, due.end_of_month.day].min)
    end

    def initialize(scope, today)
      @scope = scope
      @today = today
    end

    def call
      settle_ledger + launch_recurring
    end

    private

    def settle_ledger
      sources = @scope.where(auto_debit: true).index_by(&:id)
      return 0 if sources.empty?

      due_items(sources.keys).count do |item|
        source = sources[item.parent_transaction_id] || sources[item.id]
        date = self.class.debit_date(source, item.date)
        next false if date > @today

        item.update_columns(
          is_paid: true,
          payment_date: noon(date),
          payment_method: PAYMENT_METHOD,
          bank_account_id: item.bank_account_id || source.bank_account_id,
          updated_at: Time.current
        )
        true
      end
    end

    def due_items(source_ids)
      window = (@today.beginning_of_month.prev_month.beginning_of_day)..(@today.end_of_month.end_of_day)
      @scope.ledger
            .where(is_paid: false, date: window)
            .where('financial_transactions.id IN (:ids) OR financial_transactions.parent_transaction_id IN (:ids)',
                   ids: source_ids)
            .to_a
    end

    def launch_recurring
      templates = recurring_templates
      return 0 if templates.empty?

      ids = templates.map(&:id)
      launched = month_occurrence_parent_ids(ids)
      skipped = RecurringPeriodSkip.where(recurring_template_id: ids, period_year: @today.year,
                                          period_month: @today.month).pluck(:recurring_template_id)

      templates.count do |template|
        next false if launched.include?(template.id) || skipped.include?(template.id)

        due = Date.new(@today.year, @today.month, template.date.day.clamp(1, @today.end_of_month.day))
        date = self.class.debit_date(template, due)
        next false if date > @today

        build_occurrence(template, date).save!
        true
      end
    end

    def recurring_templates
      @scope.where(kind: :recurring_root, auto_debit: true, recurrence_paused: false,
                   recurrence_multiple: false, recurrence_frequency: :monthly)
            .where(date: ..@today.end_of_month.end_of_day)
            .where('recurrence_end_date IS NULL OR recurrence_end_date >= ?', @today.beginning_of_month.beginning_of_day)
            .includes(:user, :transaction_category)
            .to_a
    end

    def month_occurrence_parent_ids(template_ids)
      FinancialTransaction.where(kind: :recurring_occurrence, parent_transaction_id: template_ids)
                          .where(date: @today.beginning_of_month.beginning_of_day..@today.end_of_month.end_of_day)
                          .distinct
                          .pluck(:parent_transaction_id)
    end

    def build_occurrence(template, date)
      FinancialTransaction.build_recurring_occurrence(
        user: template.user, description: template.description, amount: template.amount,
        category: template.transaction_category, parent: template,
        transaction_type: template.transaction_type, date: noon(date),
        currency_code: template.currency_code, is_paid: true,
        credit_card_id: template.credit_card_id,
        bank_account_id: template.bank_account_id, payment_method: PAYMENT_METHOD,
        payment_date: noon(date)
      )
    end

    def noon(date)
      Time.zone.local(date.year, date.month, date.day, 12)
    end
  end
end
