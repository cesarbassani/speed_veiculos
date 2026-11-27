import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const chave = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const configurado = Boolean(url && chave);
export const supabase = configurado ? createClient(url, chave) : null;

export const BUCKET = 'planilhas';

// O PostgREST devolve no máximo 1000 linhas por chamada; aqui buscamos página a página.
export async function buscarTudo(tabela, coluna) {
  let tudo = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await supabase
      .from(tabela)
      .select('*')
      .order(coluna, { ascending: false })
      .order('id')
      .range(de, de + 999);
    if (error) throw error;
    tudo = tudo.concat(data);
    if (data.length < 1000) return tudo;
  }
}
