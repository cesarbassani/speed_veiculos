-- Speed Veículos · Gestão comercial
-- Já aplicado no projeto speed_veiculos. Fica aqui como registro e para recriar
-- o banco em outro projeto (SQL Editor > New query > Run). Pode ser rodado de novo sem perder dados.

-- 1. Tabelas ---------------------------------------------------------------

create table if not exists public.importacoes (
  id            uuid primary key default gen_random_uuid(),
  mes           date not null unique,              -- primeiro dia do mês importado
  arquivo_nome  text not null,
  arquivo_path  text,                              -- caminho do backup no bucket "planilhas"
  linhas        integer not null default 0,
  criado_em     timestamptz not null default now(),
  criado_por    uuid default auth.uid()
);

create table if not exists public.lancamentos (
  id             uuid primary key default gen_random_uuid(),
  data           date not null,
  tipo           text not null check (tipo in ('financiamento', 'venda', 'repasse')),
  veiculo        text not null,
  placa          text not null default '',
  proprietario   text not null default '',
  comprador      text not null default '',
  valor          numeric(14,2),                    -- venda/financiamento; pode ficar vazio
  lucro          numeric(14,2) not null default 0,
  retorno        numeric(14,2) not null default 0,
  banco          text not null default '',
  vendedor       text not null default '',
  comissao       numeric(14,2) not null default 0, -- R$ vendedor
  loja           numeric(14,2) not null default 0,
  consignador    text not null default '',
  acerto         text not null default 'Pendente' check (acerto in ('Pendente', 'Parcial', 'Acertado')),
  obs            text not null default '',
  origem         text not null default 'manual' check (origem in ('manual', 'planilha')),
  importacao_id  uuid references public.importacoes(id) on delete cascade,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now()
);

create index if not exists lancamentos_data_idx on public.lancamentos (data desc);
create index if not exists lancamentos_importacao_idx on public.lancamentos (importacao_id);

create or replace function public.tocar_atualizado_em() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

drop trigger if exists lancamentos_atualizado_em on public.lancamentos;
create trigger lancamentos_atualizado_em before update on public.lancamentos
  for each row execute function public.tocar_atualizado_em();

-- 2. Acesso: somente administradores ----------------------------------------
-- Só quem está na tabela "admins" lê ou grava dados, mesmo que alguém consiga
-- criar uma conta no Auth. Para liberar um usuário criado no painel:
--   insert into public.admins (user_id) select id from auth.users where email = 'email@do.admin';

create table if not exists public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  criado_em  timestamptz not null default now()
);
alter table public.admins enable row level security;   -- sem políticas: ninguém acessa pela API
revoke all on public.admins from anon, authenticated;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()));
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

alter table public.importacoes enable row level security;
alter table public.lancamentos enable row level security;

drop policy if exists "admin_tudo" on public.importacoes;
create policy "admin_tudo" on public.importacoes
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "admin_tudo" on public.lancamentos;
create policy "admin_tudo" on public.lancamentos
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

revoke all on public.importacoes, public.lancamentos from anon;
grant select, insert, update, delete on public.importacoes, public.lancamentos to authenticated;

-- 3. Importação de um mês ---------------------------------------------------
-- Substitui apenas o que veio da planilha daquele mês. Lançamentos manuais
-- (origem = 'manual') não são tocados. Tudo acontece em uma única transação.

create or replace function public.importar_mes(
  p_mes date, p_arquivo_nome text, p_arquivo_path text, p_linhas jsonb
) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_mes date := date_trunc('month', p_mes)::date;
  v_id  uuid;
begin
  delete from importacoes where mes = v_mes;   -- apaga em cascata as linhas da planilha anterior

  insert into importacoes (mes, arquivo_nome, arquivo_path, linhas)
  values (v_mes, p_arquivo_nome, p_arquivo_path, jsonb_array_length(p_linhas))
  returning id into v_id;

  insert into lancamentos (data, tipo, veiculo, placa, proprietario, comprador, valor, lucro,
    retorno, banco, vendedor, comissao, loja, consignador, acerto, obs, origem, importacao_id)
  select x.data, x.tipo, x.veiculo, coalesce(x.placa, ''), coalesce(x.proprietario, ''),
    coalesce(x.comprador, ''), x.valor, coalesce(x.lucro, 0), coalesce(x.retorno, 0),
    coalesce(x.banco, ''), coalesce(x.vendedor, ''), coalesce(x.comissao, 0), coalesce(x.loja, 0),
    coalesce(x.consignador, ''), coalesce(x.acerto, 'Pendente'), coalesce(x.obs, ''), 'planilha', v_id
  from jsonb_to_recordset(p_linhas) as x(
    data date, tipo text, veiculo text, placa text, proprietario text, comprador text,
    valor numeric, lucro numeric, retorno numeric, banco text, vendedor text, comissao numeric,
    loja numeric, consignador text, acerto text, obs text);

  return v_id;
end $$;

revoke all on function public.importar_mes(date, text, text, jsonb) from public, anon;
grant execute on function public.importar_mes(date, text, text, jsonb) to authenticated;

-- 4. Backup das planilhas (bucket privado) ----------------------------------

insert into storage.buckets (id, name, public)
values ('planilhas', 'planilhas', false)
on conflict (id) do update set public = false;

drop policy if exists "planilhas_admin_ler" on storage.objects;
create policy "planilhas_admin_ler" on storage.objects
  for select to authenticated using (bucket_id = 'planilhas' and (select public.is_admin()));

drop policy if exists "planilhas_admin_enviar" on storage.objects;
create policy "planilhas_admin_enviar" on storage.objects
  for insert to authenticated with check (bucket_id = 'planilhas' and (select public.is_admin()));
-- Sem política de update/delete: os backups não podem ser sobrescritos nem apagados pelo app.
