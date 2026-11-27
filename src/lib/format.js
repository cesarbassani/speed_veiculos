export const TIPOS = {
  financiamento: { nome: 'Financiamento', curto: 'Fin./Refin.', cls: 't-fin', sub: 'Inclui refinanciamentos', icone: '%' },
  venda: { nome: 'Vendas', curto: 'Venda', cls: 't-ven', sub: 'Comercialização de veículos', icone: '↗' },
  repasse: { nome: 'Repasse', curto: 'Repasse', cls: 't-rep', sub: 'Repasse a outros lojistas', icone: '⇄' },
};
export const ORDEM_TIPOS = ['financiamento', 'venda', 'repasse'];
export const ACERTOS = ['Pendente', 'Parcial', 'Acertado'];

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const fBrl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const fN2 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fInt = new Intl.NumberFormat('pt-BR');

export const brl = (v) => (v == null ? '—' : fBrl.format(v));
export const n2 = (v) => (v == null ? '—' : fN2.format(v));
export const int = (v) => (v == null ? '—' : fInt.format(v));
export const cent = (v) => Math.round(v * 100) / 100;
export const num = (v) => {
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};
// Datas chegam como "2026-05-04"; cortamos o texto para não depender de fuso horário.
export const dia = (s) => (s && s.length >= 10 ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(2, 4)}` : '—');
export const mesNome = (m) => (m && m.length >= 7 ? `${MESES[+m.slice(5, 7) - 1] ?? m} de ${m.slice(0, 4)}` : m);
export const hoje = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
