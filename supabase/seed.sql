-- Optional SQL seed for 240 synthetic INR payment transactions
-- Note: Prefer `npm run db:seed` (`scripts/seed.ts`), which also seeds the 3 Supabase Auth demo users.

insert into public.transactions (
  transaction_reference,
  customer_reference,
  amount,
  currency,
  status,
  payment_method,
  failure_reason,
  retry_count,
  last_retry_at,
  created_at,
  updated_at
)
select
  'TXN-2026-' || lpad(gs::text, 4, '0'),
  'CUST-' || (1001 + ((gs * 37) % 140))::text,
  case
    when gs % 9 = 0 then round((52000 + (gs * 517 % 120000))::numeric, 2)
    when gs % 4 = 0 then round((12000 + (gs * 233 % 34000))::numeric, 2)
    else round((450 + (gs * 149 % 11000))::numeric, 2)
  end,
  'INR',
  case
    when gs <= 42 and gs % 3 = 0 then 'failed'
    when gs <= 42 and gs % 11 = 0 then 'pending'
    when gs % 4 = 1 then 'failed'
    when gs % 12 = 2 then 'pending'
    else 'success'
  end,
  (array['upi', 'upi', 'card', 'netbanking', 'wallet'])[1 + (gs % 5)],
  case
    when (gs <= 42 and gs % 3 = 0) or (gs > 42 and gs % 4 = 1) then
      (array[
        'BANK_TIMEOUT',
        'BANK_TIMEOUT',
        'GATEWAY_ERROR',
        'NETWORK_FAILURE',
        'INSUFFICIENT_FUNDS',
        'CARD_DECLINED',
        'INVALID_UPI_PIN',
        'DAILY_LIMIT_EXCEEDED'
      ])[1 + (gs % 8)]
    else null
  end,
  case
    when (gs <= 42 and gs % 3 = 0) or (gs > 42 and gs % 4 = 1) then
      case when gs % 10 = 0 then 3 when gs % 5 = 0 then 1 else 0 end
    else 0
  end,
  null,
  case
    when gs <= 42 then date_trunc('day', now()) + ((gs % 12) || ' hours')::interval
    when gs <= 120 then now() - ((1 + (gs % 6)) || ' days')::interval
    else now() - ((7 + (gs % 21)) || ' days')::interval
  end,
  now()
from generate_series(1, 240) as gs
on conflict (transaction_reference) do nothing;
