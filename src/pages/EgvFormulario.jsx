import { useState } from 'react';
import { supabase } from '../supabase';
import { brl, num, hoje } from '../lib/format';
import {
  EGV_BUCKET, EGV_STATUS, ESTADOS_CIVIS, DOCS, TAMANHO_MAX, TIPOS_ACEITOS, CAMPOS_TEXTO, CAMPOS_DATA,
  CAMPOS_VALOR, CAMPOS_MAIUSCULOS, mascaraCpf, mascaraCep, mascaraFone, cpfValido,
} from '../lib/egv';

const MASCARAS = {
  cpf: mascaraCpf, cep: mascaraCep, empresa_cep: mascaraCep,
  telefone_fixo: mascaraFone, celular: mascaraFone, empresa_telefone: mascaraFone,
};
const novoId = () =>
  crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));

// recebidaId: quando a ficha nasce de um envio do cliente, o envio sai da fila ao salvar.
export default function EgvFormulario({ inicial, recebidaId, aoSalvar, cancelar }) {
  const edicao = Boolean(inicial?.id);
  const [f, setF] = useState(() => {
    const o = { data: inicial?.data ?? hoje(), status: inicial?.status ?? 'Em andamento' };
    for (const k of [...CAMPOS_TEXTO, ...CAMPOS_DATA]) o[k] = inicial?.[k] ?? '';
    for (const k of CAMPOS_VALOR) o[k] = inicial?.[k] == null ? '' : String(inicial[k]);
    return o;
  });
  const [arquivos, setArquivos] = useState({}); // { doc_veiculo: File, doc_cnh: File }
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  const muda = (k) => (e) => {
    const v = MASCARAS[k] ? MASCARAS[k](e.target.value) : e.target.value;
    setF((a) => ({ ...a, [k]: v }));
  };
  const campo = (k, extra = {}) => ({ value: f[k], onChange: muda(k), ...extra });

  const escolher = (chave) => (e) => {
    const arq = e.target.files?.[0];
    setErro('');
    if (!arq) return;
    if (!TIPOS_ACEITOS.includes(arq.type)) {
      e.target.value = '';
      setErro('Envie o documento em PDF, JPG, PNG ou WEBP.');
      return;
    }
    if (arq.size > TAMANHO_MAX) {
      e.target.value = '';
      setErro('O arquivo passa de 10 MB. Reduza o tamanho e envie de novo.');
      return;
    }
    setArquivos((a) => ({ ...a, [chave]: arq }));
  };

  const temDoc = (chave) => Boolean(arquivos[chave] || inicial?.[`${chave}_path`]);
  const docs = DOCS.filter((d) => temDoc(d.chave)).length;

  const salvar = async (e) => {
    e.preventDefault();
    setErro('');
    if (f.cpf && !cpfValido(f.cpf)) {
      setErro('O CPF informado não é válido. Confira os números.');
      return;
    }
    setSalvando(true);
    const id = inicial?.id ?? novoId();
    const enviados = [];
    try {
      const linha = { id, data: f.data, status: f.status };
      for (const k of CAMPOS_TEXTO) linha[k] = CAMPOS_MAIUSCULOS.includes(k) ? f[k].trim().toUpperCase() : f[k].trim();
      for (const k of CAMPOS_DATA) linha[k] = f[k] || null;
      for (const k of CAMPOS_VALOR) linha[k] = f[k] === '' ? null : num(f[k]);

      // 1. Envia os documentos novos para o bucket privado (pasta = id da ficha).
      const antigos = [];
      for (const d of DOCS) {
        const arq = arquivos[d.chave];
        if (!arq) continue;
        const ext = (arq.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
        const caminho = `${id}/${d.chave}-${Date.now()}.${ext}`;
        const up = await supabase.storage.from(EGV_BUCKET).upload(caminho, arq, { contentType: arq.type });
        if (up.error) throw up.error;
        enviados.push(caminho);
        if (inicial?.[`${d.chave}_path`]) antigos.push(inicial[`${d.chave}_path`]);
        linha[`${d.chave}_path`] = caminho;
        linha[`${d.chave}_nome`] = arq.name;
      }

      // 2. Grava a ficha.
      const { error } = edicao
        ? await supabase.from('egv_fichas').update(linha).eq('id', id)
        : await supabase.from('egv_fichas').insert(linha);
      if (error) throw error;

      // 3. Só depois de gravar, apaga os arquivos que foram substituídos.
      if (antigos.length) await supabase.storage.from(EGV_BUCKET).remove(antigos);
      if (recebidaId) await supabase.from('egv_recebidas').delete().eq('id', recebidaId);
      aoSalvar(edicao ? 'Ficha atualizada.' : 'Ficha salva.');
    } catch (err) {
      console.error(err);
      // Não deixa arquivo órfão se a ficha não foi gravada.
      if (enviados.length) await supabase.storage.from(EGV_BUCKET).remove(enviados);
      setErro('A ficha não foi salva. Confira os campos e tente de novo.');
      setSalvando(false);
    }
  };

  return (
    <section>
      <div className="sv-head">
        <div>
          <h1 className="sv-h1">{edicao ? 'Editar ficha EGV' : 'Nova ficha EGV'}</h1>
          <p className="sv-lead">Ficha cadastral do cliente, veículo em garantia e documentos.</p>
        </div>
      </div>
      {erro && <p className="sv-note bad">{erro}</p>}
      {recebidaId && (
        <p className="sv-note ok">
          Dados enviados pelo cliente. Confira, corrija o que for preciso, complete "Veículo e proposta" e salve para
          criar a ficha.
        </p>
      )}
      <form className="sv-form t-egv" onSubmit={salvar}>
        <div className="sv-card">
          <div className="sv-fs">
            <h4>Veículo e proposta</h4>
            <label className="sv-f">Data<input type="date" {...campo('data')} required /></label>
            <label className="sv-f">
              Situação
              <select {...campo('status')}>
                {EGV_STATUS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="sv-f">Vendedor da loja<input type="text" {...campo('vendedor')} /></label>
            <label className="sv-f w3">Veículo em garantia<input type="text" {...campo('veiculo')} placeholder="Modelo, versão e ano" /></label>
            <label className="sv-f w1">Placa<input type="text" {...campo('placa')} maxLength={8} placeholder="ABC-1D23" /></label>
            <label className="sv-f">Banco / financeira<input type="text" {...campo('banco')} /></label>
            <label className="sv-f w3">Valor solicitado (R$)<input type="number" {...campo('valor_solicitado')} min="0" step="0.01" inputMode="decimal" /></label>
            <label className="sv-f w3">Valor aprovado (R$)<input type="number" {...campo('valor_aprovado')} min="0" step="0.01" inputMode="decimal" /></label>
          </div>

          <div className="sv-fs">
            <h4>Dados pessoais</h4>
            <label className="sv-f w4">Nome<input type="text" {...campo('nome')} required /></label>
            <label className="sv-f">CPF<input type="text" {...campo('cpf')} inputMode="numeric" placeholder="000.000.000-00" /></label>
            <label className="sv-f">RG<input type="text" {...campo('rg')} /></label>
            <label className="sv-f">Data de emissão<input type="date" {...campo('rg_emissao')} /></label>
            <label className="sv-f">Data de nascimento<input type="date" {...campo('nascimento')} /></label>
            <label className="sv-f w3">E-mail<input type="email" {...campo('email')} /></label>
            <label className="sv-f w3">
              Estado civil
              <select {...campo('estado_civil')}>
                <option value="">Selecione</option>
                {ESTADOS_CIVIS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="sv-f w3">Mãe<input type="text" {...campo('mae')} /></label>
            <label className="sv-f w3">Pai<input type="text" {...campo('pai')} /></label>
            <label className="sv-f w3">Nasceu em<input type="text" {...campo('naturalidade')} placeholder="Cidade / UF" /></label>
          </div>

          <div className="sv-fs">
            <h4>Endereço e contato</h4>
            <label className="sv-f w4">Endereço<input type="text" {...campo('endereco')} /></label>
            <label className="sv-f">Nº<input type="text" {...campo('numero')} /></label>
            <label className="sv-f">Bairro<input type="text" {...campo('bairro')} /></label>
            <label className="sv-f">Cidade<input type="text" {...campo('cidade')} /></label>
            <label className="sv-f w1">UF<input type="text" {...campo('uf')} maxLength={2} /></label>
            <label className="sv-f w1">CEP<input type="text" {...campo('cep')} inputMode="numeric" placeholder="00000-000" /></label>
            <label className="sv-f">Tempo de residência<input type="text" {...campo('tempo_residencia')} placeholder="Ex.: 5 anos" /></label>
            <label className="sv-f">Telefone fixo<input type="tel" {...campo('telefone_fixo')} /></label>
            <label className="sv-f">Celular<input type="tel" {...campo('celular')} placeholder="(67) 90000-0000" /></label>
          </div>

          <div className="sv-fs">
            <h4>Trabalho e renda</h4>
            <label className="sv-f w4">Trabalha em<input type="text" {...campo('empresa')} /></label>
            <label className="sv-f">Telefone<input type="tel" {...campo('empresa_telefone')} /></label>
            <label className="sv-f w3">Endereço<input type="text" {...campo('empresa_endereco')} /></label>
            <label className="sv-f w1">Nº<input type="text" {...campo('empresa_numero')} /></label>
            <label className="sv-f w1">Bairro<input type="text" {...campo('empresa_bairro')} /></label>
            <label className="sv-f w1">CEP<input type="text" {...campo('empresa_cep')} inputMode="numeric" /></label>
            <label className="sv-f w3">Cargo<input type="text" {...campo('cargo')} /></label>
            <label className="sv-f w3">Tempo de serviço<input type="text" {...campo('tempo_servico')} placeholder="Ex.: 3 anos" /></label>
            <label className="sv-f w3">Salário (R$)<input type="number" {...campo('salario')} min="0" step="0.01" inputMode="decimal" /></label>
            <label className="sv-f w3">Outras rendas (R$)<input type="number" {...campo('outras_rendas')} min="0" step="0.01" inputMode="decimal" /></label>
          </div>

          <div className="sv-fs">
            <h4>Documentos</h4>
            {DOCS.map((d) => (
              <label key={d.chave} className="sv-f sv-file">
                {d.rotulo}
                <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={escolher(d.chave)} />
                <small>
                  {arquivos[d.chave]
                    ? `Novo arquivo: ${arquivos[d.chave].name}`
                    : inicial?.[`${d.chave}_path`]
                      ? `Já enviado: ${inicial[`${d.chave}_nome`] || 'arquivo'}. Escolha outro para substituir.`
                      : 'PDF ou foto, até 10 MB'}
                </small>
              </label>
            ))}
            <p className="sv-hint">Os documentos ficam em área privada; só administradores logados conseguem abrir.</p>
          </div>

          <div className="sv-acts">
            <button type="submit" className="sv-btn sv-btn-or" disabled={salvando}>
              {salvando ? 'Salvando…' : edicao ? 'Salvar alterações' : 'Salvar ficha'}
            </button>
            <button type="button" className="sv-btn sv-btn-o" onClick={cancelar} disabled={salvando}>
              Cancelar
            </button>
          </div>
        </div>

        <aside className="sv-sum">
          <h3>Resumo da ficha</h3>
          <div>
            <div><span>Cliente</span><b>{f.nome.trim() || '—'}</b></div>
            <div><span>Veículo</span><b>{f.veiculo.trim() || '—'}</b></div>
            <div><span>Valor solicitado</span><b>{brl(num(f.valor_solicitado))}</b></div>
            <div><span>Renda informada</span><b>{brl(num(f.salario) + num(f.outras_rendas))}</b></div>
            <div><span>Documentos</span><b>{docs} de 2</b></div>
            <div className={docs === 2 ? 'ok' : 'bad'}><span>Situação</span><b>{f.status}</b></div>
          </div>
          <p>A última linha fica verde quando os dois documentos foram anexados.</p>
        </aside>
      </form>
    </section>
  );
}
