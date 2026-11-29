import { brl, dia } from '../lib/format';
import { DOCS, dataCompleta } from '../lib/egv';

// Versão da ficha feita para o papel. Fica invisível na tela e só aparece na impressão
// (ver o bloco "Ficha EGV para impressão" no styles.css).
const junta = (lista, sep) => lista.filter(Boolean).join(sep);
const valor = (v) => (v == null ? '' : brl(v));

function Bloco({ titulo, pares }) {
  return (
    <div className="sv-fp-bloco">
      <h2>{titulo}</h2>
      <dl>
        {pares.map(([rotulo, texto, largo]) => (
          <div key={rotulo} className={largo ? 'largo' : undefined}>
            <dt>{rotulo}</dt>
            <dd>{texto || '—'}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default function EgvFichaImpressa({ ficha: f }) {
  return (
    <div className="sv-ficha-print">
      <div className="sv-fp-topo">
        <div>
          <h1>Ficha cadastral · EGV</h1>
          <p>Empréstimo com garantia de veículo</p>
        </div>
        <div className="sv-fp-sit">
          <b>{f.status}</b>
          <span>Ficha de {dia(f.data)}</span>
        </div>
      </div>

      <Bloco titulo="Veículo e proposta" pares={[
        ['Veículo em garantia', f.veiculo, true],
        ['Placa', f.placa],
        ['Banco / financeira', f.banco],
        ['Valor solicitado', valor(f.valor_solicitado)],
        ['Valor aprovado', valor(f.valor_aprovado)],
        ['Vendedor da loja', f.vendedor],
      ]} />

      <Bloco titulo="Dados pessoais" pares={[
        ['Nome', f.nome, true],
        ['CPF', f.cpf],
        ['RG', f.rg],
        ['Data de emissão', dataCompleta(f.rg_emissao)],
        ['Data de nascimento', dataCompleta(f.nascimento)],
        ['Estado civil', f.estado_civil],
        ['Nasceu em', f.naturalidade],
        ['E-mail', f.email, true],
        ['Mãe', f.mae, true],
        ['Pai', f.pai, true],
      ]} />

      <Bloco titulo="Endereço e contato" pares={[
        ['Endereço', junta([f.endereco, f.numero], ', '), true],
        ['Bairro', f.bairro],
        ['Cidade / UF', junta([f.cidade, f.uf], ' / ')],
        ['CEP', f.cep],
        ['Tempo de residência', f.tempo_residencia],
        ['Telefone fixo', f.telefone_fixo],
        ['Celular', f.celular],
      ]} />

      <Bloco titulo="Trabalho e renda" pares={[
        ['Trabalha em', f.empresa, true],
        ['Telefone', f.empresa_telefone],
        ['Endereço', junta([f.empresa_endereco, f.empresa_numero], ', '), true],
        ['Bairro', f.empresa_bairro],
        ['CEP', f.empresa_cep],
        ['Cargo', f.cargo],
        ['Tempo de serviço', f.tempo_servico],
        ['Salário', valor(f.salario)],
        ['Outras rendas', valor(f.outras_rendas)],
      ]} />

      <Bloco titulo="Documentos" pares={DOCS.map((d) => [d.rotulo, f[`${d.chave}_path`] ? 'Enviado' : 'Não enviado'])} />

      <div className="sv-fp-assina">
        <div>
          <span />
          Assinatura do cliente
        </div>
        <div>
          <span />
          Local e data
        </div>
      </div>
    </div>
  );
}
