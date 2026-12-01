-- Exercícios personalizados sincronizados com a conta (antes ficavam só no navegador).
-- Execute no Supabase SQL Editor. Idempotente.
alter table public.workout_plans
  add column if not exists custom_exercises jsonb not null default '[]'::jsonb;
