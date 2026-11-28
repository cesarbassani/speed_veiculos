import { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import {
  ESTADOS_CIVIS, CLIENTE_TEXTO, CAMPOS_DATA, CLIENTE_VALOR, mascaraCpf, mascaraCep, mascaraFone, cpfValido,
} from '../lib/egv';

// Página pública aberta pelo link enviado ao cliente (/ficha/<código>).
// Não usa login. Só consegue: (1) perguntar se o link vale e (2) enviar os dados.
// Nada do que já foi enviado é devolvido para esta página.

const MASCARAS = {
  cpf: mascaraCpf, cep: mascaraCep, empresa_cep: mascaraCep,
  telefone_fixo: mascaraFone, celular: mascaraFone, empresa_telefone: mascaraFone,
};
const VAZIO = Object.fromEntries([...CLIENTE_TEXTO, ...CAMPOS_DATA, ...CLIENTE_VALOR].map((k) => [k, '']));

export default function FichaPublica({ token }) {
  const [estado, setEstado] = useState('carregando'); // carregando | form | invalido | enviado
  const [nome, setNome] = useState('');
  const [f, setF] = useState(VAZIO);
  const [aceite, setAceite] = useState(false);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let vivo = true;
    (async () => {
      if (!supabase) return setEstado('invalido');
      const { data, error } = await supabase.rpc('egv_convite_ver', { p_token: token });
      if (!vivo) return;
      if (error || !data?.valido) setEstado('invalido');
      else {
        setNome(data.primeiro_nome || '');
        setEstado('form');
      }
    })();
    return () => {
      vivo = false;
    };
  }, [token]);

  const campo = (k, extra = {}) => ({
    value: f[k],
    onChange: (e) => setF((a) => ({ ...a, [k]: MASCARAS[k] ? MASCARAS[k](e.target.value) : e.target.value })),
    ...extra,
  });

  const enviar = async (e) => {
    e.preventDefault();
    setErro('');
    if (!cpfValido(f.cpf)) {
      setErro('O CPF informado não é válido. Confira os números.');
      return;
    }
    setEnviando(true);
    const dados = {};
    for (const k of [...CLIENTE_TEXTO, ...CAMPOS_DATA]) dados[k] = f[k].trim();
    for (const k of CLIENTE_VALOR) dados[k] = f[k] === '' ? '' : Number(f[k]).toFixed(2);
    const { data, error } = await supabase.rpc('egv_convite_enviar', { p_token: token, p_dados: dados });
    setEnviando(false);
    if (error || data !== true) {
      setErro('Não foi possível enviar. Confira os dados e tente de novo. Se o link já foi usado ou venceu, peça outro à Speed Veículos.');
      return;
    }
    setEstado('enviado');
    window.scrollTo(0, 0);
  };

  return (
    <div className="sv sv-pub">
      <header className="sv-top">
        <div className="sv-wrap sv-top-in">
          <span className="sv-brand">
            <img className="sv-logo" src="/speed-logo.png" alt="Logomarca Speed Veículos" />
            <span>
              <b>Speed <i>Veículos</i></b>
              <small>Ficha cadastral</small>
            </span>
          </span>
        </div>
      </header>
      <main className="sv-wrap sv-main">
        <div className="sv-cli">
          {estado === 'carregando' && <p className="sv-lead" style={{ textAlign: 'center' }}>Carregando…</p>}

          {estado === 'invalido' && (
            <div className="sv-card sv-fim">
              <b>Link indisponível</b>
              Este link já foi usado ou está vencido. Peça um novo link à Speed Veículos.
            </div>
          )}

          {estado === 'enviado' && (
            <div className="sv-card sv-fim">
              <b>Dados enviados</b>
              Recebemos sua ficha. A equipe da Speed Veículos vai conferir e entrar em contato. Você já pode fechar esta página.
            </div>
          )}

          {estado === 'form' && (
            <>
              <div className="sv-cli-topo">
                <h1>Ficha cadastral</h1>
                <p>
                  Olá{nome ? `, ${nome}` : ''}. Preencha seus dados para dar andamento ao seu empréstimo com garantia de veículo.
                </p>
              </div>
              {erro && <p className="sv-note bad">{erro}</p>}
              <form className="sv-card" onSubmit={enviar}>
                <div className="sv-fs">
                  <h4>Dados pessoais</h4>
                  <label className="sv-f">Nome completo<input type="text" {...campo('nome')} required autoComplete="name" maxLength={200} /></label>
                  <label className="sv-f m">CPF<input type="text" {...campo('cpf')} required inputMode="numeric" placeholder="000.000.000-00" /></label>
                  <label className="sv-f m">Data de nascimento<input type="date" {...campo('nascimento')} required /></label>
                  <label className="sv-f m">RG<input type="text" {...campo('rg')} maxLength={30} /></label>
                  <label className="sv-f m">Data de emissão<input type="date" {...campo('rg_emissao')} /></label>
                  <label className="sv-f">E-mail<input type="email" {...campo('email')} autoComplete="email" maxLength={200} /></label>
                  <label className="sv-f">Nome da mãe<input type="text" {...campo('mae')} maxLength={200} /></label>
                  <label className="sv-f">Nome do pai<input type="text" {...campo('pai')} maxLength={200} /></label>
                  <label className="sv-f m">Nasceu em<input type="text" {...campo('naturalidade')} placeholder="Cidade / UF" maxLength={100} /></label>
                  <label className="sv-f m">
                    Estado civil
                    <select {...campo('estado_civil')}>
                      <option value="">Selecione</option>
                      {ESTADOS_CIVIS.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="sv-fs">
                  <h4>Endereço e contato</h4>
                  <label className="sv-f m">CEP<input type="text" {...campo('cep')} inputMode="numeric" placeholder="00000-000" /></label>
                  <label className="sv-f m">Nº<input type="text" {...campo('numero')} maxLength={20} /></label>
                  <label className="sv-f">Endereço<input type="text" {...campo('endereco')} maxLength={200} /></label>
                  <label className="sv-f">Bairro<input type="text" {...campo('bairro')} maxLength={100} /></label>
                  <label className="sv-f m">Cidade<input type="text" {...campo('cidade')} maxLength={100} /></label>
                  <label className="sv-f m">UF<input type="text" {...campo('uf')} maxLength={2} /></label>
                  <label className="sv-f">Tempo de residência<input type="text" {...campo('tempo_residencia')} placeholder="Ex.: 5 anos" maxLength={50} /></label>
                  <label className="sv-f m">Celular<input type="tel" {...campo('celular')} required placeholder="(67) 90000-0000" /></label>
                  <label className="sv-f m">Telefone fixo<input type="tel" {...campo('telefone_fixo')} /></label>
                </div>

                <div className="sv-fs">
                  <h4>Trabalho e renda</h4>
                  <label className="sv-f">Trabalha em<input type="text" {...campo('empresa')} maxLength={200} /></label>
                  <label className="sv-f m">Cargo<input type="text" {...campo('cargo')} maxLength={100} /></label>
                  <label className="sv-f m">Tempo de serviço<input type="text" {...campo('tempo_servico')} placeholder="Ex.: 3 anos" maxLength={50} /></label>
                  <label className="sv-f m">Telefone do trabalho<input type="tel" {...campo('empresa_telefone')} /></label>
                  <label className="sv-f m">CEP<input type="text" {...campo('empresa_cep')} inputMode="numeric" /></label>
                  <label className="sv-f">Endereço do trabalho<input type="text" {...campo('empresa_endereco')} maxLength={200} /></label>
                  <label className="sv-f m">Nº<input type="text" {...campo('empresa_numero')} maxLength={20} /></label>
                  <label className="sv-f m">Bairro<input type="text" {...campo('empresa_bairro')} maxLength={100} /></label>
                  <label className="sv-f m">Salário (R$)<input type="number" {...campo('salario')} min="0" max="9999999" step="0.01" inputMode="decimal" /></label>
                  <label className="sv-f m">Outras rendas (R$)<input type="number" {...campo('outras_rendas')} min="0" max="9999999" step="0.01" inputMode="decimal" /></label>
                </div>

                <label className="sv-aceite">
                  <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} required />
                  <span>
                    Autorizo a Speed Veículos a usar estes dados para análise e contratação do meu empréstimo com garantia
                    de veículo, inclusive o envio às instituições financeiras parceiras.
                  </span>
                </label>
                <button type="submit" className="sv-btn sv-btn-or" disabled={enviando}>
                  {enviando ? 'Enviando…' : 'Enviar meus dados'}
                </button>
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
