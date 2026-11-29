import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { supabase, buscarTudo } from '../supabase';
import { brl, n2, int, dia, num } from '../lib/format';
import { EGV_BUCKET, EGV_STATUS, EGV_CLS, DOCS, dataCompleta, resumoEgv, quando, situacaoConvite } from '../lib/egv';
import { Kpi, BotaoConfirmar } from '../ui.jsx';
import EgvFormulario from './EgvFormulario.jsx';
import EgvLink from './EgvLink.jsx';
import EgvFichaImpressa from './EgvFichaImpressa.jsx';

const normalizar = (f) => ({
  ...f,
  valor_solicitado: f.valor_solicitado == null ? null : num(f.valor_solicitado),
  valor_aprovado: f.valor_aprovado == null ? null : num(f.valor_aprovado),
  salario: f.salario == null ? null : num(f.salario),
  outras_rendas: f.outras_rendas == null ? null : num(f.outras_rendas),
});
const junta = (lista, sep) => lista.filter(Boolean).join(sep);

export default function Egv() {
  const [fichas, setFichas] = useState([]);
  const [convites, setConvites] = useState([]);
  const [recebidas, setRecebidas] = useState([]);
  const [gerandoLink, setGerandoLink] = useState(false);
  const [recebidaId, setRecebidaId] = useState(null);
  const [imprimindo, setImprimindo] = useState(null); // ficha que está indo para a impressora
  const [estado, setEstado] = useState('carregando'); // carregando | ok | erro
  const [filtro, setFiltro] = useState('');
  const [busca, setBusca] = useState('');
  const [aberto, setAberto] = useState(null);
  const [editando, setEditando] = useState(null); // null = lista; {} = nova; ficha = edição
  const [aviso, setAviso] = useState('');
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    try {
      const [f, c, r] = await Promise.all([
        buscarTudo('egv_fichas', 'data'),
        buscarTudo('egv_convites', 'criado_em'),
        buscarTudo('egv_recebidas', 'enviado_em'),
      ]);
      setFichas(f.map(normalizar));
      setConvites(c);
      setRecebidas(r);
      setEstado('ok');
    } catch (e) {
      console.error(e);
      setEstado('erro');
    }
  }, []);
  useEffect(() => {
    // Apaga links vencidos há mais de 30 dias que nunca foram usados e então carrega a tela.
    supabase.rpc('egv_limpar_vencidos').then(carregar, carregar);
  }, [carregar]);

  // Imprimir / PDF de uma ficha: marca a página para o CSS de impressão mostrar só a ficha,
  // abre a janela de impressão e desfaz tudo quando ela fecha.
  useEffect(() => {
    if (!imprimindo) return undefined;
    const fim = () => {
      document.body.classList.remove('print-ficha');
      setImprimindo(null);
    };
    document.body.classList.add('print-ficha');
    window.addEventListener('afterprint', fim);
    const t = setTimeout(() => window.print(), 50);
    return () => {
      clearTimeout(t);
      window.removeEventListener('afterprint', fim);
      document.body.classList.remove('print-ficha');
    };
  }, [imprimindo]);

  const res = useMemo(() => resumoEgv(fichas), [fichas]);
  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return fichas.filter(
      (f) =>
        (!filtro || f.status === filtro) &&
        (!q || [f.nome, f.cpf, f.celular, f.veiculo, f.placa, f.banco].join(' ').toLowerCase().includes(q)),
    );
  }, [fichas, filtro, busca]);

  const mudarStatus = async (f, status) => {
    setErro('');
    const { error } = await supabase.from('egv_fichas').update({ status }).eq('id', f.id);
    if (error) setErro('A situação não foi alterada. Tente de novo.');
    else setFichas((l) => l.map((x) => (x.id === f.id ? { ...x, status } : x)));
  };

  const abrirDoc = async (caminho) => {
    setErro('');
    // Link temporário (60 s): o bucket é privado e só administradores conseguem gerar o link.
    const { data, error } = await supabase.storage.from(EGV_BUCKET).createSignedUrl(caminho, 60);
    if (error) setErro('Não foi possível abrir o documento.');
    else window.open(data.signedUrl, '_blank', 'noopener');
  };

  const excluir = async (f) => {
    setErro('');
    const arquivos = DOCS.map((d) => f[`${d.chave}_path`]).filter(Boolean);
    if (arquivos.length) {
      const { error } = await supabase.storage.from(EGV_BUCKET).remove(arquivos);
      if (error) {
        setErro('Os documentos não puderam ser apagados; a ficha foi mantida.');
        return;
      }
    }
    const { error } = await supabase.from('egv_fichas').delete().eq('id', f.id);
    if (error) setErro('A ficha não foi excluída. Tente de novo.');
    else {
      setAberto(null);
      carregar();
    }
  };

  // Abre a ficha já preenchida com o que o cliente enviou; ela só é criada ao salvar.
  const conferir = (r) => {
    setAviso('');
    setRecebidaId(r.id);
    setEditando({ ...r.dados, vendedor: r.vendedor });
    window.scrollTo(0, 0);
  };
  const descartar = async (r) => {
    setErro('');
    const { error } = await supabase.from('egv_recebidas').delete().eq('id', r.id);
    if (error) setErro('O envio não foi descartado. Tente de novo.');
    else carregar();
  };
  const cancelarLink = async (c) => {
    setErro('');
    const { error } = await supabase.from('egv_convites').delete().eq('id', c.id);
    if (error) setErro('O link não foi cancelado. Tente de novo.');
    else carregar();
  };

  if (gerandoLink) {
    return (
      <EgvLink
        voltar={() => {
          setGerandoLink(false);
          carregar();
        }}
      />
    );
  }

  if (editando) {
    return (
      <EgvFormulario
        key={editando.id ?? recebidaId ?? 'nova'}
        inicial={editando}
        recebidaId={recebidaId}
        cancelar={() => {
          setEditando(null);
          setRecebidaId(null);
        }}
        aoSalvar={async (texto) => {
          await carregar();
          setEditando(null);
          setRecebidaId(null);
          setFiltro('');
          setAviso(texto);
          window.scrollTo(0, 0);
        }}
      />
    );
  }

  return (
    <section>
      <div className="sv-head">
        <div>
          <h1 className="sv-h1">EGV</h1>
          <p className="sv-lead">
            Empréstimo com garantia de veículo: <b>{int(fichas.length)}</b> fichas, com{' '}
            <b>{int(res['Em andamento'].fichas)}</b> em andamento.
          </p>
        </div>
        <div className="sv-acts">
          <button type="button" className="sv-btn sv-btn-o" onClick={() => { setAviso(''); setGerandoLink(true); }}>
            Gerar link para o cliente
          </button>
          <button type="button" className="sv-btn sv-btn-or" onClick={() => { setAviso(''); setRecebidaId(null); setEditando({}); }}>
            + Nova ficha
          </button>
        </div>
      </div>
      {imprimindo && <EgvFichaImpressa ficha={imprimindo} />}
      {aviso && <p className="sv-note ok">{aviso}</p>}
      {erro && <p className="sv-note bad">{erro}</p>}
      {estado === 'erro' && (
        <p className="sv-note bad">Não foi possível carregar as fichas. Confira se o arquivo supabase/egv.sql foi aplicado.</p>
      )}

      <div className="sv-grid2 eq sv-mb" style={{ marginTop: 0 }}>
        <div className="sv-card">
          <div className="sv-card-h">
            <h3>Recebidas do cliente · {int(recebidas.length)} aguardando conferência</h3>
          </div>
          <div className="sv-scroll">
            <table className="sv-tb">
              <thead>
                <tr>
                  <th>Enviado em</th>
                  <th>Cliente</th>
                  <th>Celular</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {recebidas.map((r) => (
                  <tr key={r.id}>
                    <td>{quando(r.enviado_em)}</td>
                    <td>
                      <b>{r.dados?.nome || r.cliente_convite || '—'}</b>
                      <small>{r.dados?.cpf}</small>
                    </td>
                    <td>{r.dados?.celular || '—'}</td>
                    <td className="sv-acoes">
                      <button type="button" className="sv-link" onClick={() => conferir(r)}>
                        Conferir
                      </button>
                      <BotaoConfirmar className="sv-link" rotulo="Descartar" confirmar="Confirmar descarte" onConfirm={() => descartar(r)} />
                    </td>
                  </tr>
                ))}
                {!recebidas.length && (
                  <tr>
                    <td colSpan={4} className="sv-empty">Nenhum envio aguardando conferência.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        <div className="sv-card">
          <div className="sv-card-h">
            <h3>Links gerados</h3>
          </div>
          <div className="sv-scroll">
            <table className="sv-tb">
              <thead>
                <tr>
                  <th>Gerado em</th>
                  <th>Cliente</th>
                  <th>Situação</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {convites.map((c) => {
                  const sit = situacaoConvite(c);
                  return (
                    <tr key={c.id}>
                      <td>{quando(c.criado_em)}</td>
                      <td>
                        <b>{c.cliente}</b>
                        <small>{c.celular}</small>
                      </td>
                      <td>
                        <span className={`sv-st ${sit === 'Preenchido' ? 's-acertado' : sit === 'Vencido' ? 's-pendente' : 's-parcial'}`}>{sit}</span>
                        {sit === 'Aguardando' && <small>vale até {quando(c.expira_em)}</small>}
                      </td>
                      <td className="sv-acoes">
                        {sit !== 'Preenchido' && (
                          <BotaoConfirmar className="sv-link" rotulo={sit === 'Vencido' ? 'Remover' : 'Cancelar link'} confirmar="Confirmar" onConfirm={() => cancelarLink(c)} />
                        )}
                      </td>
                    </tr>
                  );
                })}
                {!convites.length && (
                  <tr>
                    <td colSpan={4} className="sv-empty">Nenhum link gerado ainda.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="sv-kpis lt">
        <Kpi rotulo="Em andamento" valor={int(res['Em andamento'].fichas)} sub={`Solicitado: ${brl(res['Em andamento'].solicitado)}`} />
        <Kpi rotulo="Aprovado" valor={int(res.Aprovado.fichas)} sub={`Aprovado: ${brl(res.Aprovado.aprovado)}`} />
        <Kpi rotulo="Aprovado/Negociado" valor={int(res['Aprovado/Negociado'].fichas)} sub={`Aprovado: ${brl(res['Aprovado/Negociado'].aprovado)}`} />
        <Kpi rotulo="Recusado" valor={int(res.Recusado.fichas)} sub={`Solicitado: ${brl(res.Recusado.solicitado)}`} />
      </div>

      <div className="sv-bar sv-mt">
        <div className="sv-seg" role="group" aria-label="Situação da ficha">
          <button type="button" className={`sv-pill${filtro === '' ? ' on' : ''}`} aria-pressed={filtro === ''} onClick={() => setFiltro('')}>
            Todos <b>{int(fichas.length)}</b>
          </button>
          {['Aprovado', 'Aprovado/Negociado', 'Em andamento', 'Recusado'].map((s) => (
            <button key={s} type="button" className={`sv-pill${filtro === s ? ' on' : ''}`} aria-pressed={filtro === s} onClick={() => setFiltro(s)}>
              {s} <b>{int(res[s].fichas)}</b>
            </button>
          ))}
        </div>
        <input
          className="sv-in sv-search"
          type="search"
          placeholder="Buscar cliente, CPF, veículo ou banco"
          aria-label="Buscar fichas"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>

      <div className="sv-card">
        <div className="sv-scroll">
          <table className="sv-tb">
            <thead>
              <tr>
                <th>Data</th>
                <th>Cliente</th>
                <th>Celular</th>
                <th>Veículo</th>
                <th className="n">Solicitado</th>
                <th className="n">Aprovado</th>
                <th>Banco</th>
                <th>Documentos</th>
                <th>Situação</th>
              </tr>
            </thead>
            <tbody>
              {visiveis.map((f) => (
                <Fragment key={f.id}>
                  <tr
                    className={`sv-row t-egv${aberto === f.id ? ' open' : ''}`}
                    tabIndex={0}
                    onClick={() => setAberto(aberto === f.id ? null : f.id)}
                    onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && setAberto(aberto === f.id ? null : f.id)}
                  >
                    <td>{dia(f.data)}</td>
                    <td>
                      <b>{f.nome}</b>
                      <small>{f.cpf}</small>
                    </td>
                    <td>{f.celular || '—'}</td>
                    <td>
                      <b>{f.veiculo || '—'}</b>
                      <small>{f.placa}</small>
                    </td>
                    <td className="n">{n2(f.valor_solicitado)}</td>
                    <td className="n">{n2(f.valor_aprovado)}</td>
                    <td>{f.banco || '—'}</td>
                    <td>
                      {DOCS.map((d) => (
                        <span key={d.chave} className={`sv-doc${f[`${d.chave}_path`] ? ' ok' : ''}`}>
                          {d.curto} {f[`${d.chave}_path`] ? '✓' : '—'}
                        </span>
                      ))}
                    </td>
                    <td>
                      <span className={`sv-st ${EGV_CLS[f.status] ?? ''}`}>{f.status}</span>
                    </td>
                  </tr>
                  {aberto === f.id && (
                    <tr className="sv-det">
                      <td colSpan={9}>
                        <Grupo titulo="Dados pessoais" pares={[
                          ['CPF', f.cpf], ['RG', f.rg], ['Emissão do RG', dataCompleta(f.rg_emissao)],
                          ['Nascimento', dataCompleta(f.nascimento)], ['E-mail', f.email], ['Mãe', f.mae], ['Pai', f.pai],
                          ['Nasceu em', f.naturalidade], ['Estado civil', f.estado_civil],
                        ]} />
                        <Grupo titulo="Endereço e contato" pares={[
                          ['Endereço', junta([f.endereco, f.numero], ', ')], ['Bairro', f.bairro],
                          ['Cidade / UF', junta([f.cidade, f.uf], ' / ')], ['CEP', f.cep],
                          ['Tempo de residência', f.tempo_residencia], ['Telefone fixo', f.telefone_fixo], ['Celular', f.celular],
                        ]} />
                        <Grupo titulo="Trabalho e renda" pares={[
                          ['Trabalha em', f.empresa], ['Telefone', f.empresa_telefone],
                          ['Endereço', junta([f.empresa_endereco, f.empresa_numero, f.empresa_bairro], ', ')],
                          ['CEP', f.empresa_cep], ['Cargo', f.cargo], ['Tempo de serviço', f.tempo_servico],
                          ['Salário', f.salario == null ? '' : brl(f.salario)],
                          ['Outras rendas', f.outras_rendas == null ? '' : brl(f.outras_rendas)],
                        ]} />
                        <div className="sv-egv-g">
                          <h5>Documentos</h5>
                          <div className="sv-acts">
                            {DOCS.map((d) =>
                              f[`${d.chave}_path`] ? (
                                <button key={d.chave} type="button" className="sv-btn sv-btn-o" onClick={() => abrirDoc(f[`${d.chave}_path`])}>
                                  Abrir {d.rotulo.toLowerCase()}
                                </button>
                              ) : (
                                <span key={d.chave} className="sv-doc">{d.rotulo}: não enviado</span>
                              ),
                            )}
                          </div>
                        </div>
                        <div className="sv-acts">
                          <label>
                            Situação
                            <select className="sv-in" value={f.status} onChange={(e) => mudarStatus(f, e.target.value)}>
                              {EGV_STATUS.map((s) => (
                                <option key={s}>{s}</option>
                              ))}
                            </select>
                          </label>
                          <button type="button" className="sv-btn sv-btn-o" onClick={() => { setAviso(''); setEditando(f); }}>
                            Editar ficha
                          </button>
                          <button type="button" className="sv-btn sv-btn-o" onClick={() => setImprimindo(f)}>
                            Imprimir / PDF
                          </button>
                          <BotaoConfirmar rotulo="Excluir" confirmar="Confirmar: apagar ficha e documentos" onConfirm={() => excluir(f)} />
                          {f.vendedor && <small>Vendedor: {f.vendedor}</small>}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
              {estado === 'ok' && !visiveis.length && (
                <tr>
                  <td colSpan={9} className="sv-empty">
                    {fichas.length ? 'Nenhuma ficha com este filtro.' : 'Nenhuma ficha ainda. Use "+ Nova ficha" para cadastrar a primeira.'}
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

function Grupo({ titulo, pares }) {
  return (
    <div className="sv-egv-g">
      <h5>{titulo}</h5>
      <dl>
        {pares.map(([a, b]) => (
          <div key={a}>
            <dt>{a}</dt>
            <dd>{b || '—'}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
