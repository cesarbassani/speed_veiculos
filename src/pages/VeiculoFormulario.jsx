import { useState } from 'react';
import { supabase } from '../supabase';
import { brl, num, hoje } from '../lib/format';
import { SITUACOES, LOCAIS, COMBUSTIVEIS, MARCAS } from '../lib/veiculos';

const TEXTOS = ['marca', 'modelo', 'cor', 'combustivel', 'local', 'situacao', 'placa', 'dono', 'opcionais', 'obs'];
const INTEIROS = ['ano_fab', 'ano_mod', 'km'];
const MAIUSCULOS = ['marca', 'modelo', 'cor', 'placa', 'dono'];

export default function VeiculoFormulario({ inicial, aoSalvar, cancelar }) {
  const edicao = Boolean(inicial?.id);
  const [f, setF] = useState(() => ({
    marca: inicial?.marca ?? '',
    modelo: inicial?.modelo ?? '',
    ano_fab: inicial?.ano_fab == null ? '' : String(inicial.ano_fab),
    ano_mod: inicial?.ano_mod == null ? '' : String(inicial.ano_mod),
    cor: inicial?.cor ?? '',
    combustivel: inicial?.combustivel ?? 'Flex',
    km: inicial?.km == null ? '' : String(inicial.km),
    placa: inicial?.placa ?? '',
    valor: inicial?.valor == null ? '' : String(inicial.valor),
    opcionais: inicial?.opcionais ?? '',
    local: inicial?.local ?? 'Pátio',
    situacao: inicial?.situacao ?? 'Disponível',
    entrada: inicial?.entrada ?? hoje(),
    dono: inicial?.dono ?? '',
    obs: inicial?.obs ?? '',
  }));
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  const campo = (k, extra = {}) => ({ value: f[k], onChange: (e) => setF((a) => ({ ...a, [k]: e.target.value })), ...extra });

  const salvar = async (e) => {
    e.preventDefault();
    setErro('');
    setSalvando(true);
    const linha = { valor: num(f.valor), entrada: f.entrada || null };
    for (const k of TEXTOS) linha[k] = MAIUSCULOS.includes(k) ? f[k].trim().toUpperCase() : f[k].trim();
    for (const k of INTEIROS) linha[k] = f[k] === '' ? null : Math.round(num(f[k]));
    // Saiu de "Vendido" pela edição: limpa a data da venda.
    if (linha.situacao !== 'Vendido') linha.vendido_em = null;
    else if (!inicial?.vendido_em) linha.vendido_em = hoje();
    const { error } = edicao
      ? await supabase.from('veiculos').update(linha).eq('id', inicial.id)
      : await supabase.from('veiculos').insert(linha);
    setSalvando(false);
    if (error) {
      console.error(error);
      setErro('O veículo não foi salvo. Confira os campos e tente de novo.');
      return;
    }
    aoSalvar(edicao ? 'Veículo atualizado.' : 'Veículo salvo.', linha);
  };

  return (
    <section>
      <div className="sv-head">
        <div>
          <h1 className="sv-h1">{edicao ? 'Editar veículo' : 'Cadastro de veículo'}</h1>
          <p className="sv-lead">Dados do veículo à venda, no pátio ou com o cliente.</p>
        </div>
      </div>
      {erro && <p className="sv-note bad">{erro}</p>}
      <form className="sv-form" onSubmit={salvar}>
        <div className="sv-card">
          <div className="sv-fs">
            <h4>Veículo</h4>
            <label className="sv-f">Marca<input type="text" {...campo('marca')} list="dl-marcas" required /></label>
            <label className="sv-f w4">Modelo e versão<input type="text" {...campo('modelo')} required placeholder="Ex.: S10 LTZ 2.8 4X4 AT" /></label>
            <label className="sv-f w1">Ano fab.<input type="number" {...campo('ano_fab')} min="1950" max="2100" inputMode="numeric" /></label>
            <label className="sv-f w1">Ano mod.<input type="number" {...campo('ano_mod')} min="1950" max="2100" inputMode="numeric" /></label>
            <label className="sv-f">Cor<input type="text" {...campo('cor')} /></label>
            <label className="sv-f">
              Combustível
              <select {...campo('combustivel')}>
                {COMBUSTIVEIS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="sv-f">KM<input type="number" {...campo('km')} min="0" step="1" inputMode="numeric" /></label>
            <label className="sv-f">Placa<input type="text" {...campo('placa')} maxLength={8} placeholder="ABC-1D23" /></label>
            <label className="sv-f">Valor pedido (R$)<input type="number" {...campo('valor')} min="0" step="0.01" inputMode="decimal" required /></label>
            <label className="sv-f" style={{ gridColumn: '1 / -1' }}>Opcionais<input type="text" {...campo('opcionais')} placeholder="Ex.: completo, automático, couro" /></label>
          </div>

          <div className="sv-fs">
            <h4>Situação</h4>
            <label className="sv-f">
              Local
              <select {...campo('local')}>
                {LOCAIS.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            <label className="sv-f">
              Situação
              <select {...campo('situacao')}>
                {SITUACOES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="sv-f">Data de entrada<input type="date" {...campo('entrada')} /></label>
            <label className="sv-f w3">Dono / consignador<input type="text" {...campo('dono')} placeholder="Em branco se for da loja" /></label>
            <label className="sv-f w3">Observações<input type="text" {...campo('obs')} /></label>
          </div>

          <div className="sv-acts">
            <button type="submit" className="sv-btn sv-btn-or" disabled={salvando}>
              {salvando ? 'Salvando…' : edicao ? 'Salvar alterações' : 'Salvar veículo'}
            </button>
            <button type="button" className="sv-btn sv-btn-o" onClick={cancelar}>Cancelar</button>
          </div>
          <datalist id="dl-marcas">
            {MARCAS.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </div>

        <aside className="sv-sum">
          <h3>Resumo do veículo</h3>
          <div>
            <div><span>Veículo</span><b>{[f.marca, f.modelo].map((x) => x.trim()).filter(Boolean).join(' ') || '—'}</b></div>
            <div><span>Ano</span><b>{[f.ano_fab, f.ano_mod].filter(Boolean).join('/') || '—'}</b></div>
            <div><span>Valor pedido</span><b>{brl(num(f.valor))}</b></div>
            <div><span>Local</span><b>{f.local}</b></div>
            <div><span>Situação</span><b>{f.situacao}</b></div>
          </div>
          <p>Veículo "Com o cliente" é consignado e continua com o dono até a venda.</p>
        </aside>
      </form>
    </section>
  );
}
