# frozen_string_literal: true

describe 'Finance bank balances' do
  let(:user) { create(:user) }
  let(:category) { create(:transaction_category, user:) }
  let(:bank) { create(:bank_account, user:, name: 'BB') }

  def paid(type, amount, on, account: bank)
    create(:financial_transaction, user:, transaction_category: category, bank_account: account,
                                   transaction_type: type, amount:, is_paid: true,
                                   date: Time.zone.parse("#{on} 12:00"), payment_date: Time.zone.parse("#{on} 12:00"))
  end

  it 'returns nil balance until the account is checked' do
    bank
    get '/api/v1/finance/banks/balances', params: { date: '2026-12-05' }, headers: auth_headers
    expect(response).to have_http_status(:success)
    expect(json.first[:balance]).to be_nil
  end

  it 'derives balances forward and backward from a checkpoint' do
    paid(:income, 4000, '2026-12-01')
    paid(:expense, 500, '2026-12-03')
    paid(:expense, 200, '2026-12-08')

    post "/api/v1/finance/banks/#{bank.id}/checkpoints",
         params: { date: '2026-12-05', balance: 10_000 }, headers: auth_headers, as: :json
    expect(response).to have_http_status(:created)
    expect(json[:lastCheckpoint][:expectedBalance]).to be_nil

    get '/api/v1/finance/banks/balances', params: { date: '2026-12-10', start: '2026-12-01' },
                                          headers: auth_headers
    row = json.first
    expect(row[:balance]).to eq(9800.0)
    expect(row[:openingBalance]).to eq(6500.0)
    expect(row[:periodIncome]).to eq(4000.0)
    expect(row[:periodExpense]).to eq(700.0)
  end

  it 'records the gap against what the app expected on a new checkpoint' do
    post "/api/v1/finance/banks/#{bank.id}/checkpoints",
         params: { date: '2026-12-01', balance: 1000 }, headers: auth_headers, as: :json
    paid(:expense, 300, '2026-12-02')

    post "/api/v1/finance/banks/#{bank.id}/checkpoints",
         params: { date: '2026-12-05', balance: 650 }, headers: auth_headers, as: :json

    expect(json[:lastCheckpoint]).to include(expectedBalance: 700.0, difference: -50.0)
    expect(json[:balance]).to eq(650.0)
  end

  it 'does not touch another user account' do
    other = create(:bank_account)
    post "/api/v1/finance/banks/#{other.id}/checkpoints",
         params: { date: '2026-12-01', balance: 1 }, headers: auth_headers, as: :json
    expect(response).to have_http_status(:not_found)
  end
end

describe 'Finance transfers' do
  let(:user) { create(:user) }
  let(:category) { create(:transaction_category, user:) }
  let(:inter) { create(:bank_account, user:, name: 'Inter') }
  let(:nubank) { create(:bank_account, user:, name: 'Nubank') }

  before do
    [[inter, 1000], [nubank, 0]].each do |bank, balance|
      bank.balance_checkpoints.create!(user:, checked_on: Date.new(2026, 11, 30), balance:)
    end
  end

  it 'moves money between accounts without counting as income or expense' do
    post '/api/v1/finance/transfers',
         params: { fromBankAccountId: inter.id, toBankAccountId: nubank.id, amount: 300, date: '2026-12-02' },
         headers: auth_headers, as: :json
    expect(response).to have_http_status(:created)
    expect(json.map { |t| t[:isTransfer] }).to eq([true, true])

    get '/api/v1/finance/banks/balances', params: { date: '2026-12-05' }, headers: auth_headers
    by_name = json.index_by { |row| row[:name] }
    expect(by_name['Inter']).to include(balance: 700.0, periodTransfers: -300.0, periodExpense: 0.0)
    expect(by_name['Nubank']).to include(balance: 300.0, periodTransfers: 300.0, periodIncome: 0.0)

    get '/api/v1/finance/summary', params: { start: '2026-12-01', end: '2026-12-31T23:59:59Z' }, headers: auth_headers
    expect(json).to include(totalIncome: 0.0, totalPurchases: 0.0)
  end

  it 'removes both sides together' do
    out, = Finance::Transfer.call(user:, from: inter, to: nubank, amount: 50, date: Date.new(2026, 12, 2))
    delete "/api/v1/finance/transfers/#{out.id}", headers: auth_headers
    expect(response).to have_http_status(:no_content)
    expect(user.financial_transactions.where(transfer: true)).to be_empty
  end
end
