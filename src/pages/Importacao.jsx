import { useMemo, useRef, useState } from 'react';
import { supabase, BUCKET } from '../supabase';
import { TIPOS, ORDEM_TIPOS, brl, n2, int, dia, mesNome } from '../lib/format';
import { lerPlanilha, avisosDaLinha } from '../lib/importar';
import { soma } from '../lib/resumo';
import { BotaoConfirmar } from '../ui.jsx';

const COLUNAS = [
  'data', 'tipo', 'veiculo', 'placa', 'proprietario', 'comprador', 'valor', 'lucro', 'retorno',
  'banco', 'vendedor', 'comissao', 'loja', 'consignador', 'acerto', 'obs',
];

export default function Importacao({ linhas, importacoes, aoImportar, recarregar }) {
  const arquivoRef = useRef(null);
  const [arquivo, setArquivo] = useState(null);
  const [previa, setPrevia] = useState(null); // { mes, linhas }
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const manuaisPorMes = useMemo(() => {
    const m = {};
    for (const r of linhas) if (r.origem === 'manual') m[r.data.slice(0, 7)] = (m[r.data.slice(0, 7)] ?? 0) + 1;
    return m;
  }, [linhas]);

  const analise = useMemo(() => {
    if (!previa) return null;
    const porLinha = previa.linhas.map((l) => avisosDaLinha(l, previa.mes));
    return {
      porLinha,
      erros: porLinha.filter((a) => a.erros.length).length,
      avisos: porLinha.filter((a) => a.avisos.length).length,
      total: soma(previa.linhas),
      jaExiste: importacoes.find((i) => i.mes.slice(0, 7) === previa.mes),
    };
  }, [previa, importacoes]);

  const escolher = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErro('');
    setPrevia(null);
    setOcupado(true);
    try {
      const p = await lerPlanilha(await file.arrayBuffer());
      setArquivo(file);
      setPrevia({ mes: p.mes, linhas: p.linhas });
    } catch (err) {
      console.error(err);
      setErro(err.message || 'Não foi possível ler este arquivo. Envie a planilha em .xlsx.');
    }
    setOcupado(false);
  };

  const mudaTipo = (i, tipo) =>
    setPrevia((p) => ({ ...p, linhas: p.linhas.map((l, j) => (j === i ? { ...l, tipo: tipo || null } : l)) }));

  const confirmar = async () => {
    setErro('');
    setOcupado(true);
    try {
      // 1. Backup do arquivo original (nunca é sobrescrito: cada envio ganha um nome novo).
      const carimbo = new Date().toISOString().replace(/[:.]/g, '-');
      const nome = arquivo.name.normalize('NFD').replace(/[^\w.-]+/g, '_');
      const caminho = `${previa.mes}/${carimbo}_${nome}`;
      const up = await supabase.storage.from(BUCKET).upload(caminho, arquivo, {
        contentType: arquivo.type || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      if (up.error) throw up.error;
      // 2. Grava o mês em uma única transação (troca só o que veio da planilha).
      const dados = previa.linhas.map((l) => Object.fromEntries(COLUNAS.map((c) => [c, l[c]])));
      const { error } = await supabase.rpc('importar_mes', {
        p_mes: `${previa.mes}-01`,
        p_arquivo_nome: arquivo.name,
        p_arquivo_path: caminho,
        p_linhas: dados,
      });
      if (error) throw error;
      const mes = previa.mes;
      const qtd = previa.linhas.length;
      setPrevia(null);
      setArquivo(null);
      aoImportar(mes, `${qtd} lançamentos de ${mesNome(mes)} importados da planilha.`);
    } catch (err) {
      console.error(err);
      setErro('A importação não foi concluída e nada foi alterado nos lançamentos. Tente de novo.');
    }
    setOcupado(false);
  };

  const baixar = async (imp) => {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(imp.arquivo_path, 60, { download: imp.arquivo_nome });
    if (error) setErro('Não foi possível gerar o link do backup.');
    else window.location.assign(data.signedUrl);
  };

  const desfazer = async (imp) => {
    const { error } = await supabase.from('importacoes').delete().eq('id', imp.id);
    if (error) setErro('Não foi possível desfazer a importação.');
    else recarregar();
  };

  return (
    <section>
      <div className="sv-head">
        <div>
          <h1 className="sv-h1">Importação de planilhas</h1>
          <p className="sv-lead">
            Cada mês entra como uma planilha. Reimportar um mês troca só as linhas que vieram da planilha; o que foi
            lançado à mão fica.
          </p>
        </div>
      </div>
      {erro && <p className="sv-note bad">{erro}</p>}

      {!previa && (
        <div className="sv-grid2 eq">
          <div>
            <div className="sv-card">
              <h3>Meses importados</h3>
              <div className="sv-scroll">
                <table className="sv-tb">
                  <thead>
                    <tr>
                      <th>Mês</th>
                      <th className="n">Planilha</th>
                      <th className="n">À mão</th>
                      <th>Importado em</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {importacoes.map((imp) => (
                      <tr key={imp.id}>
                        <td>
                          <b>{mesNome(imp.mes)}</b>
                          <small>{imp.arquivo_nome}</small>
                        </td>
                        <td className="n">{int(imp.linhas)}</td>
                        <td className="n">{int(manuaisPorMes[imp.mes.slice(0, 7)] ?? 0)}</td>
                        <td>{dia(imp.criado_em.slice(0, 10))}</td>
                        <td className="sv-acoes">
                          {imp.arquivo_path && (
                            <button type="button" className="sv-link" onClick={() => baixar(imp)}>
                              Baixar backup
                            </button>
                          )}
                          <BotaoConfirmar className="sv-link" rotulo="Desfazer" confirmar="Confirmar: apagar linhas da planilha" onConfirm={() => desfazer(imp)} />
                        </td>
                      </tr>
                    ))}
                    {!importacoes.length && (
                      <tr>
                        <td colSpan={5} className="sv-empty">
                          Nenhuma planilha importada ainda.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="sv-drop">
                <input ref={arquivoRef} type="file" accept=".xlsx" hidden onChange={escolher} />
                <button type="button" className="sv-btn sv-btn-or" disabled={ocupado} onClick={() => arquivoRef.current?.click()}>
                  {ocupado ? 'Lendo…' : 'Selecionar planilha do mês (.xlsx)'}
                </button>
                <p>Você verá uma prévia antes de gravar. O arquivo original fica guardado como backup.</p>
              </div>
            </div>
          </div>
          <div className="sv-card">
            <h3>Como a planilha é lida</h3>
            <p>A cor da linha (colunas A e B) define o tipo de operação:</p>
            <ul className="sv-leg">
              <li className="t-fin">
                <span className="sv-sw" />
                Amarelo: financiamento/refin.
              </li>
              <li className="t-ven">
                <span className="sv-sw" />
                Verde: venda
              </li>
              <li className="t-rep">
                <span className="sv-sw" />
                Azul: repasse
              </li>
            </ul>
            <dl className="sv-map">
              <dt>DATA, VEICULOS, PLACA</dt>
              <dd>Data, veículo e placa</dd>
              <dt>VENDEDOR (1ª coluna)</dt>
              <dd>Proprietário / vendedor do veículo</dd>
              <dt>COMPRADOR</dt>
              <dd>Comprador</dd>
              <dt>VENDA/FIN</dt>
              <dd>Valor vendido ou financiado</dd>
              <dt>LUCRO, RETORNO, BANCO</dt>
              <dd>Lucro, retorno do banco e banco (0 = sem banco)</dd>
              <dt>VENDEDOR (2ª coluna)</dt>
              <dd>Vendedor da loja</dd>
              <dt>R$ VENDEDOR, LOJA</dt>
              <dd>Comissão do vendedor e parcela da loja</dd>
              <dt>CONSIGNADOR</dt>
              <dd>Consignador</dd>
              <dt>Colunas N a P, sem título</dt>
              <dd>Situação do acerto (ok = acertado, mandei = parcial, vazio = pendente) e observações</dd>
            </dl>
          </div>
        </div>
      )}

      {previa && analise && (
        <div className="sv-card">
          <div className="sv-card-h">
            <h3>Prévia · {arquivo?.name}</h3>
            <label className="sv-per">
              Mês da planilha
              <input className="sv-in" type="month" value={previa.mes} onChange={(e) => setPrevia((p) => ({ ...p, mes: e.target.value }))} required />
            </label>
          </div>
          <div className="sv-kpis lt sv-mb">
            <div className="sv-kpi">
              <span>Linhas lidas</span>
              <b>{int(analise.total.operacoes)}</b>
            </div>
            <div className="sv-kpi">
              <span>Volume</span>
              <b>{brl(analise.total.volume)}</b>
            </div>
            <div className="sv-kpi">
              <span>Parcela da loja</span>
              <b>{brl(analise.total.loja)}</b>
            </div>
            <div className="sv-kpi">
              <span>Com aviso / com erro</span>
              <b>
                {int(analise.avisos)} / {int(analise.erros)}
              </b>
            </div>
          </div>
          {analise.jaExiste && (
            <p className="sv-note warn">
              {mesNome(previa.mes)} já foi importado. Ao confirmar, as {int(analise.jaExiste.linhas)} linhas da planilha
              anterior serão substituídas; os {int(manuaisPorMes[previa.mes] ?? 0)} lançamentos feitos à mão continuam.
            </p>
          )}
          {analise.erros > 0 && <p className="sv-note bad">Corrija as linhas marcadas com erro antes de confirmar.</p>}
          <div className="sv-scroll sv-previa">
            <table className="sv-tb">
              <thead>
                <tr>
                  <th>Linha</th>
                  <th>Data</th>
                  <th>Veículo</th>
                  <th>Tipo</th>
                  <th className="n">Venda/Fin</th>
                  <th className="n">Lucro</th>
                  <th className="n">Retorno</th>
                  <th>Vendedor</th>
                  <th className="n">R$ vend.</th>
                  <th className="n">Loja</th>
                  <th>Conferência</th>
                </tr>
              </thead>
              <tbody>
                {previa.linhas.map((l, i) => {
                  const a = analise.porLinha[i];
                  return (
                    <tr key={l.linha} className={`sv-row ${TIPOS[l.tipo]?.cls ?? ''}`}>
                      <td>{l.linha}</td>
                      <td>{dia(l.data)}</td>
                      <td>
                        <b>{l.veiculo}</b>
                        <small>{l.placa}</small>
                      </td>
                      <td>
                        <select className="sv-in sv-in-p" value={l.tipo ?? ''} onChange={(e) => mudaTipo(i, e.target.value)} aria-label={`Tipo da linha ${l.linha}`}>
                          <option value="">Escolher…</option>
                          {ORDEM_TIPOS.map((t) => (
                            <option key={t} value={t}>
                              {TIPOS[t].curto}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="n">{n2(l.valor)}</td>
                      <td className="n">{n2(l.lucro)}</td>
                      <td className="n">{n2(l.retorno)}</td>
                      <td>{l.vendedor || '—'}</td>
                      <td className="n">{n2(l.comissao)}</td>
                      <td className="n">{n2(l.loja)}</td>
                      <td>
                        {a.erros.map((t) => (
                          <span key={t} className="sv-tag bad">
                            {t}
                          </span>
                        ))}
                        {a.avisos.map((t) => (
                          <span key={t} className="sv-tag warn">
                            {t}
                          </span>
                        ))}
                        {!a.erros.length && !a.avisos.length && <span className="sv-tag ok">ok</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="sv-acts sv-mt">
            <button type="button" className="sv-btn sv-btn-or" disabled={ocupado || analise.erros > 0 || !previa.mes} onClick={confirmar}>
              {ocupado ? 'Gravando…' : `Confirmar importação de ${previa.mes ? mesNome(previa.mes) : '…'}`}
            </button>
            <button type="button" className="sv-btn sv-btn-o" disabled={ocupado} onClick={() => setPrevia(null)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
