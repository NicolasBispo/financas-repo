# frozen_string_literal: true

module Finance
  # Creates a transfer between two of the user's accounts: an outgoing side on
  # `from` and an incoming side on `to`, linked to each other. Either account
  # may be nil when the money goes to / comes from an account the app doesn't
  # track, which leaves a single side.
  class Transfer
    CATEGORY = 'Transferência entre contas'

    def self.call(**)
      new(**).call
    end

    def initialize(user:, amount:, date:, from: nil, to: nil, description: nil, payment_method: nil, notes: nil)
      raise ArgumentError, 'Escolha ao menos uma conta.' if from.nil? && to.nil?
      raise ArgumentError, 'Escolha contas diferentes.' if from && from == to
      raise ArgumentError, 'Valor inválido.' unless amount.to_d.positive?

      @user = user
      @amount = amount.to_d
      @at = Time.zone.local(date.year, date.month, date.day, 12)
      @from = from
      @to = to
      @description = description.presence
      @payment_method = payment_method || 'TRANSFERÊNCIA'
      @notes = notes
    end

    def call
      FinancialTransaction.transaction do
        out = @from && side(@from, :expense, @description || "Transferência p/ #{@to&.name || 'outra conta'}")
        inc = @to && side(@to, :income, @description || "Transferência de #{@from&.name || 'outra conta'}")
        if out && inc
          out.update_columns(transfer_pair_id: inc.id)
          inc.update_columns(transfer_pair_id: out.id)
        end
        [out, inc].compact
      end
    end

    private

    def side(account, type, description)
      FinancialTransaction.create!(
        user: @user, description:, amount: @amount, transaction_type: type, kind: :standalone,
        transaction_category: category, date: @at, payment_date: @at, is_paid: true,
        currency_code: account.default_currency.presence || 'BRL', bank_account: account,
        transfer: true, payment_method: @payment_method, notes: @notes
      )
    end

    def category
      @category ||= @user.transaction_categories.where('lower(name) = ?', CATEGORY.downcase)
                         .first_or_create!(name: CATEGORY)
    end
  end
end
