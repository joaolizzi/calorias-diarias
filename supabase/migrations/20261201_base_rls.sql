-- Garante Row Level Security nas tabelas base (profiles, food_entries, water_entries).
-- Execute no Supabase SQL Editor. Idempotente e seguro de rodar mesmo que
-- o RLS já esteja ativo: políticas antigas com outros nomes continuam valendo
-- (políticas permissivas se somam), estas só garantem o mínimo.
--
-- Para versionar o schema completo, exporte com:
--   supabase db dump --schema-only > supabase/migrations/00000000_base_schema.sql

-- ---------- profiles (chave = id do usuário) ----------
alter table public.profiles enable row level security;

drop policy if exists "nutrix_profiles_select_own" on public.profiles;
drop policy if exists "nutrix_profiles_insert_own" on public.profiles;
drop policy if exists "nutrix_profiles_update_own" on public.profiles;

create policy "nutrix_profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "nutrix_profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "nutrix_profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- ---------- food_entries ----------
alter table public.food_entries enable row level security;

drop policy if exists "nutrix_food_select_own" on public.food_entries;
drop policy if exists "nutrix_food_insert_own" on public.food_entries;
drop policy if exists "nutrix_food_update_own" on public.food_entries;
drop policy if exists "nutrix_food_delete_own" on public.food_entries;

create policy "nutrix_food_select_own" on public.food_entries
  for select using (auth.uid() = user_id);
create policy "nutrix_food_insert_own" on public.food_entries
  for insert with check (auth.uid() = user_id);
create policy "nutrix_food_update_own" on public.food_entries
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "nutrix_food_delete_own" on public.food_entries
  for delete using (auth.uid() = user_id);

-- ---------- water_entries ----------
alter table public.water_entries enable row level security;

drop policy if exists "nutrix_water_select_own" on public.water_entries;
drop policy if exists "nutrix_water_insert_own" on public.water_entries;
drop policy if exists "nutrix_water_update_own" on public.water_entries;
drop policy if exists "nutrix_water_delete_own" on public.water_entries;

create policy "nutrix_water_select_own" on public.water_entries
  for select using (auth.uid() = user_id);
create policy "nutrix_water_insert_own" on public.water_entries
  for insert with check (auth.uid() = user_id);
create policy "nutrix_water_update_own" on public.water_entries
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "nutrix_water_delete_own" on public.water_entries
  for delete using (auth.uid() = user_id);

-- ---------- conferência ----------
-- Depois de rodar, verifique se as 3 tabelas aparecem com rowsecurity = true:
-- select tablename, rowsecurity from pg_tables
-- where schemaname = 'public' and tablename in ('profiles','food_entries','water_entries');
--
-- E liste TODAS as políticas, para achar alguma antiga permissiva demais
-- (ex.: "using (true)"), que anularia estas:
-- select tablename, policyname, cmd, qual from pg_policies
-- where schemaname = 'public' order by tablename;
