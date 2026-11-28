import { useMemo, useState } from 'react';
import { supabase } from '../supabase';
import { TIPOS, ORDEM_TIPOS, ACERTOS, brl, cent, num, hoje } from '../lib/format';

const SUB = { financiamento: 'ou refinanciamento', venda: 'comercialização', repasse: 'a outro lojista' };
const campo = (v) => (v == null ? '' : String(v));

export default function Formulario({ inicial, sugestoes, aoSalvar, cancelar }) {
  const edicao = Boolean(inicial?.id);
  const veiculoId = edicao ? null : inicial?.veiculo_id ?? null;
  const [f, setF] = useState(() => ({
    tipo: inicial?.tipo ?? 'venda',
    data: inicial?.data ?? hoje(),
    veiculo: inicial?.veiculo ?? '',
    placa: inicial?.placa ?? '',
    proprietario: inicial?.proprietario ?? '',
    comprador: inicial?.comprador ?? '',
    consignador: inicial?.consignador ?? '',
    valor: campo(inicial?.valor),
    lucro: campo(inicial?.lucro),
    retorno: campo(inicial?.retorno),
    banco: inicial?.banco ?? '',
    vendedor: inicial?.vendedor ?? '',
    comissao: campo(inicial?.comissao),
    loja: campo(inicial?.loja),
    acerto: inicial?.acerto ?? 'Pendente',
    obs: inicial?.obs ?? '',
  }));
  // Enquanto a loja não for digitada à mão, ela acompanha lucro + retorno − comissão.
  const [lojaManual, setLojaManual] = useState(edicao);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  const opcoes = useMemo(() => {
    const unicos = (k) => [...new Set(sugestoes.map((r) => r[k]).filter(Boolean))].sort();
    return { banco: unicos('banco'), vendedor: unicos('vendedor'), consignador: unicos('consignador') };
  }, [sugestoes]);

  const repasse = f.tipo === 'repasse';
  const retorno = repasse ? 0 : num(f.retorno);
  const bruto = cent(num(f.lucro) + retorno);
  const dif = cent(bruto - num(f.comissao) - num(f.loja));

  const muda = (k) => (e) => {
    const v = e.target.value;
    setF((a) => {
      const b = { ...a, [k]: v };
      if (k === 'loja') return b;
      if (!lojaManual && ['lucro', 'retorno', 'comissao', 'tipo'].includes(k)) {
        const r = b.tipo === 'repasse' ? 0 : num(b.retorno);
        b.loja = cent(num(b.lucro) + r - num(b.comissao)).toFixed(2);
      }
      return b;
    });
    if (k === 'loja') setLojaManual(true);
  };

  const salvar = async (e) => {
    e.preventDefault();
    setErro('');
    setSalvando(true);
    const M = (s) => s.trim().toUpperCase();
    const linha = {
      data: f.data,
      tipo: f.tipo,
      veiculo: M(f.veiculo),
      placa: M(f.placa),
      proprietario: M(f.proprietario),
      comprador: M(f.comprador),
      consignador: M(f.consignador),
      valor: f.valor === '' ? null : num(f.valor),
      lucro: num(f.lucro),
      retorno,
      banco: repasse ? '' : M(f.banco),
      vendedor: M(f.vendedor),
      comissao: num(f.comissao),
      loja: num(f.loja),
      acerto: f.acerto,
      obs: f.obs.trim(),
    };
    const { error } = edicao
      ? await supabase.from('lancamentos').update(linha).eq('id', inicial.id)
      : await supabase.from('lancamentos').insert({ ...linha, origem: 'manual', veiculo_id: veiculoId });
    setSalvando(false);
    if (error) {
      console.error(error);
      setErro('O lançamento não foi salvo. Confira os campos e tente de novo.');
      return;
    }
    let texto = edicao ? 'Lançamento atualizado.' : 'Lançamento salvo.';
    if (veiculoId) {
      const { error: erroVeiculo } = await supabase
        .from('veiculos')
        .update({ situacao: 'Vendido', vendido_em: f.data })
        .eq('id', veiculoId);
      texto = erroVeiculo
        ? 'Lançamento salvo, mas o veículo não foi marcado como vendido. Altere a situação na aba Veículos.'
        : 'Lançamento salvo e veículo marcado como vendido.';
    }
    aoSalvar(f.data.slice(0, 7), texto);
  };

  return (
    <section>
      <div className="sv-head">
        <div>
          <h1 className="sv-h1">{edicao ? 'Editar lançamento' : 'Novo lançamento'}</h1>
          <p className="sv-lead">A parcela da loja é sugerida como lucro + retorno menos a comissão; você pode alterar.</p>
        </div>
      </div>
      {erro && <p className="sv-note bad">{erro}</p>}
      {veiculoId && (
        <p className="sv-note ok">
          Venda de um veículo do cadastro: os dados já vieram preenchidos. Ao salvar, o veículo passa para "Vendido".
        </p>
      )}
      <form className={`sv-form ${TIPOS[f.tipo].cls}`} onSubmit={salvar}>
        <div className="sv-card">
          <div className="sv-fs">
            <h4>Operação</h4>
            <div className="sv-radios" role="radiogroup" aria-label="Tipo de operação">
              {ORDEM_TIPOS.map((t) => (
                <label key={t} className={`sv-radio ${TIPOS[t].cls}`}>
                  <input type="radio" name="tipo" value={t} checked={f.tipo === t} onChange={muda('tipo')} />
                  <span>
                    {TIPOS[t].nome === 'Vendas' ? 'Venda' : TIPOS[t].nome}
                    <small>{SUB[t]}</small>
                  </span>
                </label>
              ))}
            </div>
            <label className="sv-f">
              Data
              <input type="date" value={f.data} onChange={muda('data')} required />
            </label>
            <label className="sv-f w3">
              Veículo
              <input type="text" value={f.veiculo} onChange={muda('veiculo')} placeholder="Modelo, versão e ano" required />
            </label>
            <label className="sv-f w1">
              Placa
              <input type="text" value={f.placa} onChange={muda('placa')} maxLength={8} placeholder="ABC-1D23" />
            </label>
          </div>

          <div className="sv-fs">
            <h4>Partes</h4>
            <label className="sv-f">
              Proprietário / vendedor do veículo
              <input type="text" value={f.proprietario} onChange={muda('proprietario')} />
            </label>
            <label className="sv-f">
              Comprador
              <input type="text" value={f.comprador} onChange={muda('comprador')} />
            </label>
            <label className="sv-f">
              Consignador
              <input type="text" value={f.consignador} onChange={muda('consignador')} list="dl-consignador" />
            </label>
          </div>

          <div className="sv-fs">
            <h4>Valores</h4>
            <label className="sv-f">
              Venda/Fin (R$)
              <input type="number" value={f.valor} onChange={muda('valor')} min="0" step="0.01" inputMode="decimal" />
            </label>
            <label className="sv-f">
              Lucro (R$)
              <input type="number" value={f.lucro} onChange={muda('lucro')} min="0" step="0.01" inputMode="decimal" />
            </label>
            {!repasse && (
              <>
                <label className="sv-f">
                  Retorno do banco (R$)
                  <input type="number" value={f.retorno} onChange={muda('retorno')} min="0" step="0.01" inputMode="decimal" />
                </label>
                <label className="sv-f">
                  Banco
                  <input type="text" value={f.banco} onChange={muda('banco')} list="dl-banco" placeholder="Em branco se não houver" />
                </label>
              </>
            )}
            <label className="sv-f">
              Vendedor da loja
              <input type="text" value={f.vendedor} onChange={muda('vendedor')} list="dl-vendedor" />
            </label>
            <label className="sv-f w1">
              R$ vendedor
              <input type="number" value={f.comissao} onChange={muda('comissao')} min="0" step="0.01" inputMode="decimal" />
            </label>
            <label className="sv-f w1">
              Loja (R$)
              <input type="number" value={f.loja} onChange={muda('loja')} step="0.01" inputMode="decimal" />
            </label>
          </div>

          <div className="sv-fs">
            <h4>Acerto</h4>
            <label className="sv-f">
              Situação
              <select value={f.acerto} onChange={muda('acerto')}>
                {ACERTOS.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
            <label className="sv-f w4">
              Observações
              <input type="text" value={f.obs} onChange={muda('obs')} placeholder="Ex.: mandei 1.500, falta 60,00" />
            </label>
          </div>

          <div className="sv-acts">
            <button type="submit" className="sv-btn sv-btn-or" disabled={salvando}>
              {salvando ? 'Salvando…' : edicao ? 'Salvar alterações' : 'Salvar lançamento'}
            </button>
            <button type="button" className="sv-btn sv-btn-o" onClick={cancelar}>
              Cancelar
            </button>
          </div>
          {['banco', 'vendedor', 'consignador'].map((k) => (
            <datalist key={k} id={`dl-${k}`}>
              {opcoes[k].map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
          ))}
        </div>

        <aside className="sv-sum">
          <h3>Resumo do lançamento</h3>
          <div>
            <div>
              <span>Operação</span>
              <b>{TIPOS[f.tipo].nome}</b>
            </div>
            <div>
              <span>Lucro + retorno</span>
              <b>{brl(bruto)}</b>
            </div>
            <div>
              <span>Comissão do vendedor</span>
              <b>{brl(num(f.comissao))}</b>
            </div>
            <div>
              <span>Parcela da loja</span>
              <b>{brl(num(f.loja))}</b>
            </div>
            <div className={dif === 0 ? 'ok' : 'bad'}>
              <span>{dif === 0 ? 'Rateio fechado' : 'Diferença no rateio'}</span>
              <b>{brl(dif)}</b>
            </div>
          </div>
          <p>O rateio fecha quando lucro + retorno é igual a R$ vendedor + loja.</p>
        </aside>
      </form>
    </section>
  );
}
