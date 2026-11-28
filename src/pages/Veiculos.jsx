import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { supabase, buscarTudo } from '../supabase';
import { brl, n2, int, num, hoje } from '../lib/format';
import {
  SITUACOES, SIT_CLS, LOCAIS, aVenda, localCls, anoTexto, ordenar, resumoVeiculos, tabelaTexto,
} from '../lib/veiculos';
import { dataCompleta } from '../lib/egv';
import { Kpi, BotaoConfirmar } from '../ui.jsx';
import VeiculoFormulario from './VeiculoFormulario.jsx';

const normalizar = (v) => ({ ...v, valor: v.valor == null ? null : num(v.valor) });
const FILTROS = [['venda', 'À venda'], ...SITUACOES.map((s) => [s, s]), ['todos', 'Todos']];

// vender(veiculo): abre o formulário de lançamento já preenchido (vem do App.jsx).
export default function Veiculos({ vender }) {
  const [lista, setLista] = useState([]);
  const [estado, setEstado] = useState('carregando'); // carregando | ok | erro
  const [tela, setTela] = useState('lista'); // lista | form | tabela
  const [editando, setEditando] = useState(null);
  const [sit, setSit] = useState('venda');
  const [local, setLocal] = useState('');
  const [marca, setMarca] = useState('');
  const [busca, setBusca] = useState('');
  const [aberto, setAberto] = useState(null);
  const [aviso, setAviso] = useState('');
  const [erro, setErro] = useState('');
  const [copiado, setCopiado] = useState(false);

  const carregar = useCallback(async () => {
    try {
      setLista(ordenar((await buscarTudo('veiculos', 'criado_em')).map(normalizar)));
      setEstado('ok');
    } catch (e) {
      console.error(e);
      setEstado('erro');
    }
  }, []);
  useEffect(() => {
    carregar();
  }, [carregar]);

  const res = useMemo(() => resumoVeiculos(lista), [lista]);
  const marcas = useMemo(() => [...new Set(lista.map((v) => v.marca).filter(Boolean))].sort(), [lista]);
  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return lista.filter(
      (v) =>
        (sit === 'todos' || (sit === 'venda' ? aVenda(v) : v.situacao === sit)) &&
        (!local || v.local === local) &&
        (!marca || v.marca === marca) &&
        (!q || [v.marca, v.modelo, v.cor, v.placa, v.dono, v.opcionais].join(' ').toLowerCase().includes(q)),
    );
  }, [lista, sit, local, marca, busca]);
  const disponiveis = useMemo(() => lista.filter((v) => v.situacao === 'Disponível'), [lista]);

  const mudarSituacao = async (v, situacao) => {
    setErro('');
    const vendido_em = situacao === 'Vendido' ? v.vendido_em ?? hoje() : null;
    const { error } = await supabase.from('veiculos').update({ situacao, vendido_em }).eq('id', v.id);
    if (error) setErro('A situação não foi alterada. Tente de novo.');
    else setLista((l) => l.map((x) => (x.id === v.id ? { ...x, situacao, vendido_em } : x)));
  };

  const excluir = async (v) => {
    setErro('');
    const { error } = await supabase.from('veiculos').delete().eq('id', v.id);
    if (error) setErro('O veículo não foi excluído. Tente de novo.');
    else {
      setAberto(null);
      carregar();
    }
  };

  const copiarTabela = async () => {
    try {
      await navigator.clipboard.writeText(tabelaTexto(lista, brl));
      setCopiado(true);
      setTimeout(() => setCopiado(false), 3000);
    } catch {
      setErro('Não foi possível copiar a tabela.');
    }
  };

  if (tela === 'form') {
    return (
      <VeiculoFormulario
        key={editando?.id ?? 'novo'}
        inicial={editando}
        cancelar={() => setTela('lista')}
        aoSalvar={async (texto, salvo) => {
          await carregar();
          setTela('lista');
          // Mostra o veículo recém-salvo mesmo que ele não esteja "à venda".
          setSit(aVenda(salvo) ? 'venda' : 'todos');
          setLocal('');
          setMarca('');
          setBusca('');
          setAviso(texto);
          window.scrollTo(0, 0);
        }}
      />
    );
  }

  if (tela === 'tabela') {
    let marcaAtual = null;
    return (
      <section>
        <div className="sv-head">
          <div>
            <h1 className="sv-h1">Tabela de preços</h1>
            <p className="sv-lead">{int(disponiveis.length)} veículos disponíveis, agrupados por marca.</p>
          </div>
        </div>
        {erro && <p className="sv-note bad">{erro}</p>}
        <div className="sv-bar">
          <button type="button" className="sv-btn sv-btn-o" onClick={() => setTela('lista')}>Voltar para Veículos</button>
          <button type="button" className="sv-btn sv-btn-o sv-dir" onClick={copiarTabela}>
            {copiado ? 'Copiado' : 'Copiar para WhatsApp'}
          </button>
          <button type="button" className="sv-btn sv-btn-or" onClick={() => window.print()}>Imprimir / PDF</button>
        </div>
        <div className="sv-card">
          <div className="sv-scroll">
            <table className="sv-tb">
              <thead>
                <tr>
                  <th>Modelo</th>
                  <th>Ano</th>
                  <th>Cor</th>
                  <th>Opcionais</th>
                  <th>Comb.</th>
                  <th className="n">KM</th>
                  <th className="n">Valor</th>
                  <th>Local</th>
                </tr>
              </thead>
              <tbody>
                {disponiveis.map((v) => {
                  const titulo = v.marca !== marcaAtual;
                  marcaAtual = v.marca;
                  return (
                    <Fragment key={v.id}>
                      {titulo && (
                        <tr className="sv-grp">
                          <td colSpan={8}>{v.marca || 'Sem marca'}</td>
                        </tr>
                      )}
                      <tr>
                        <td>{v.modelo}</td>
                        <td>{anoTexto(v)}</td>
                        <td>{v.cor || '—'}</td>
                        <td>{v.opcionais || '—'}</td>
                        <td>{v.combustivel || '—'}</td>
                        <td className="n">{v.km == null ? '—' : int(v.km)}</td>
                        <td className="n">{n2(v.valor)}</td>
                        <td>{v.local}</td>
                      </tr>
                    </Fragment>
                  );
                })}
                {!disponiveis.length && (
                  <tr>
                    <td colSpan={8} className="sv-empty">Nenhum veículo disponível.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section>
      <div className="sv-head">
        <div>
          <h1 className="sv-h1">Veículos</h1>
          <p className="sv-lead">
            Estoque e consignados: <b>{int(res.venda.qtd)}</b> à venda, somando <b>{brl(res.venda.valor)}</b>.
          </p>
        </div>
        <div className="sv-acts">
          <button type="button" className="sv-btn sv-btn-o" onClick={() => { setErro(''); setTela('tabela'); }}>Tabela de preços</button>
          <button type="button" className="sv-btn sv-btn-or" onClick={() => { setAviso(''); setEditando(null); setTela('form'); }}>
            + Novo veículo
          </button>
        </div>
      </div>
      {aviso && <p className="sv-note ok">{aviso}</p>}
      {erro && <p className="sv-note bad">{erro}</p>}
      {estado === 'erro' && (
        <p className="sv-note bad">Não foi possível carregar os veículos. Confira se o arquivo supabase/veiculos.sql foi aplicado.</p>
      )}

      <div className="sv-kpis lt">
        <Kpi rotulo="À venda" valor={int(res.venda.qtd)} sub={brl(res.venda.valor)} />
        <Kpi rotulo="No pátio" valor={int(res.patio.qtd)} sub={brl(res.patio.valor)} />
        <Kpi rotulo="Com o cliente" valor={int(res.cliente.qtd)} sub={brl(res.cliente.valor)} />
        <Kpi rotulo="Reservados" valor={int(res.Reservado.qtd)} sub={brl(res.Reservado.valor)} />
      </div>

      <div className="sv-bar sv-mt">
        <div className="sv-seg" role="group" aria-label="Situação do veículo">
          {FILTROS.map(([k, rotulo]) => (
            <button key={k} type="button" className={`sv-pill${sit === k ? ' on' : ''}`} aria-pressed={sit === k} onClick={() => { setSit(k); setAberto(null); }}>
              {rotulo} <b>{int(res[k].qtd)}</b>
            </button>
          ))}
        </div>
      </div>
      <div className="sv-bar">
        <div className="sv-seg" role="group" aria-label="Local do veículo">
          <button type="button" className={`sv-pill${local === '' ? ' on' : ''}`} aria-pressed={local === ''} onClick={() => setLocal('')}>
            Qualquer local
          </button>
          {LOCAIS.map((l) => (
            <button key={l} type="button" className={`sv-pill ${l === 'Pátio' ? 't-pat' : 't-cli'}${local === l ? ' on' : ''}`} aria-pressed={local === l} onClick={() => setLocal(l)}>
              {l}
            </button>
          ))}
        </div>
        <select className="sv-in sv-auto" value={marca} onChange={(e) => setMarca(e.target.value)} aria-label="Marca">
          <option value="">Todas as marcas</option>
          {marcas.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <input
          className="sv-in sv-search"
          type="search"
          placeholder="Buscar modelo, cor, placa, dono ou opcional"
          aria-label="Buscar veículos"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>

      <div className="sv-card">
        <div className="sv-scroll">
          <table className="sv-tb">
            <thead>
              <tr>
                <th>Veículo</th>
                <th>Ano</th>
                <th>Cor</th>
                <th>Opcionais</th>
                <th>Comb.</th>
                <th className="n">KM</th>
                <th className="n">Valor</th>
                <th>Local</th>
                <th>Situação</th>
              </tr>
            </thead>
            <tbody>
              {visiveis.map((v) => (
                <Fragment key={v.id}>
                  <tr
                    className={`sv-row ${localCls(v)}${aberto === v.id ? ' open' : ''}`}
                    tabIndex={0}
                    onClick={() => setAberto(aberto === v.id ? null : v.id)}
                    onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && setAberto(aberto === v.id ? null : v.id)}
                  >
                    <td>
                      <b>{v.modelo}</b>
                      <small>{v.marca}</small>
                    </td>
                    <td>{anoTexto(v)}</td>
                    <td>{v.cor || '—'}</td>
                    <td>{v.opcionais || '—'}</td>
                    <td>{v.combustivel || '—'}</td>
                    <td className="n">{v.km == null ? '—' : int(v.km)}</td>
                    <td className="n">{n2(v.valor)}</td>
                    <td>
                      <span className={`sv-chip ${localCls(v)}`}>{v.local}</span>
                    </td>
                    <td>
                      <span className={`sv-st ${SIT_CLS[v.situacao] ?? ''}`}>{v.situacao}</span>
                    </td>
                  </tr>
                  {aberto === v.id && (
                    <tr className="sv-det">
                      <td colSpan={9}>
                        <dl>
                          {[
                            ['Placa', v.placa],
                            ['Dono / consignador', v.dono],
                            ['Entrada', dataCompleta(v.entrada)],
                            ['Vendido em', dataCompleta(v.vendido_em)],
                            ['Observações', v.obs],
                          ].map(([a, b]) => (
                            <div key={a}>
                              <dt>{a}</dt>
                              <dd>{b || '—'}</dd>
                            </div>
                          ))}
                        </dl>
                        <div className="sv-acts">
                          {aVenda(v) && (
                            <button type="button" className="sv-btn sv-btn-or" onClick={() => vender(v)}>
                              Vender: abrir lançamento
                            </button>
                          )}
                          <label>
                            Situação
                            <select className="sv-in" value={v.situacao} onChange={(e) => mudarSituacao(v, e.target.value)}>
                              {SITUACOES.map((s) => (
                                <option key={s}>{s}</option>
                              ))}
                            </select>
                          </label>
                          <button type="button" className="sv-btn sv-btn-o" onClick={() => { setAviso(''); setEditando(v); setTela('form'); }}>
                            Editar
                          </button>
                          <BotaoConfirmar rotulo="Excluir" confirmar="Confirmar exclusão" onConfirm={() => excluir(v)} />
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
              {estado === 'ok' && !visiveis.length && (
                <tr>
                  <td colSpan={9} className="sv-empty">
                    {lista.length ? 'Nenhum veículo com este filtro.' : 'Nenhum veículo ainda. Use "+ Novo veículo" para cadastrar o primeiro.'}
                  </td>
                </tr>
              )}
              {estado === 'carregando' && (
                <tr>
                  <td colSpan={9} className="sv-empty">Carregando…</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
