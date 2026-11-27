import { useMemo } from 'react';
import { TIPOS, ORDEM_TIPOS, brl, int, dia } from '../lib/format';
import { resumoPorTipo } from '../lib/resumo';
import { Chip, Situacao, Periodo, Kpi } from '../ui.jsx';

export default function Inicio({ linhas, meses, periodo, setPeriodo, ir, novo }) {
  const res = useMemo(() => resumoPorTipo(linhas), [linhas]);
  const g = res.geral;
  const pendentes = linhas.filter((r) => r.acerto !== 'Acertado');

  return (
    <section>
      <div className="sv-head">
        <div>
          <h1 className="sv-h1">Painel de operações</h1>
          <p className="sv-lead">
            {g.operacoes ? (
              <>
                <b>{int(g.operacoes)}</b> operações no período renderam <b>{brl(g.loja)}</b> para a loja;{' '}
                <b>{int(g.pendentes)}</b> ainda têm acerto em aberto.
              </>
            ) : (
              'Nenhum lançamento ainda. Importe a planilha do mês ou faça o primeiro lançamento.'
            )}
          </p>
        </div>
        <Periodo meses={meses} valor={periodo} onChange={setPeriodo} />
      </div>

      <div className="sv-kpis">
        <Kpi rotulo="Volume negociado" valor={brl(g.volume)} sub={`${int(g.comValor)} de ${int(g.operacoes)} operações com valor`} />
        <Kpi rotulo="Resultado bruto" valor={brl(g.bruto)} sub="Lucro + retorno dos bancos" />
        <Kpi rotulo="Comissões" valor={brl(g.comissao)} sub="Registradas para vendedores" />
        <Kpi rotulo="Parcela da loja" valor={brl(g.loja)} sub="Total da coluna Loja" />
      </div>

      <h2 className="sv-h2">Operações por tipo</h2>
      <div className="sv-tiles">
        {ORDEM_TIPOS.map((t) => (
          <article key={t} className={`sv-tile ${TIPOS[t].cls}`}>
            <div className="sv-tile-top">
              <span className="sv-tile-ic" aria-hidden="true">
                {TIPOS[t].icone}
              </span>
              <span>{int(res[t].operacoes)} operações</span>
            </div>
            <h2>{TIPOS[t].nome}</h2>
            <p>{TIPOS[t].sub}</p>
            <dl>
              <div>
                <dt>Volume</dt>
                <dd>{brl(res[t].volume)}</dd>
              </div>
              <div>
                <dt>Loja</dt>
                <dd>{brl(res[t].loja)}</dd>
              </div>
            </dl>
            <div className="sv-share">
              <i style={{ width: `${res[t].pctLoja}%` }} />
            </div>
            <div className="sv-share-l">{res[t].pctLoja}% da parcela da loja</div>
            <div className="sv-tile-act">
              <button type="button" className="sv-btn sv-btn-w" onClick={() => novo(t)}>
                + Lançar
              </button>
              <button type="button" className="sv-link" onClick={() => ir('lancamentos', { tipo: t })}>
                Listar →
              </button>
            </div>
          </article>
        ))}
      </div>

      <div className="sv-grid2">
        <div className="sv-card">
          <div className="sv-card-h">
            <h3>Últimos lançamentos</h3>
            <button type="button" className="sv-link" onClick={() => ir('lancamentos', { tipo: '' })}>
              Ver todos →
            </button>
          </div>
          <div className="sv-scroll">
            <table className="sv-tb">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Veículo</th>
                  <th>Operação</th>
                  <th className="n">Venda/Fin</th>
                </tr>
              </thead>
              <tbody>
                {linhas.slice(0, 5).map((r) => (
                  <tr key={r.id}>
                    <td>{dia(r.data)}</td>
                    <td>
                      <b>{r.veiculo}</b>
                      <small>{r.placa}</small>
                    </td>
                    <td>
                      <Chip tipo={r.tipo} />
                    </td>
                    <td className="n">{brl(r.valor)}</td>
                  </tr>
                ))}
                {!linhas.length && (
                  <tr>
                    <td colSpan={4} className="sv-empty">
                      Nenhum lançamento neste período.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        <div className="sv-card">
          <div className="sv-card-h">
            <h3>Acertos em aberto</h3>
            <button type="button" className="sv-link" onClick={() => ir('relatorios')}>
              Fechamento →
            </button>
          </div>
          <div className="sv-scroll">
            <table className="sv-tb">
              <thead>
                <tr>
                  <th>Veículo</th>
                  <th>Vendedor</th>
                  <th>Situação</th>
                </tr>
              </thead>
              <tbody>
                {pendentes.slice(0, 5).map((r) => (
                  <tr key={r.id}>
                    <td>
                      <b>{r.veiculo}</b>
                      <small>{r.placa}</small>
                    </td>
                    <td>{r.vendedor || '—'}</td>
                    <td>
                      <Situacao acerto={r.acerto} />
                      {r.obs && <small>{r.obs}</small>}
                    </td>
                  </tr>
                ))}
                {!pendentes.length && (
                  <tr>
                    <td colSpan={3} className="sv-empty">
                      Nenhum acerto em aberto neste período.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
