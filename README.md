# Speed Veículos · Gestão comercial

App de gestão de lançamentos (financiamento/refinanciamento, vendas e repasse) com
relatórios de fechamento e importação das planilhas mensais.

- **Front:** React + Vite (site estático, publicado no Netlify)
- **Dados, login e backup das planilhas:** Supabase (Postgres, Auth e Storage)

## 1. Supabase (projeto `speed_veiculos`)

O banco **já está configurado**: tabelas `lancamentos`, `importacoes` e `admins`, regras de
acesso (RLS), função `importar_mes` e bucket privado `planilhas`. O arquivo
[`supabase/schema.sql`](supabase/schema.sql) é o registro do que foi aplicado.

Faltam três passos, feitos no painel do Supabase:

1. **Desligar o cadastro público:** *Authentication > Sign In / Providers* > desative
   **Allow new users to sign up**.
2. **Criar o ADMIN:** *Authentication > Users > Add user > Create new user*, com e-mail e senha,
   marcando **Auto Confirm User**. O login do app é esse e-mail e essa senha.
3. **Liberar o usuário como administrador:** em *SQL Editor*, rode
   `insert into public.admins (user_id) select id from auth.users where email = 'email@do.admin';`

Só quem está na tabela `admins` lê ou grava dados. Assim, mesmo que alguém consiga criar uma
conta, não vê nada. Para mais usuários no futuro, repita os passos 2 e 3.

## 2. Rodar localmente

```bash
cp .env.example .env    # já vem com a URL e a chave pública do projeto
npm install
npm run dev
```

## 3. Publicar no Netlify

1. Suba esta pasta para um repositório Git e crie o site no Netlify a partir dele
   (ou use `netlify deploy --build --prod`). O `netlify.toml` já define o comando de build
   (`npm run build`), a pasta publicada (`dist`) e o redirecionamento de SPA.
2. Em *Site configuration > Environment variables*, cadastre `VITE_SUPABASE_URL` e
   `VITE_SUPABASE_ANON_KEY` com os valores do `.env.example` e faça um novo deploy
   (as variáveis entram no build).

## Como funciona a importação

- A tela **Importação** lê o `.xlsx` no navegador, mostra uma prévia e só grava depois da confirmação.
- O **tipo** de cada linha vem da cor de fundo das colunas A/B: amarelo = financiamento/refin.,
  verde = venda, azul = repasse. Cor não reconhecida aparece como erro e o tipo pode ser
  escolhido na própria prévia.
- As colunas N a P (sem título) viram a situação do acerto (`ok` = Acertado, contém `mandei` =
  Parcial, demais = Pendente) e as observações.
- Ao confirmar: o arquivo original é guardado no bucket `planilhas` (pasta do mês, um arquivo
  novo a cada envio, nunca sobrescrito) e a função `importar_mes` troca, em uma única transação,
  **somente as linhas que vieram da planilha daquele mês**. Lançamentos feitos à mão ficam.
- Edições feitas em linhas vindas da planilha são perdidas se o mês for reimportado.
- "Desfazer" em um mês importado apaga as linhas da planilha daquele mês; o backup do arquivo permanece.

## Estrutura

```
supabase/schema.sql      tabelas, RLS, função de importação e bucket
src/supabase.js          cliente e leitura paginada
src/lib/importar.js      leitura do .xlsx (ExcelJS) e conferências
src/lib/resumo.js        totais, agrupamentos e conferência do fechamento
src/pages/               Login, Início, Lançamentos, Formulário, Relatórios, Importação
src/styles.css           identidade visual (Ice, Slate, Laranja Papaia e cores por tipo)
```
