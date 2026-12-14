# frozen_string_literal: true

describe 'Finance recurring' do
  let(:user) { create(:user) }
  let(:category) { create(:transaction_category, user:) }

  def recurring_root(attrs = {})
    create(
      :financial_transaction,
      {
        user:,
        transaction_category: category,
        description: 'Internet',
        amount: 97.0,
        date: 1.month.ago,
        kind: :recurring_root,
        recurrence_frequency: :monthly,
        transaction_type: :expense,
        currency_code: 'BRL'
      }.merge(attrs)
    )
  end

  describe 'GET /api/v1/finance/recurring' do
    it 'requires authentication' do
      get '/api/v1/finance/recurring'
      expect(response).to have_http_status(:unauthorized)
    end

    it 'returns only the current user recurring templates' do
      mine = recurring_root
      other_user = create(:user)
      other_category = create(:transaction_category, user: other_user)
      create(
        :financial_transaction,
        user: other_user,
        transaction_category: other_category,
        description: 'Other',
        amount: 10,
        date: Time.current,
        kind: :recurring_root,
        recurrence_frequency: :monthly
      )

      get '/api/v1/finance/recurring', headers: auth_headers

      expect(response).to have_http_status(:success)
      expect(json.map { |row| row[:id] }).to eq([mine.id])
      expect(json.first[:description]).to eq('Internet')
      expect(json.first[:frequency]).to eq('Monthly')
    end
  end

  describe 'PUT /api/v1/finance/recurring/:id' do
    it 'updates a recurring template' do
      root = recurring_root

      put "/api/v1/finance/recurring/#{root.id}",
          params: { description: 'Internet JP', amount: 100.0 },
          headers: auth_headers,
          as: :json

      expect(response).to have_http_status(:success)
      expect(json[:description]).to eq('Internet JP')
      expect(json[:amount]).to eq(100.0)
      expect(root.reload.description).to eq('Internet JP')
    end
  end

  describe 'DELETE /api/v1/finance/recurring/:id' do
    it 'removes the template and its occurrences' do
      root = recurring_root
      occurrence = create(
        :financial_transaction,
        user:,
        transaction_category: category,
        description: 'Internet',
        amount: 97.0,
        date: Time.current,
        kind: :recurring_occurrence,
        parent_transaction: root,
        transaction_type: :expense
      )

      expect {
        delete "/api/v1/finance/recurring/#{root.id}", headers: auth_headers
      }.to change(user.financial_transactions, :count).by(-2)

      expect(response).to have_http_status(:no_content)
      expect(FinancialTransaction.exists?(root.id)).to be(false)
      expect(FinancialTransaction.exists?(occurrence.id)).to be(false)
    end

    it 'removes a template that has skipped months' do
      root = recurring_root
      skip = RecurringPeriodSkip.create!(user:, recurring_template: root,
                                         period_year: Date.current.year, period_month: Date.current.month)

      delete "/api/v1/finance/recurring/#{root.id}", headers: auth_headers

      expect(response).to have_http_status(:no_content)
      expect(FinancialTransaction.exists?(root.id)).to be(false)
      expect(RecurringPeriodSkip.exists?(skip.id)).to be(false)
    end
  end

  describe 'GET /api/v1/finance/recurring/pending after finishing a template' do
    it 'hides the template in the month after its end date' do
      root = recurring_root(recurrence_end_date: Time.utc(2026, 12, 31, 23, 59, 59), date: Time.utc(2026, 11, 10))

      get '/api/v1/finance/recurring/pending', headers: auth_headers,
                                               params: { start: '2026-12-01T00:00:00.000Z', end: '2026-12-31T23:59:59.000Z' }
      expect(response.parsed_body.pluck('templateId')).to include(root.id)

      get '/api/v1/finance/recurring/pending', headers: auth_headers,
                                               params: { start: '2027-01-01T00:00:00.000Z', end: '2027-01-31T23:59:59.000Z' }
      expect(response.parsed_body.pluck('templateId')).not_to include(root.id)
    end
  end
  describe 'POST /api/v1/finance/recurring/occurrence' do
    it 'launches the occurrence already paid when isPaid is sent' do
      root = recurring_root

      post '/api/v1/finance/recurring/occurrence',
           params: { templateId: root.id, amount: 99.9, dueDate: Time.current.iso8601, isPaid: true },
           headers: auth_headers, as: :json

      expect(response).to have_http_status(:created)
      occurrence = root.child_transactions.last
      expect(occurrence.is_paid).to be(true)
      expect(occurrence.payment_date).to be_present
      expect(occurrence.amount).to eq(99.9)
    end

    it 'keeps expense occurrences unpaid by default' do
      root = recurring_root

      post '/api/v1/finance/recurring/occurrence',
           params: { templateId: root.id, amount: 97, dueDate: Time.current.iso8601 },
           headers: auth_headers, as: :json

      expect(response).to have_http_status(:created)
      expect(root.child_transactions.last.is_paid).to be(false)
    end
  end
  describe 'recurring templates charged several times per month' do
    let(:period) { { start: Time.current.beginning_of_month.iso8601, end: Time.current.end_of_month.iso8601 } }

    def launch(root, day)
      post '/api/v1/finance/recurring/occurrence',
           params: { templateId: root.id, amount: 150, dueDate: Time.current.change(day:).iso8601, isPaid: true },
           headers: auth_headers, as: :json
    end

    it 'accepts several occurrences in the same month' do
      root = recurring_root(recurrence_multiple: true)

      launch(root, 3)
      launch(root, 10)

      expect(response).to have_http_status(:created)
      expect(root.child_transactions.count).to eq(2)
    end

    it 'keeps the template pending after an occurrence, unlike a regular one' do
      multi = recurring_root(description: 'Fono', recurrence_multiple: true)
      single = recurring_root(description: 'Internet')
      launch(multi, 3)
      launch(single, 3)

      get '/api/v1/finance/recurring/pending', params: period, headers: auth_headers

      ids = response.parsed_body.pluck('templateId')
      expect(ids).to include(multi.id)
      expect(ids).not_to include(single.id)
      expect(response.parsed_body.find { |i| i['templateId'] == multi.id }['multiplePerMonth']).to be(true)
    end

    it 'toggles the flag through update' do
      root = recurring_root

      put "/api/v1/finance/recurring/#{root.id}", params: { multiplePerMonth: true }, headers: auth_headers, as: :json

      expect(response).to have_http_status(:ok)
      expect(root.reload.recurrence_multiple).to be(true)
      expect(response.parsed_body['multiplePerMonth']).to be(true)
    end
  end

  describe 'fixed bills linked to a credit card' do
    let(:card) { create(:credit_card, user:, name: 'Nubank') }

    it 'creates a template on the card and returns it in the list' do
      post '/api/v1/finance/recurring',
           params: { description: 'Netflix', amount: 55.9, type: 'Expense', frequency: 'Monthly',
                     startDate: Time.current.iso8601, categoryId: category.id, creditCardId: card.id },
           headers: auth_headers, as: :json

      expect(response).to have_http_status(:created)
      expect(json[:creditCardId]).to eq(card.id)

      get '/api/v1/finance/recurring', headers: auth_headers
      expect(json.first).to include(creditCardId: card.id, creditCardName: 'Nubank')
    end

    it 'ignores the card on income templates' do
      post '/api/v1/finance/recurring',
           params: { description: 'Salário', amount: 5000, type: 'Income', frequency: 'Monthly',
                     startDate: Time.current.iso8601, categoryId: category.id, creditCardId: card.id },
           headers: auth_headers, as: :json

      expect(response).to have_http_status(:created)
      expect(json[:creditCardId]).to be_nil
    end

    it "rejects another user's card" do
      other_card = create(:credit_card)

      post '/api/v1/finance/recurring',
           params: { description: 'Netflix', amount: 55.9, type: 'Expense', frequency: 'Monthly',
                     startDate: Time.current.iso8601, categoryId: category.id, creditCardId: other_card.id },
           headers: auth_headers, as: :json

      expect(response).to have_http_status(:not_found)
    end

    it 'launches occurrences on the card so they show up on its invoice' do
      root = recurring_root(credit_card: card)

      get '/api/v1/finance/recurring/pending',
          params: { start: Time.current.beginning_of_month.iso8601, end: Time.current.end_of_month.iso8601 },
          headers: auth_headers
      expect(json.first).to include(templateId: root.id, creditCardId: card.id, creditCardName: 'Nubank')

      post '/api/v1/finance/recurring/occurrence',
           params: { templateId: root.id, amount: 97, dueDate: Time.current.iso8601 },
           headers: auth_headers, as: :json
      expect(response).to have_http_status(:created)
      expect(json[:creditCardId]).to eq(card.id)

      get "/api/v1/finance/credit-cards/#{card.id}/summary",
          params: { year: Time.current.year, month: Time.current.month },
          headers: auth_headers
      expect(json[:totalAmount]).to eq(97.0)
    end

    it 'moves the open occurrences of this month when the card is linked later' do
      root = recurring_root
      open_now = create(:financial_transaction, user:, transaction_category: category, description: 'Internet',
                                                amount: 97, date: Time.current, kind: :recurring_occurrence,
                                                parent_transaction: root, is_paid: false)
      paid_now = create(:financial_transaction, user:, transaction_category: category, description: 'Internet',
                                                amount: 97, date: Time.current, kind: :recurring_occurrence,
                                                parent_transaction: root, is_paid: true)
      past = create(:financial_transaction, user:, transaction_category: category, description: 'Internet',
                                            amount: 97, date: 2.months.ago, kind: :recurring_occurrence,
                                            parent_transaction: root, is_paid: false)

      put "/api/v1/finance/recurring/#{root.id}",
          params: { creditCardId: card.id }, headers: auth_headers, as: :json

      expect(response).to have_http_status(:success)
      expect(json[:creditCardId]).to eq(card.id)
      expect(open_now.reload.credit_card_id).to eq(card.id)
      expect(paid_now.reload.credit_card_id).to be_nil
      expect(past.reload.credit_card_id).to be_nil

      put "/api/v1/finance/recurring/#{root.id}",
          params: { creditCardId: nil }, headers: auth_headers, as: :json

      expect(json[:creditCardId]).to be_nil
      expect(open_now.reload.credit_card_id).to be_nil
    end

    it 'drops the card when the template becomes income' do
      root = recurring_root(credit_card: card)

      put "/api/v1/finance/recurring/#{root.id}",
          params: { type: 'Income' }, headers: auth_headers, as: :json

      expect(json[:creditCardId]).to be_nil
    end
  end
end
