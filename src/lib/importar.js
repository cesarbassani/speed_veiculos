// Leitura da planilha mensal ("RELATORIO DE VENDAS MM DE AAAA").
// O tipo da operação não tem coluna: vem da cor de fundo da linha (colunas A/B).

const txt = (v) => {
  if (v == null) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    if (Array.isArray(v.richText)) return v.richText.map((p) => p.text).join('').trim();
    if ('result' in v) return txt(v.result);
    if ('text' in v) return txt(v.text);
    return '';
  }
  return String(v).trim();
};
const numero = (v) => {
  if (v != null && typeof v === 'object' && 'result' in v) v = v.result;
  if (typeof v === 'number') return v;
  const s = txt(v);
  if (!s) return null;
  const n = Number(s.replace(/[R$\s]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};
const data = (v) => {
  if (v != null && typeof v === 'object' && 'result' in v) v = v.result;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const m = txt(v).match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (!m) return null;
  const ano = m[3].length === 2 ? `20${m[3]}` : m[3];
  return `${ano}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
};

// Tema padrão do Office: 7 = dourado (amarelo), 9 = verde, 8 = azul.
const TEMA = { 7: 'financiamento', 9: 'venda', 8: 'repasse' };

function tipoPelaCor(celula) {
  const f = celula?.fill;
  if (!f || f.type !== 'pattern' || !f.fgColor) return null;
  const c = f.fgColor;
  if (c.theme != null) return TEMA[c.theme] ?? null;
  if (!c.argb) return null;
  const hex = c.argb.slice(-6);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max - min < 0.08) return null; // branco, cinza ou preto
  let h;
  if (max === r) h = ((g - b) / (max - min)) % 6;
  else if (max === g) h = (b - r) / (max - min) + 2;
  else h = (r - g) / (max - min) + 4;
  h = (h * 60 + 360) % 360;
  if (h >= 35 && h < 70) return 'financiamento'; // amarelo
  if (h >= 70 && h < 170) return 'venda'; // verde
  if (h >= 170 && h < 265) return 'repasse'; // azul
  return null;
}

function acertoDasNotas(notas) {
  const juntas = notas.join(' ').toLowerCase();
  if (notas[0].toLowerCase() === 'ok') return 'Acertado';
  return juntas.includes('mandei') ? 'Parcial' : 'Pendente';
}

export async function lerPlanilha(arrayBuffer) {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(arrayBuffer);
  const ws = wb.worksheets[0];
  if (!ws) throw new Error('A planilha não tem nenhuma aba.');

  // Cabeçalho: a linha em que a coluna A é "DATA" e a B começa com "VEICULO".
  let cab = 0;
  for (let r = 1; r <= Math.min(ws.rowCount, 15); r++) {
    const a = txt(ws.getCell(r, 1).value).toUpperCase();
    const b = txt(ws.getCell(r, 2).value).toUpperCase();
    if (a === 'DATA' && b.startsWith('VEICULO')) {
      cab = r;
      break;
    }
  }
  if (!cab) throw new Error('Não encontrei o cabeçalho (DATA, VEICULOS, PLACA...). Confira se é a planilha de relatório de vendas.');

  const linhas = [];
  for (let r = cab + 1; r <= ws.rowCount; r++) {
    const v = (c) => ws.getCell(r, c).value;
    const veiculo = txt(v(2));
    if (!veiculo) continue;
    const banco = txt(v(9));
    const notas = [txt(v(14)), txt(v(15)), txt(v(16))];
    const linha = {
      linha: r,
      data: data(v(1)),
      tipo: tipoPelaCor(ws.getCell(r, 1)) ?? tipoPelaCor(ws.getCell(r, 2)),
      veiculo,
      placa: txt(v(3)).toUpperCase(),
      proprietario: txt(v(4)),
      comprador: txt(v(5)),
      valor: numero(v(6)),
      lucro: numero(v(7)) ?? 0,
      retorno: numero(v(8)) ?? 0,
      banco: banco === '0' ? '' : banco,
      vendedor: txt(v(10)),
      comissao: numero(v(11)) ?? 0,
      loja: numero(v(12)) ?? 0,
      consignador: txt(v(13)),
      acerto: acertoDasNotas(notas),
      obs: notas.filter((n, i) => n && !(i === 0 && n.toLowerCase() === 'ok')).join(' · '),
    };
    linhas.push(linha);
  }
  if (!linhas.length) throw new Error('A planilha não tem linhas de lançamento abaixo do cabeçalho.');

  // Mês da planilha: o mês que mais aparece nas datas.
  const conta = {};
  for (const l of linhas) if (l.data) conta[l.data.slice(0, 7)] = (conta[l.data.slice(0, 7)] ?? 0) + 1;
  const mes = Object.entries(conta).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';

  return { titulo: txt(ws.getCell(1, 2).value) || txt(ws.getCell(1, 1).value), mes, linhas };
}

// Problemas que impedem ou merecem atenção antes de gravar.
export function avisosDaLinha(l, mes) {
  const erros = [];
  const avisos = [];
  if (!l.data) erros.push('data inválida');
  if (!l.tipo) erros.push('cor da linha não reconhecida: escolha o tipo');
  if (l.data && mes && l.data.slice(0, 7) !== mes) avisos.push('data fora do mês');
  if (l.valor == null) avisos.push('sem valor de venda/fin');
  if (Math.abs(l.lucro + l.retorno - l.comissao - l.loja) >= 0.005) avisos.push('rateio não fecha');
  return { erros, avisos };
}
