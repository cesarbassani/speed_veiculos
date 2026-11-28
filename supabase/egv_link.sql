-- EGV — link para o cliente preencher a ficha (sem login)
-- Já aplicado no projeto speed_veiculos. Fica aqui como registro.
-- Depende de supabase/schema.sql (is_admin) e supabase/egv.sql.

-- 1. Convites: um por link. Guardamos só o hash do código; o código em si
--    existe apenas no link enviado ao cliente.
create table if not exists public.egv_convites (
  id             uuid primary key default gen_random_uuid(),
  token_hash     text not null unique,
  cliente        text not null,
  celular        text not null default '',
  vendedor       text not null default '',
  expira_em      timestamptz not null,
  status         text not null default 'Aguardando' check (status in ('Aguardando', 'Preenchido')),
  preenchido_em  timestamptz,
  criado_em      timestamptz not null default now(),
  criado_por     uuid default auth.uid()
);

-- 2. Área de espera: o que o cliente enviou, antes da conferência.
create table if not exists public.egv_recebidas (
  id               uuid primary key default gen_random_uuid(),
  convite_id       uuid references public.egv_convites(id) on delete set null,
  cliente_convite  text not null default '',
  vendedor         text not null default '',
  dados            jsonb not null,
  enviado_em       timestamptz not null default now()
);
create index if not exists egv_recebidas_enviado_idx on public.egv_recebidas (enviado_em desc);

alter table public.egv_convites enable row level security;
alter table public.egv_recebidas enable row level security;

drop policy if exists "admin_tudo" on public.egv_convites;
create policy "admin_tudo" on public.egv_convites
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "admin_tudo" on public.egv_recebidas;
create policy "admin_tudo" on public.egv_recebidas
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Visitante sem login não toca em nenhuma das duas tabelas.
revoke all on public.egv_convites, public.egv_recebidas from anon;
grant select, insert, update, delete on public.egv_convites, public.egv_recebidas to authenticated;

-- 3. Funções de apoio -------------------------------------------------------

create or replace function public.egv_token_hash(p_token text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
$$;

create or replace function public.egv_cpf_valido(p text) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  d   text := regexp_replace(coalesce(p, ''), '\D', '', 'g');
  s   int;
  i   int;
  dv1 int;
  dv2 int;
begin
  if length(d) <> 11 or d ~ '^(\d)\1{10}$' then return false; end if;
  s := 0;
  for i in 1..9 loop s := s + substr(d, i, 1)::int * (11 - i); end loop;
  dv1 := (s * 10) % 11; if dv1 = 10 then dv1 := 0; end if;
  s := 0;
  for i in 1..10 loop s := s + substr(d, i, 1)::int * (12 - i); end loop;
  dv2 := (s * 10) % 11; if dv2 = 10 then dv2 := 0; end if;
  return dv1 = substr(d, 10, 1)::int and dv2 = substr(d, 11, 1)::int;
end $$;

-- 4. O que a página pública pode fazer: só estas duas chamadas ---------------

-- 4a. Conferir se o link vale. Devolve apenas o primeiro nome, nada mais.
create or replace function public.egv_convite_ver(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  c public.egv_convites;
begin
  if p_token is null or length(p_token) not between 32 and 128 then
    return jsonb_build_object('valido', false);
  end if;
  select * into c from public.egv_convites where token_hash = public.egv_token_hash(p_token);
  if not found or c.status <> 'Aguardando' or c.expira_em < now() then
    return jsonb_build_object('valido', false);
  end if;
  return jsonb_build_object('valido', true, 'primeiro_nome', split_part(c.cliente, ' ', 1));
end $$;

-- 4b. Enviar os dados. Só grava: nunca devolve dados. Revalida tudo no servidor,
--     aceita apenas os campos conhecidos e inutiliza o link ao final.
create or replace function public.egv_convite_enviar(p_token text, p_dados jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  c      public.egv_convites;
  limpo  jsonb := '{}'::jsonb;
  k      text;
  v      text;
  textos constant text[] := array[
    'nome', 'cpf', 'rg', 'email', 'mae', 'pai', 'naturalidade', 'estado_civil', 'endereco', 'numero',
    'bairro', 'cidade', 'uf', 'cep', 'tempo_residencia', 'telefone_fixo', 'celular', 'empresa',
    'empresa_telefone', 'empresa_endereco', 'empresa_numero', 'empresa_bairro', 'empresa_cep',
    'cargo', 'tempo_servico'];
begin
  if p_token is null or length(p_token) not between 32 and 128 then return false; end if;
  if p_dados is null or jsonb_typeof(p_dados) <> 'object' or pg_column_size(p_dados) > 20000 then
    return false;
  end if;

  select * into c from public.egv_convites
   where token_hash = public.egv_token_hash(p_token) for update;
  if not found or c.status <> 'Aguardando' or c.expira_em < now() then return false; end if;

  foreach k in array textos loop
    v := btrim(coalesce(p_dados ->> k, ''));
    if length(v) > 200 then return false; end if;
    limpo := limpo || jsonb_build_object(k, v);
  end loop;
  foreach k in array array['rg_emissao', 'nascimento'] loop
    v := btrim(coalesce(p_dados ->> k, ''));
    if v <> '' and v !~ '^\d{4}-\d{2}-\d{2}$' then return false; end if;
    limpo := limpo || jsonb_build_object(k, nullif(v, ''));
  end loop;
  foreach k in array array['salario', 'outras_rendas'] loop
    v := btrim(coalesce(p_dados ->> k, ''));
    if v <> '' and v !~ '^\d{1,10}(\.\d{1,2})?$' then return false; end if;
    limpo := limpo || jsonb_build_object(k, case when v = '' then null else v::numeric end);
  end loop;

  if (limpo ->> 'nome') = '' or (limpo ->> 'celular') = '' or (limpo ->> 'nascimento') is null then
    return false;
  end if;
  if not public.egv_cpf_valido(limpo ->> 'cpf') then return false; end if;

  insert into public.egv_recebidas (convite_id, cliente_convite, vendedor, dados)
  values (c.id, c.cliente, c.vendedor, limpo);
  update public.egv_convites set status = 'Preenchido', preenchido_em = now() where id = c.id;
  return true;
end $$;

-- 5. Limpeza: apaga links vencidos há mais de 30 dias que nunca foram usados.
--    O app chama ao abrir a aba EGV. Roda com a permissão de quem chama (admin).
create or replace function public.egv_limpar_vencidos() returns integer
language plpgsql security invoker set search_path = '' as $$
declare n integer;
begin
  delete from public.egv_convites
   where status = 'Aguardando' and expira_em < now() - interval '30 days';
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.egv_token_hash(text), public.egv_cpf_valido(text),
  public.egv_convite_ver(text), public.egv_convite_enviar(text, jsonb),
  public.egv_limpar_vencidos() from public, anon, authenticated;
grant execute on function public.egv_convite_ver(text), public.egv_convite_enviar(text, jsonb) to anon, authenticated;
grant execute on function public.egv_limpar_vencidos() to authenticated;
