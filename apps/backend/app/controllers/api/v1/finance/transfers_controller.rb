# frozen_string_literal: true

module API
  module V1
    module Finance
      # Transfers between the user's own accounts.
      class TransfersController < BaseController
        # POST /finance/transfers { fromBankAccountId, toBankAccountId, amount, date, description }
        def create
          sides = ::Finance::Transfer.call(
            user: current_user,
            from: account(params[:fromBankAccountId]),
            to: account(params[:toBankAccountId]),
            amount: BigDecimal(params.require(:amount).to_s),
            date: Date.iso8601(params.require(:date).to_s[0, 10]),
            description: params[:description]
          )
          render json: sides.map { |t| ::Finance::TransactionSerializer.call(t) }, status: :created
        rescue Date::Error
          raise ArgumentError, 'Data inválida.'
        end

        # DELETE /finance/transfers/:id — removes both sides.
        def destroy
          current_user.financial_transactions.where(transfer: true).find(params[:id]).destroy!
          head :no_content
        end

        private

        def account(id)
          id.present? ? current_user.bank_accounts.find(id) : nil
        end
      end
    end
  end
end
