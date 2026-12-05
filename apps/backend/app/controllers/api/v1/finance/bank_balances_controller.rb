# frozen_string_literal: true

module API
  module V1
    module Finance
      # Account balances anchored on real balances typed in by the user.
      class BankBalancesController < BaseController
        # GET /finance/banks/balances?date=YYYY-MM-DD&start=YYYY-MM-DD
        #   date  – day the balance is shown for (default: today)
        #   start – first day of the period; the opening balance is the end of
        #           the day before it (default: first day of date's month)
        def index
          date = parse_day(params[:date]) || today
          start = parse_day(params[:start]) || date.beginning_of_month
          balances = ::Finance::BankBalances.new(current_user)

          render json: balances.accounts.map { |account| row(balances, account, date, start) }
        end

        # POST /finance/banks/:bank_id/checkpoints { date, balance }
        def create
          account = current_user.bank_accounts.find(params[:bank_id])
          date = parse_day(params[:date]) || today
          raise ArgumentError, 'Informe o saldo.' if params[:balance].blank?

          checkpoint = account.balance_checkpoints.find_or_initialize_by(checked_on: date)
          expected = ::Finance::BankBalances.new(current_user)
                                            .balance_at(account, date, ignore_checkpoint: checkpoint)
          checkpoint.update!(user: current_user, balance: BigDecimal(params[:balance].to_s),
                             expected_balance: expected)

          balances = ::Finance::BankBalances.new(current_user)
          render json: row(balances, account, date, date.beginning_of_month), status: :created
        end

        # DELETE /finance/banks/:bank_id/checkpoints/:id
        def destroy
          account = current_user.bank_accounts.find(params[:bank_id])
          account.balance_checkpoints.find(params[:id]).destroy!
          head :no_content
        end

        private

        def row(balances, account, date, start)
          checkpoints = balances.checkpoints_for(account)
          last = checkpoints.rfind { |c| c.checked_on <= date } || checkpoints.last
          flow = balances.flow(account, start, date)
          {
            bankAccountId: account.id,
            name: account.name,
            colorHex: account.color_hex,
            date: date.iso8601,
            balance: balances.balance_at(account, date)&.to_f,
            openingBalance: balances.balance_at(account, start - 1)&.to_f,
            periodIncome: flow[:income].to_f,
            periodExpense: flow[:expense].to_f,
            periodTransfers: flow[:transfers].to_f,
            lastCheckpoint: last && checkpoint_json(last),
            checkpoints: checkpoints.last(6).reverse.map { |c| checkpoint_json(c) }
          }
        end

        def checkpoint_json(checkpoint)
          {
            id: checkpoint.id,
            date: checkpoint.checked_on.iso8601,
            balance: checkpoint.balance.to_f,
            expectedBalance: checkpoint.expected_balance&.to_f,
            difference: checkpoint.expected_balance && (checkpoint.balance - checkpoint.expected_balance).to_f
          }
        end

        def parse_day(value)
          Date.iso8601(value.to_s[0, 10]) if value.present?
        rescue Date::Error
          raise ArgumentError, 'Data inválida.'
        end

        def today
          Time.current.in_time_zone('America/Sao_Paulo').to_date
        end
      end
    end
  end
end
