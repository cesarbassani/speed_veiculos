-- EGV — Empréstimo com garantia de veículo
-- Já aplicado no projeto speed_veiculos. Fica aqui como registro.
-- Depende de supabase/schema.sql (função is_admin e tocar_atualizado_em).

create table if not exists public.egv_fichas (
  id                 uuid primary key default gen_random_uuid(),
  data               date not null default current_date,
  status             text not null default 'Em andamento'
                     check (status in ('Em andamento', 'Aprovado', 'Aprovado/Negociado', 'Recusado')),
  -- veículo e proposta
  veiculo            text not null default '',
  placa              text not null default '',
  banco              text not null default '',
  vendedor           text not null default '',
  valor_solicitado   numeric(14,2),
  valor_aprovado     numeric(14,2),
  -- dados pessoais
  nome               text not null,
  cpf                text not null default '',
  rg                 text not null default '',
  rg_emissao         date,
  nascimento         date,
  email              text not null default '',
  mae                text not null default '',
  pai                text not null default '',
  naturalidade       text not null default '',
  estado_civil       text not null default '',
  -- endereço e contato
  endereco           text not null default '',
  numero             text not null default '',
  bairro             text not null default '',
  cidade             text not null default '',
  uf                 text not null default '',
  cep                text not null default '',
  tempo_residencia   text not null default '',
  telefone_fixo      text not null default '',
  celular            text not null default '',
  -- trabalho e renda
  empresa            text not null default '',
  empresa_telefone   text not null default '',
  empresa_endereco   text not null default '',
  empresa_numero     text not null default '',
  empresa_bairro     text not null default '',
  empresa_cep        text not null default '',
  salario            numeric(14,2),
  outras_rendas      numeric(14,2),
  cargo              text not null default '',
  tempo_servico      text not null default '',
  -- documentos (caminho no bucket privado "egv-documentos")
  doc_veiculo_path   text,
  doc_veiculo_nome   text,
  doc_cnh_path       text,
  doc_cnh_nome       text,
  criado_em          timestamptz not null default now(),
  atualizado_em      timestamptz not null default now()
);

create index if not exists egv_fichas_data_idx on public.egv_fichas (data desc);

drop trigger if exists egv_fichas_atualizado_em on public.egv_fichas;
create trigger egv_fichas_atualizado_em before update on public.egv_fichas
  for each row execute function public.tocar_atualizado_em();

alter table public.egv_fichas enable row level security;

drop policy if exists "admin_tudo" on public.egv_fichas;
create policy "admin_tudo" on public.egv_fichas
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

revoke all on public.egv_fichas from anon;
grant select, insert, update, delete on public.egv_fichas to authenticated;

-- Bucket privado dos documentos: até 10 MB, só PDF e imagem.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('egv-documentos', 'egv-documentos', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "egv_docs_admin_ler" on storage.objects;
create policy "egv_docs_admin_ler" on storage.objects
  for select to authenticated using (bucket_id = 'egv-documentos' and (select public.is_admin()));

drop policy if exists "egv_docs_admin_enviar" on storage.objects;
create policy "egv_docs_admin_enviar" on storage.objects
  for insert to authenticated with check (bucket_id = 'egv-documentos' and (select public.is_admin()));

-- Diferente do backup das planilhas, aqui o administrador pode apagar:
-- documentos pessoais precisam poder ser removidos junto com a ficha.
drop policy if exists "egv_docs_admin_apagar" on storage.objects;
create policy "egv_docs_admin_apagar" on storage.objects
  for delete to authenticated using (bucket_id = 'egv-documentos' and (select public.is_admin()));
