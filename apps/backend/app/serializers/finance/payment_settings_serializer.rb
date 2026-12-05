# frozen_string_literal: true

module Finance
  # Payment link + débito automático settings of a bill's source (standalone
  # transaction, installment root or recurring template).
  class PaymentSettingsSerializer
    def self.call(source)
      {
        settingsSourceId: source.id,
        paymentUrl: source.payment_url,
        autoDebit: source.auto_debit,
        autoDebitDay: source.auto_debit_day,
        autoDebitBankAccountId: source.bank_account_id,
        autoDebitBankName: source.auto_debit ? source.bank_account&.name : nil
      }
    end
  end
end
