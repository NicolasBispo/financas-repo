# frozen_string_literal: true

describe Finance::AutoDebit do
  let(:user) { create(:user) }
  let(:category) { create(:transaction_category, user:) }
  let(:bank) { create(:bank_account, user:) }
  let(:today) { Date.new(2026, 12, 10) }

  def tx(attrs)
    create(:financial_transaction, {
      user:, transaction_category: category, description: 'IPTU', amount: 100,
      transaction_type: :expense, currency_code: 'BRL'
    }.merge(attrs))
  end

  def installment_plan(auto_debit_day: 10)
    root = tx(kind: :installment_root, date: Time.utc(2026, 1, 1), total_installments: 12,
              auto_debit: true, auto_debit_day:, bank_account: bank)
    parts = [11, 12].map do |month|
      tx(kind: :installment_part, parent_transaction: root, installment_number: month,
         date: Time.utc(2026, month, 1), is_paid: false)
    end
    [root, parts]
  end

  def run(on: today)
    described_class.call(user.financial_transactions, today: on)
  end

  it 'pays the installment once the debit day arrives, with the linked account' do
    _root, parts = installment_plan

    run(on: Date.new(2026, 12, 9))
    expect(parts.last.reload.is_paid).to be(false)

    run
    december = parts.last.reload
    expect(december.is_paid).to be(true)
    expect(december.payment_method).to eq('DÉBITO AUTOMÁTICO')
    expect(december.bank_account_id).to eq(bank.id)
    expect(december.payment_date.to_date).to eq(today)
  end

  it 'also settles the previous month but never older history' do
    root = tx(kind: :installment_root, date: Time.utc(2026, 1, 1), auto_debit: true, bank_account: bank)
    old = tx(kind: :installment_part, parent_transaction: root, date: Time.utc(2026, 9, 1), is_paid: false)
    last_month = tx(kind: :installment_part, parent_transaction: root, date: Time.utc(2026, 11, 1), is_paid: false)

    run

    expect(last_month.reload.is_paid).to be(true)
    expect(old.reload.is_paid).to be(false)
  end

  it 'ignores plans without débito automático' do
    root = tx(kind: :installment_root, date: Time.utc(2026, 1, 1))
    part = tx(kind: :installment_part, parent_transaction: root, date: Time.utc(2026, 12, 1), is_paid: false)

    run

    expect(part.reload.is_paid).to be(false)
  end

  it 'launches the auto-debit recurring bill of the month already paid' do
    template = tx(kind: :recurring_root, recurrence_frequency: :monthly, date: Time.utc(2026, 1, 8),
                  auto_debit: true, bank_account: bank)

    expect { run }.to change { template.child_transactions.count }.by(1)
    occurrence = template.child_transactions.last
    expect(occurrence.is_paid).to be(true)
    expect(occurrence.date.to_date).to eq(Date.new(2026, 12, 8))

    expect { run }.not_to(change { template.child_transactions.count })
  end
end
