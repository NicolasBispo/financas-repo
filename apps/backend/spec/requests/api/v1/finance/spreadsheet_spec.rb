# frozen_string_literal: true

describe 'Finance spreadsheet' do
  let(:user) { create(:user) }
  let(:food) { create(:transaction_category, user:, name: 'Comida') }
  let(:home) { create(:transaction_category, user:, name: 'Casa') }
  let!(:row) do
    create(:financial_transaction, user:, transaction_category: food, description: 'Pizza',
                                   amount: 52.9, date: Time.zone.local(2026, 12, 10, 12))
  end

  def update_payload(attrs = {})
    { debitName: 'Pizza', dueDate: row.date.iso8601, amount: 52.9, isPaid: false, currency: 'BRL' }.merge(attrs)
  end

  describe 'GET /api/v1/finance/spreadsheet' do
    it 'sends the category id and the transaction type of each row' do
      get '/api/v1/finance/spreadsheet', headers: auth_headers,
                                         params: { start: '2026-12-01T00:00:00Z', end: '2026-12-31T23:59:59Z' }

      expect(response).to have_http_status(:ok)
      expect(response.parsed_body.first).to include('categoryId' => food.id, 'categoryLabel' => 'Comida',
                                                    'transactionType' => 'Expense')
    end

    it 'labels both sides of a transfer as Transferência, never as Receita' do
      from, to = %w[A B].map { |name| user.bank_accounts.create!(name:, institution_name: name) }
      Finance::Transfer.call(user:, from:, to:, amount: 2000, date: Date.new(2026, 12, 14))
      period = { start: '2026-12-01T00:00:00Z', end: '2026-12-31T23:59:59Z' }

      get '/api/v1/finance/spreadsheet', headers: auth_headers, params: period.merge(types: 'Transferência')
      expect(response.parsed_body.pluck('transactionType')).to contain_exactly('Income', 'Expense')

      get '/api/v1/finance/spreadsheet', headers: auth_headers, params: period.merge(types: 'Receita')
      expect(response.parsed_body).to be_empty
    end
  end

  describe 'PUT /api/v1/finance/spreadsheet/:id' do
    it 'changes the category of the row' do
      put "/api/v1/finance/spreadsheet/#{row.id}",
          headers: auth_headers, params: update_payload(categoryId: home.id), as: :json

      expect(response).to have_http_status(:ok)
      expect(row.reload.transaction_category).to eq(home)
    end

    it 'keeps the category when categoryId is not sent' do
      put "/api/v1/finance/spreadsheet/#{row.id}",
          headers: auth_headers, params: update_payload(debitName: 'Pizza G'), as: :json

      expect(response).to have_http_status(:ok)
      expect(row.reload).to have_attributes(description: 'Pizza G', transaction_category: food)
    end

    it "refuses another user's category" do
      other = create(:transaction_category, user: create(:user), name: 'Outra')

      put "/api/v1/finance/spreadsheet/#{row.id}",
          headers: auth_headers, params: update_payload(categoryId: other.id), as: :json

      expect(response).to have_http_status(:not_found)
      expect(row.reload.transaction_category).to eq(food)
    end
  end
end
