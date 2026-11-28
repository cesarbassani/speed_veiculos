// EGV — Empréstimo com garantia de veículo
export const EGV_BUCKET = 'egv-documentos';
export const EGV_STATUS = ['Em andamento', 'Aprovado', 'Aprovado/Negociado', 'Recusado'];
export const EGV_CLS = {
  'Em andamento': 's-parcial',
  Aprovado: 's-acertado',
  'Aprovado/Negociado': 's-neg',
  Recusado: 's-pendente',
};
export const ESTADOS_CIVIS = ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Viúvo(a)'];
export const DOCS = [
  { chave: 'doc_veiculo', rotulo: 'Documento do veículo', curto: 'Veículo' },
  { chave: 'doc_cnh', rotulo: 'CNH / RG', curto: 'CNH/RG' },
];
export const TAMANHO_MAX = 10 * 1024 * 1024; // 10 MB, igual ao limite do bucket
export const TIPOS_ACEITOS = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

export const CAMPOS_TEXTO = [
  'veiculo', 'placa', 'banco', 'vendedor', 'nome', 'cpf', 'rg', 'email', 'mae', 'pai', 'naturalidade',
  'estado_civil', 'endereco', 'numero', 'bairro', 'cidade', 'uf', 'cep', 'tempo_residencia', 'telefone_fixo',
  'celular', 'empresa', 'empresa_telefone', 'empresa_endereco', 'empresa_numero', 'empresa_bairro',
  'empresa_cep', 'cargo', 'tempo_servico',
];
export const CAMPOS_DATA = ['rg_emissao', 'nascimento'];
export const CAMPOS_VALOR = ['valor_solicitado', 'valor_aprovado', 'salario', 'outras_rendas'];
export const CAMPOS_MAIUSCULOS = ['veiculo', 'placa', 'banco', 'vendedor', 'nome', 'mae', 'pai', 'uf'];

const digitos = (v) => String(v ?? '').replace(/\D/g, '');

export const mascaraCpf = (v) =>
  digitos(v).slice(0, 11).replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');

export const mascaraCep = (v) => digitos(v).slice(0, 8).replace(/(\d{5})(\d)/, '$1-$2');

export const mascaraFone = (v) => {
  const d = digitos(v).slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};

// Confere os dois dígitos verificadores do CPF.
export function cpfValido(v) {
  const d = digitos(v);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (n) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

export const dataCompleta = (s) => (s && s.length >= 10 ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '');

export function resumoEgv(fichas) {
  const out = {};
  for (const st of EGV_STATUS) {
    const rs = fichas.filter((f) => f.status === st);
    out[st] = {
      fichas: rs.length,
      solicitado: rs.reduce((t, f) => t + (f.valor_solicitado ?? 0), 0),
      aprovado: rs.reduce((t, f) => t + (f.valor_aprovado ?? 0), 0),
    };
  }
  return out;
}

// ---- Link para o cliente preencher (sem login) ----
export const CLIENTE_TEXTO = CAMPOS_TEXTO.filter((k) => !['veiculo', 'placa', 'banco', 'vendedor'].includes(k));
export const CLIENTE_VALOR = ['salario', 'outras_rendas'];
export const VALIDADES = [
  { horas: 24, rotulo: '24 horas' },
  { horas: 72, rotulo: '72 horas' },
  { horas: 168, rotulo: '7 dias' },
];

// Código do link: 32 bytes aleatórios (64 caracteres). No banco fica só o hash.
export function novoToken() {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}
export async function sha256Hex(texto) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(buf), (x) => x.toString(16).padStart(2, '0')).join('');
}
export const quando = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};
export const situacaoConvite = (c) =>
  c.status === 'Preenchido' ? 'Preenchido' : new Date(c.expira_em).getTime() < Date.now() ? 'Vencido' : 'Aguardando';
