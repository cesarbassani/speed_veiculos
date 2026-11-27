import { useMemo, useState } from 'react';
import { TIPOS, ORDEM_TIPOS, brl, n2, int, mesNome } from '../lib/format';
import { resumoPorTipo, agrupar, conferencia } from '../lib/resumo';
import { Chip, Periodo, Kpi } from '../ui.jsx';

export default function Relatorios({ linhas, meses, periodo, setPeriodo }) {
  const [rel, setRel] = useState('geral');
  const res = useMemo(() => resumoPorTipo(linhas), [linhas]);
  const recorte = useMemo(() => (rel === 'geral' ? linhas : linhas.filter((r) => r.tipo === rel)), [linhas, rel]);
  const vendedores = useMemo(() => agrupar(recorte, 'vendedor').sort((a, b) => b.loja - a.loja), [recorte]);
  const bancos = useMemo(() => agrupar(recorte, 'banco').sort((a, b) => b.volume - a.volume), [recorte]);
  const conf = useMemo(() => conferencia(recorte), [recorte]);
  const r = res[rel];
  const titulo = rel === 'geral' ? 'Fechamento geral' : `Consolidado de ${TIPOS[rel].nome.toLowerCase()}`;

  return (
    <section>
      <div className="sv-head">
        <div>
          <h1 className="sv-h1">Relatórios</h1>
          <p className="sv-lead">
            {titulo} · {periodo ? mesNome(periodo) : 'todos os períodos'}
          </p>
        </div>
        <Periodo meses={meses} valor={periodo} onChange={setPeriodo} />
      </div>

      <div className="sv-bar">
        <div className="sv-seg" role="group" aria-label="Relatório">
          <button type="button" className={`sv-pill${rel === 'geral' ? ' on' : ''}`} aria-pressed={rel === 'geral'} onClick={() => setRel('geral')}>
            Fechamento geral
          </button>
          {ORDEM_TIPOS.map((t) => (
            <button key={t} type="button" className={`sv-pill ${TIPOS[t].cls}${rel === t ? ' on' : ''}`} aria-pressed={rel === t} onClick={() => setRel(t)}>
              {TIPOS[t].nome}
            </button>
          ))}
        </div>
        <button type="button" className="sv-btn sv-btn-o sv-dir" onClick={() => window.print()}>
          Imprimir / PDF
        </button>
      </div>

      <div className="sv-kpis lt">
        <Kpi rotulo="Operações" valor={int(r.operacoes)} />
        <Kpi rotulo="Volume" valor={brl(r.volume)} />
        <Kpi rotulo="Lucro + retorno" valor={brl(r.bruto)} />
        <Kpi rotulo="Comissões" valor={brl(r.comissao)} />
        <Kpi rotulo="Parcela da loja" valor={brl(r.loja)} />
      </div>

      {rel === 'geral' && (
        <div className="sv-card sv-mt">
          <h3>Resumo por tipo de operação</h3>
          <div className="sv-scroll">
            <table className="sv-tb sv-tot">
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th className="n">Operações</th>
                  <th className="n">Volume</th>
                  <th className="n">Lucro</th>
                  <th className="n">Retorno</th>
                  <th className="n">Comissões</th>
                  <th className="n">Loja</th>
                </tr>
              </thead>
              <tbody>
                {[...ORDEM_TIPOS, 'geral'].map((t) => (
                  <tr key={t}>
                    <td>{t === 'geral' ? <b>Fechamento geral</b> : <Chip tipo={t} longo />}</td>
                    <td className="n">{int(res[t].operacoes)}</td>
                    <td className="n">{n2(res[t].volume)}</td>
                    <td className="n">{n2(res[t].lucro)}</td>
                    <td className="n">{n2(res[t].retorno)}</td>
                    <td className="n">{n2(res[t].comissao)}</td>
                    <td className="n">{n2(res[t].loja)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="sv-grid2 eq">
        <Grupo titulo="Por vendedor" nome="Vendedor" linhas={vendedores} colunas={[['Volume', 'volume'], ['Comissão', 'comissao'], ['Loja', 'loja']]} vazio="Sem operações com vendedor neste recorte." />
        <Grupo titulo="Por banco" nome="Banco" linhas={bancos} colunas={[['Volume', 'volume'], ['Retorno', 'retorno']]} vazio="Sem operações com banco neste recorte." />
      </div>

      <div className="sv-card sv-mt">
        <h3>Conferência antes de fechar o período</h3>
        <dl className="sv-chk">
          <div>
            <dt>Operações sem valor de venda/financiamento informado</dt>
            <dd>{int(conf.semValor)}</dd>
          </div>
          <div>
            <dt>Operações em que lucro + retorno não bate com R$ vendedor + loja</dt>
            <dd>{int(conf.rateio)}</dd>
          </div>
          <div>
            <dt>Operações com acerto parcial ou pendente</dt>
            <dd>{int(conf.pendentes)}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

function Grupo({ titulo, nome, linhas, colunas, vazio }) {
  return (
    <div className="sv-card">
      <h3>{titulo}</h3>
      <div className="sv-scroll">
        <table className="sv-tb">
          <thead>
            <tr>
              <th>{nome}</th>
              <th className="n">Oper.</th>
              {colunas.map(([c]) => (
                <th key={c} className="n">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.chave}>
                <td>{l.chave}</td>
                <td className="n">{int(l.operacoes)}</td>
                {colunas.map(([c, k]) => (
                  <td key={c} className="n">
                    {n2(l[k])}
                  </td>
                ))}
              </tr>
            ))}
            {!linhas.length && (
              <tr>
                <td colSpan={colunas.length + 2} className="sv-empty">
                  {vazio}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
