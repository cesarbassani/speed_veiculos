import { Fragment, useMemo, useState } from 'react';
import { supabase } from '../supabase';
import { TIPOS, ORDEM_TIPOS, n2, int, dia } from '../lib/format';
import { resumoPorTipo, soma } from '../lib/resumo';
import { Chip, Situacao, Periodo, BotaoConfirmar } from '../ui.jsx';

export default function Lancamentos({ linhas, tipo, setTipo, aviso, editar, recarregar, meses, periodo, setPeriodo, novo }) {
  const [busca, setBusca] = useState('');
  const [aberto, setAberto] = useState(null);
  const [erro, setErro] = useState('');
  const res = useMemo(() => resumoPorTipo(linhas), [linhas]);

  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return linhas.filter(
      (r) =>
        (!tipo || r.tipo === tipo) &&
        (!q || [r.veiculo, r.placa, r.comprador, r.proprietario, r.vendedor, r.banco, r.consignador].join(' ').toLowerCase().includes(q)),
    );
  }, [linhas, tipo, busca]);
  const total = useMemo(() => soma(visiveis), [visiveis]);

  const excluir = async (r) => {
    setErro('');
    const { error } = await supabase.from('lancamentos').delete().eq('id', r.id);
    if (error) setErro('A exclusão não foi concluída. Tente de novo.');
    else {
      setAberto(null);
      await recarregar();
    }
  };

  return (
    <section>
      <div className="sv-head">
        <div>
          <h1 className="sv-h1">Lançamentos</h1>
          <p className="sv-lead">Clique em uma linha para ver os detalhes, editar ou excluir.</p>
        </div>
        <Periodo meses={meses} valor={periodo} onChange={setPeriodo} />
      </div>
      {aviso && <p className="sv-note ok">{aviso}</p>}
      {erro && <p className="sv-note bad">{erro}</p>}

      <div className="sv-bar">
        <div className="sv-seg" role="group" aria-label="Tipo de operação">
          <button type="button" className={`sv-pill${tipo === '' ? ' on' : ''}`} aria-pressed={tipo === ''} onClick={() => setTipo('')}>
            Todos <b>{int(res.geral.operacoes)}</b>
          </button>
          {ORDEM_TIPOS.map((t) => (
            <button
              key={t}
              type="button"
              className={`sv-pill ${TIPOS[t].cls}${tipo === t ? ' on' : ''}`}
              aria-pressed={tipo === t}
              onClick={() => setTipo(t)}
            >
              {TIPOS[t].nome} <b>{int(res[t].operacoes)}</b>
            </button>
          ))}
        </div>
        <input
          className="sv-in sv-search"
          type="search"
          placeholder="Buscar veículo, placa, pessoa ou banco"
          aria-label="Buscar lançamentos"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <button type="button" className="sv-btn sv-btn-or" onClick={() => novo(tipo)}>
          + Novo lançamento
        </button>
      </div>

      <div className="sv-card">
        <div className="sv-scroll">
          <table className="sv-tb">
            <thead>
              <tr>
                <th>Data</th>
                <th>Veículo</th>
                <th>Operação</th>
                <th>Banco</th>
                <th className="n">Venda/Fin</th>
                <th className="n">Lucro</th>
                <th className="n">Retorno</th>
                <th>Vendedor</th>
                <th className="n">R$ vendedor</th>
                <th className="n">Loja</th>
                <th>Acerto</th>
              </tr>
            </thead>
            <tbody>
              {visiveis.map((r) => (
                <Fragment key={r.id}>
                  <tr
                    className={`sv-row ${TIPOS[r.tipo]?.cls ?? ''}${aberto === r.id ? ' open' : ''}`}
                    tabIndex={0}
                    onClick={() => setAberto(aberto === r.id ? null : r.id)}
                    onKeyDown={(e) => e.key === 'Enter' && setAberto(aberto === r.id ? null : r.id)}
                  >
                    <td>{dia(r.data)}</td>
                    <td>
                      <b>{r.veiculo}</b>
                      <small>{r.placa}</small>
                    </td>
                    <td>
                      <Chip tipo={r.tipo} />
                    </td>
                    <td>{r.banco || '—'}</td>
                    <td className="n">{n2(r.valor)}</td>
                    <td className="n">{n2(r.lucro)}</td>
                    <td className="n">{n2(r.retorno)}</td>
                    <td>{r.vendedor || '—'}</td>
                    <td className="n">{n2(r.comissao)}</td>
                    <td className="n">{n2(r.loja)}</td>
                    <td>
                      <Situacao acerto={r.acerto} />
                    </td>
                  </tr>
                  {aberto === r.id && (
                    <tr className="sv-det">
                      <td colSpan={11}>
                        <dl>
                          {[
                            ['Proprietário / vendedor do veículo', r.proprietario],
                            ['Comprador', r.comprador],
                            ['Consignador', r.consignador],
                            ['Origem', r.origem === 'planilha' ? 'Planilha importada' : 'Lançado no sistema'],
                            ['Observações do acerto', r.obs],
                          ].map(([a, b]) => (
                            <div key={a}>
                              <dt>{a}</dt>
                              <dd>{b || '—'}</dd>
                            </div>
                          ))}
                        </dl>
                        <div className="sv-acts">
                          <button type="button" className="sv-btn sv-btn-o" onClick={() => editar(r)}>
                            Editar
                          </button>
                          <BotaoConfirmar rotulo="Excluir" confirmar="Confirmar exclusão" onConfirm={() => excluir(r)} />
                          {r.origem === 'planilha' && <small>Reimportar a planilha deste mês desfaz edições feitas nesta linha.</small>}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
              {!visiveis.length && (
                <tr>
                  <td colSpan={11} className="sv-empty">
                    Nenhum lançamento com este filtro.
                  </td>
                </tr>
              )}
            </tbody>
            {visiveis.length > 0 && (
              <tfoot>
                <tr>
                  <td colSpan={4}>Total · {int(total.operacoes)} operações</td>
                  <td className="n">{n2(total.volume)}</td>
                  <td className="n">{n2(total.lucro)}</td>
                  <td className="n">{n2(total.retorno)}</td>
                  <td />
                  <td className="n">{n2(total.comissao)}</td>
                  <td className="n">{n2(total.loja)}</td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </section>
  );
}
