# frozen_string_literal: true

module Finance
  # Balance of each bank account on any day, anchored on the real balances the
  # user typed in (checkpoints). From the nearest checkpoint it walks forward
  # (or backward) through the paid entries linked to the account, dated by
  # payment date (falling back to the due date).
  #
  # A checkpoint on day D is the balance at the end of D, so entries paid on D
  # are already inside it.
  class BankBalances
    Movement = Struct.new(:bank_account_id, :on, :signed_amount, :transfer)

    def initialize(user)
      @user = user
      @accounts = user.bank_accounts.order(:name).to_a
      @checkpoints = user.bank_balance_checkpoints.order(:checked_on).to_a.group_by(&:bank_account_id)
      @movements = load_movements.group_by(&:bank_account_id)
    end

    attr_reader :accounts

    def checkpoints_for(account)
      @checkpoints.fetch(account.id, [])
    end

    # nil when the account has never been checked.
    def balance_at(account, date, ignore_checkpoint: nil)
      checkpoints = checkpoints_for(account).reject { |c| c == ignore_checkpoint }
      anchor = checkpoints.rfind { |c| c.checked_on <= date } || checkpoints.first
      return unless anchor

      day = anchor.checked_on
      return anchor.balance + net(account, day + 1, date) if day <= date

      anchor.balance - net(account, date + 1, day)
    end

    # Income, expense and net transfers of the account in [from, to].
    def flow(account, from, to)
      moves = @movements.fetch(account.id, []).select { |m| m.on.between?(from, to) }
      regular, transfers = moves.partition { |m| !m.transfer }
      {
        income: regular.select { |m| m.signed_amount.positive? }.sum(BigDecimal('0'), &:signed_amount),
        expense: -regular.select { |m| m.signed_amount.negative? }.sum(BigDecimal('0'), &:signed_amount),
        transfers: transfers.sum(BigDecimal('0'), &:signed_amount)
      }
    end

    private

    # Net movement of the account in [from, to].
    def net(account, from, to)
      @movements.fetch(account.id, []).select { |m| m.on.between?(from, to) }.sum(BigDecimal('0'), &:signed_amount)
    end

    def load_movements
      @user.financial_transactions.ledger
           .where(is_paid: true)
           .where.not(bank_account_id: nil)
           .pluck(:bank_account_id, :transaction_type, :amount, :payment_date, :date, :transfer)
           .map do |bank_id, type, amount, paid_at, date, transfer|
             signed = type == 'income' ? amount : -amount
             Movement.new(bank_id, (paid_at || date).to_date, signed, transfer)
           end
    end
  end
end
