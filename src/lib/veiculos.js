// Veículos — estoque e consignados
export const SITUACOES = ['Disponível', 'Reservado', 'Vendido', 'Devolvido'];
export const SIT_CLS = { 'Disponível': 's-acertado', Reservado: 's-parcial', Vendido: 's-vend', Devolvido: '' };
export const LOCAIS = ['Pátio', 'Com o cliente'];
export const COMBUSTIVEIS = ['Flex', 'Gasolina', 'Diesel', 'Etanol', 'Híbrido', 'Elétrico'];
export const MARCAS = [
  'CHEVROLET', 'VOLKSWAGEN', 'FIAT', 'FORD', 'TOYOTA', 'HONDA', 'HYUNDAI', 'RENAULT', 'NISSAN', 'JEEP',
  'MITSUBISHI', 'PEUGEOT', 'CITROËN', 'KIA', 'BMW', 'MERCEDES-BENZ', 'AUDI', 'DODGE',
];

export const aVenda = (v) => v.situacao === 'Disponível' || v.situacao === 'Reservado';
export const localCls = (v) => (v.local === 'Pátio' ? 't-pat' : 't-cli');

// "2014/15" quando há os dois anos; senão o que existir.
export const anoTexto = (v) =>
  v.ano_fab && v.ano_mod ? `${v.ano_fab}/${String(v.ano_mod).slice(-2)}` : String(v.ano_mod || v.ano_fab || '—');

export const nomeVeiculo = (v) => [v.marca, v.modelo, anoTexto(v) === '—' ? '' : anoTexto(v)].filter(Boolean).join(' ');

export const ordenar = (lista) =>
  [...lista].sort((a, b) => a.marca.localeCompare(b.marca) || a.modelo.localeCompare(b.modelo));

export function resumoVeiculos(lista) {
  const grupo = (rs) => ({ qtd: rs.length, valor: rs.reduce((t, v) => t + (v.valor ?? 0), 0) });
  const venda = lista.filter(aVenda);
  const out = {
    venda: grupo(venda),
    patio: grupo(venda.filter((v) => v.local === 'Pátio')),
    cliente: grupo(venda.filter((v) => v.local === 'Com o cliente')),
    todos: grupo(lista),
  };
  for (const s of SITUACOES) out[s] = grupo(lista.filter((v) => v.situacao === s));
  return out;
}

// Texto da tabela de preços para colar no WhatsApp (só os disponíveis).
export function tabelaTexto(lista, formatarValor) {
  const linhas = ['*Speed Veículos — tabela de preços*'];
  let marca = null;
  for (const v of ordenar(lista.filter((x) => x.situacao === 'Disponível'))) {
    if (v.marca !== marca) {
      marca = v.marca;
      linhas.push('', `*${marca}*`);
    }
    const extras = [anoTexto(v), v.cor, v.opcionais, v.km != null ? `${v.km.toLocaleString('pt-BR')} km` : '']
      .filter((x) => x && x !== '—')
      .join(', ');
    linhas.push(`• ${v.modelo}${extras ? ` (${extras})` : ''}: ${formatarValor(v.valor)}`);
  }
  return linhas.join('\n');
}
