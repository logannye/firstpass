-- Both app revisions may process payments during the price change. Keep the
-- amount tied to the wording that each buyer accepted, including unfinished
-- checkouts, without changing any existing price, subscription, or payment.
alter table public.billing_renewing_subscriptions
  add constraint billing_renewing_plan_amount_cents_for_terms check (
    (terms_version = 'firstpass-renewing-step1-v1' and
      ((plan = 'monthly' and amount_cents = 900) or (plan = 'annual' and amount_cents = 8900)))
    or
    (terms_version = 'firstpass-renewing-step1-v2' and
      ((plan = 'monthly' and amount_cents = 900) or (plan = 'annual' and amount_cents = 9900)))
  );
