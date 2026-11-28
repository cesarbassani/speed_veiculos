-- Veículos — estoque e consignados
-- Já aplicado no projeto speed_veiculos. Fica aqui como registro.
-- Depende de supabase/schema.sql (is_admin e tocar_atualizado_em).

create table if not exists public.veiculos (
  id             uuid primary key default gen_random_uuid(),
  marca          text not null,
  modelo         text not null,
  ano_fab        integer,
  ano_mod        integer,
  cor            text not null default '',
  combustivel    text not null default 'Flex',
  km             integer,
  valor          numeric(14,2) not null,           -- valor pedido
  local          text not null default 'Pátio' check (local in ('Pátio', 'Com o cliente')),
  situacao       text not null default 'Disponível'
                 check (situacao in ('Disponível', 'Reservado', 'Vendido', 'Devolvido')),
  placa          text not null default '',
  dono           text not null default '',         -- dono / consignador; vazio se for da loja
  opcionais      text not null default '',
  obs            text not null default '',
  entrada        date default current_date,
  vendido_em     date,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now()
);

create index if not exists veiculos_situacao_idx on public.veiculos (situacao);

drop trigger if exists veiculos_atualizado_em on public.veiculos;
create trigger veiculos_atualizado_em before update on public.veiculos
  for each row execute function public.tocar_atualizado_em();

alter table public.veiculos enable row level security;

drop policy if exists "admin_tudo" on public.veiculos;
create policy "admin_tudo" on public.veiculos
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

revoke all on public.veiculos from anon;
grant select, insert, update, delete on public.veiculos to authenticated;

-- Ligação opcional entre o lançamento de venda e o veículo vendido.
-- Se o veículo for excluído, o lançamento continua existindo.
alter table public.lancamentos
  add column if not exists veiculo_id uuid references public.veiculos(id) on delete set null;
create index if not exists lancamentos_veiculo_idx on public.lancamentos (veiculo_id);
