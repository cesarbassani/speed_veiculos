import { cent, ORDEM_TIPOS } from './format';

export const rateioFecha = (r) => Math.abs(r.lucro + r.retorno - r.comissao - r.loja) < 0.005;

export function soma(linhas) {
  const o = { operacoes: linhas.length, comValor: 0, volume: 0, lucro: 0, retorno: 0, bruto: 0, comissao: 0, loja: 0, pendentes: 0 };
  for (const r of linhas) {
    if (r.valor != null) {
      o.comValor += 1;
      o.volume += r.valor;
    }
    o.lucro += r.lucro;
    o.retorno += r.retorno;
    o.comissao += r.comissao;
    o.loja += r.loja;
    if (r.acerto !== 'Acertado') o.pendentes += 1;
  }
  o.bruto = o.lucro + o.retorno;
  for (const k of ['volume', 'lucro', 'retorno', 'bruto', 'comissao', 'loja']) o[k] = cent(o[k]);
  return o;
}

// { geral, financiamento, venda, repasse }, cada tipo com a fatia (%) na parcela da loja.
export function resumoPorTipo(linhas) {
  const geral = soma(linhas);
  const out = { geral: { ...geral, pctLoja: 100 } };
  for (const t of ORDEM_TIPOS) {
    const s = soma(linhas.filter((r) => r.tipo === t));
    out[t] = { ...s, pctLoja: geral.loja ? Math.round((100 * s.loja) / geral.loja) : 0 };
  }
  return out;
}

export function agrupar(linhas, campo) {
  const m = new Map();
  for (const r of linhas) {
    const k = r[campo];
    if (!k) continue;
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(r);
  }
  return [...m].map(([chave, rs]) => ({ chave, ...soma(rs) }));
}

export function conferencia(linhas) {
  return {
    semValor: linhas.filter((r) => r.valor == null).length,
    rateio: linhas.filter((r) => !rateioFecha(r)).length,
    pendentes: linhas.filter((r) => r.acerto !== 'Acertado').length,
  };
}
