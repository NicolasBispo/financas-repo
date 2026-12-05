# frozen_string_literal: true

describe 'Finance transactions' do
  let(:user) { create(:user) }
  let(:category) { create(:transaction_category, user:) }

  describe 'GET /api/v1/finance/transactions' do
    it 'requires authentication' do
      get '/api/v1/finance/transactions'
      expect(response).to have_http_status(:unauthorized)
    end

    it 'returns only the current user ledger entries' do
      mine = create(:financial_transaction, user:, transaction_category: category, date: Time.current)
      create(:financial_transaction) # another user

      get '/api/v1/finance/transactions',
          params: { start: 1.month.ago.iso8601, end: 1.month.from_now.iso8601 },
          headers: auth_headers

      expect(response).to have_http_status(:success)
      expect(json.map { |row| row[:id] }).to eq([mine.id])
    end
  end

  describe 'POST /api/v1/finance/transaction' do
    let(:params) do
      {
        description: 'Coffee',
        amount: 12.5,
        type: 'Expense',
        categoryId: category.id,
        currency: 'USD'
      }
    end

    it 'creates a standalone transaction for the current user' do
      expect {
        post '/api/v1/finance/transaction', params:, headers: auth_headers, as: :json
      }.to change(user.financial_transactions, :count).by(1)

      expect(response).to have_http_status(:created)
      expect(json[:description]).to eq('Coffee')
      expect(json[:type]).to eq('Expense')
      expect(json[:kind]).to eq('Standalone')
      expect(json[:categoryId]).to eq(category.id)
    end
  end
  describe 'PUT /api/v1/finance/transactions/:id/payment-settings' do
    let(:bank) { create(:bank_account, user:) }
    let(:root) do
      create(:financial_transaction, user:, transaction_category: category, kind: :installment_root,
                                     date: 1.year.ago, total_installments: 12)
    end
    let(:part) do
      create(:financial_transaction, user:, transaction_category: category, kind: :installment_part,
                                     parent_transaction: root, date: Time.current.beginning_of_month + 20.days)
    end

    it 'stores link and débito automático on the plan when edited from an installment' do
      put "/api/v1/finance/transactions/#{part.id}/payment-settings",
          params: { paymentUrl: 'servicos.prefeitura.sp.gov.br', autoDebit: true, autoDebitDay: 28, bankAccountId: bank.id },
          headers: auth_headers, as: :json

      expect(response).to have_http_status(:ok)
      root.reload
      expect(root.payment_url).to eq('https://servicos.prefeitura.sp.gov.br')
      expect(root.auto_debit).to be(true)
      expect(root.auto_debit_day).to eq(28)
      expect(response.parsed_body['settingsSourceId']).to eq(root.id)
    end

    it 'requires the linked account when turning débito automático on' do
      put "/api/v1/finance/transactions/#{part.id}/payment-settings",
          params: { autoDebit: true }, headers: auth_headers, as: :json

      expect(response).not_to have_http_status(:ok)
      expect(root.reload.auto_debit).to be(false)
    end
  end
end
