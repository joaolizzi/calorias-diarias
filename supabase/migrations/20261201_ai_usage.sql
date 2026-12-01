-- Cota diária de uso da IA por usuário.
-- Execute no Supabase SQL Editor. Idempotente.
--
-- O contador só é alterado pela função consume_ai_quota (security definer),
-- que usa auth.uid(); o usuário não consegue escrever na tabela diretamente.

create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  count integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.ai_usage enable row level security;

drop policy if exists "ai_usage_select_own" on public.ai_usage;
create policy "ai_usage_select_own"
  on public.ai_usage for select
  using (auth.uid() = user_id);

-- Sem políticas de insert/update/delete: escrita só via função abaixo.

create or replace function public.consume_ai_quota(p_cost integer default 1, p_limit integer default 150)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_day date := (now() at time zone 'America/Sao_Paulo')::date;
  v_cost integer := greatest(1, least(coalesce(p_cost, 1), 10));
  v_limit integer := greatest(1, coalesce(p_limit, 150));
  v_count integer;
begin
  if v_uid is null then
    return jsonb_build_object('allowed', false, 'used', 0, 'limit', v_limit);
  end if;

  insert into public.ai_usage as u (user_id, day, count)
  values (v_uid, v_day, v_cost)
  on conflict (user_id, day)
  do update set count = u.count + v_cost, updated_at = now()
    where u.count + v_cost <= v_limit
  returning u.count into v_count;

  -- Nenhuma linha retornada = o update foi barrado pelo limite.
  if v_count is null then
    select count into v_count from public.ai_usage where user_id = v_uid and day = v_day;
    return jsonb_build_object('allowed', false, 'used', coalesce(v_count, 0), 'limit', v_limit);
  end if;

  -- Primeira chamada do dia com custo acima do limite.
  if v_count > v_limit then
    return jsonb_build_object('allowed', false, 'used', v_count, 'limit', v_limit);
  end if;

  return jsonb_build_object('allowed', true, 'used', v_count, 'limit', v_limit);
end;
$$;

revoke all on function public.consume_ai_quota(integer, integer) from public, anon;
grant execute on function public.consume_ai_quota(integer, integer) to authenticated;

-- Limpeza opcional de registros antigos (pode rodar de vez em quando):
-- delete from public.ai_usage where day < current_date - interval '90 days';
