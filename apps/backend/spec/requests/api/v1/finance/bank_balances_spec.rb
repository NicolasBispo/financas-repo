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
