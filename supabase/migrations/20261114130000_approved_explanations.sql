-- Private like items.answer: no new browser grants or RLS policies.
-- Nullable until the owner's approved, revision-bound content is imported.
alter table public.items add column explanation jsonb
  check (explanation is null or (
    jsonb_typeof(explanation) = 'object' and
    explanation ?& array['status','questionHash','text','reviewedBy','reviewedAt','source'] and
    explanation->>'status' = 'approved' and
    explanation->>'questionHash' ~ '^[a-f0-9]{64}$' and
    jsonb_typeof(explanation->'text') = 'string' and length(btrim(explanation->>'text')) between 1 and 20000 and
    jsonb_typeof(explanation->'reviewedBy') = 'string' and length(btrim(explanation->>'reviewedBy')) between 1 and 500 and
    jsonb_typeof(explanation->'source') = 'string' and length(btrim(explanation->>'source')) between 1 and 500 and
    jsonb_typeof(explanation->'reviewedAt') = 'string'
  ) is true);
