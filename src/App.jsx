import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase, configurado, buscarTudo } from './supabase';
import { num } from './lib/format';
import Login from './pages/Login.jsx';
import Inicio from './pages/Inicio.jsx';
import Lancamentos from './pages/Lancamentos.jsx';
import Formulario from './pages/Formulario.jsx';
import Relatorios from './pages/Relatorios.jsx';
import Importacao from './pages/Importacao.jsx';
import Egv from './pages/Egv.jsx';
import Veiculos from './pages/Veiculos.jsx';
import { nomeVeiculo } from './lib/veiculos';
import NovaSenha, { LinkInvalido, veioDeRecuperacao, linkInvalido } from './pages/NovaSenha.jsx';

const ABAS = [
  ['inicio', 'Visão geral'],
  ['lancamentos', 'Lançamentos'],
  ['egv', 'EGV'],
  ['veiculos', 'Veículos'],
  ['relatorios', 'Relatórios'],
  ['importacao', 'Importação'],
];

const normalizar = (r) => ({
  ...r,
  valor: r.valor == null ? null : num(r.valor),
  lucro: num(r.lucro),
  retorno: num(r.retorno),
  comissao: num(r.comissao),
  loja: num(r.loja),
});

export default function App() {
  const [sessao, setSessao] = useState(undefined);
  const [recuperando, setRecuperando] = useState(veioDeRecuperacao);
  const [avisoLink, setAvisoLink] = useState(linkInvalido);

  useEffect(() => {
    if (!configurado) return undefined;
    supabase.auth.getSession().then(({ data }) => setSessao(data.session));
    const { data } = supabase.auth.onAuthStateChange((evento, s) => {
      if (evento === 'PASSWORD_RECOVERY') setRecuperando(true);
      setSessao(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!configurado) {
    return (
      <div className="sv-login">
        <div className="sv-login-card">
          <h1>Configuração pendente</h1>
          <p>
            Defina <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> (arquivo <code>.env</code> ou
            variáveis de ambiente do Netlify) e publique de novo.
          </p>
        </div>
      </div>
    );
  }
  if (sessao === undefined) return <div className="sv-login" aria-busy="true" />;
  if (!sessao && avisoLink) return <LinkInvalido irParaLogin={() => setAvisoLink(false)} />;
  if (!sessao) return <Login />;
  if (recuperando) return <NovaSenha email={sessao.user.email} aoConcluir={() => setRecuperando(false)} />;
  return <Protegido key={sessao.user.id} email={sessao.user.email} />;
}

// Só entra quem está na tabela "admins" do banco. As regras do banco já barram
// os dados de qualquer outro usuário; aqui apenas mostramos um aviso claro.
function Protegido({ email }) {
  const [admin, setAdmin] = useState(undefined);
  useEffect(() => {
    supabase.rpc('is_admin').then(({ data, error }) => setAdmin(!error && data === true));
  }, []);
  if (admin === undefined) return <div className="sv-login" aria-busy="true" />;
  if (!admin) {
    return (
      <div className="sv-login">
        <div className="sv-login-card">
          <h1>Sem acesso</h1>
          <p>O usuário {email} não está liberado como administrador.</p>
          <button type="button" className="sv-btn sv-btn-or" onClick={() => supabase.auth.signOut()}>
            Sair
          </button>
        </div>
      </div>
    );
  }
  return <Painel email={email} />;
}

function Painel({ email }) {
  const [tela, setTela] = useState('inicio');
  const [linhas, setLinhas] = useState([]);
  const [importacoes, setImportacoes] = useState([]);
  const [estado, setEstado] = useState('carregando'); // carregando | ok | erro
  const [periodo, setPeriodo] = useState(null); // null = ainda não escolhido
  const [tipo, setTipo] = useState('');
  const [editando, setEditando] = useState(null); // lançamento em edição, ou { tipo } para novo
  const [aviso, setAviso] = useState('');

  const carregar = useCallback(async () => {
    try {
      const [l, i] = await Promise.all([buscarTudo('lancamentos', 'data'), buscarTudo('importacoes', 'mes')]);
      setLinhas(l.map(normalizar));
      setImportacoes(i);
      setEstado('ok');
    } catch (e) {
      console.error(e);
      setEstado('erro');
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const meses = useMemo(() => [...new Set(linhas.map((r) => r.data.slice(0, 7)))].sort().reverse(), [linhas]);
  // Abre no mês mais recente com dados.
  const periodoAtivo = periodo ?? meses[0] ?? '';
  const doPeriodo = useMemo(
    () => (periodoAtivo ? linhas.filter((r) => r.data.slice(0, 7) === periodoAtivo) : linhas),
    [linhas, periodoAtivo],
  );

  const ir = (destino, opcoes = {}) => {
    if (opcoes.tipo !== undefined) setTipo(opcoes.tipo);
    setAviso(opcoes.aviso ?? '');
    setTela(destino);
    window.scrollTo(0, 0);
  };
  const novo = (t) => {
    setEditando({ tipo: t || 'venda' });
    ir('formulario');
  };
  const venderVeiculo = (v) => {
    setEditando({ tipo: 'venda', veiculo: nomeVeiculo(v), placa: v.placa, proprietario: v.dono, valor: v.valor, veiculo_id: v.id });
    ir('formulario');
  };
  const editar = (r) => {
    setEditando(r);
    ir('formulario');
  };
  const aoSalvar = async (mes, texto) => {
    await carregar();
    setPeriodo(mes);
    ir('lancamentos', { tipo: '', aviso: texto });
  };

  const comum = { meses, periodo: periodoAtivo, setPeriodo, ir, novo };

  return (
    <div className="sv">
      <header className="sv-top">
        <div className="sv-wrap sv-top-in">
          <button type="button" className="sv-brand" onClick={() => ir('inicio')}>
            <img className="sv-logo" src="/speed-logo.png" alt="Logomarca Speed Veículos" />
            <span>
              <b>
                Speed <i>Veículos</i>
              </b>
              <small>Gestão comercial</small>
            </span>
          </button>
          <nav className="sv-nav" aria-label="Seções">
            {ABAS.map(([id, nome]) => (
              <button
                key={id}
                type="button"
                className={`sv-tab${tela === id ? ' on' : ''}`}
                aria-current={tela === id ? 'page' : undefined}
                onClick={() => ir(id)}
              >
                {nome}
              </button>
            ))}
          </nav>
          <button type="button" className="sv-btn sv-btn-or" onClick={() => novo()}>
            + Novo lançamento
          </button>
          <button type="button" className="sv-sair" title={email} onClick={() => supabase.auth.signOut()}>
            Sair
          </button>
        </div>
      </header>

      <main className="sv-wrap sv-main">
        {estado === 'erro' && (
          <p className="sv-note bad">
            Não foi possível carregar os dados do Supabase. Confira a conexão e se o arquivo supabase/schema.sql já foi
            executado no projeto.{' '}
            <button type="button" className="sv-link" onClick={carregar}>
              Tentar de novo
            </button>
          </p>
        )}
        {estado === 'carregando' && <p className="sv-lead">Carregando…</p>}
        {estado === 'ok' && (
          <>
            {tela === 'inicio' && <Inicio linhas={doPeriodo} {...comum} />}
            {tela === 'lancamentos' && (
              <Lancamentos
                linhas={doPeriodo}
                tipo={tipo}
                setTipo={setTipo}
                aviso={aviso}
                editar={editar}
                recarregar={carregar}
                {...comum}
              />
            )}
            {tela === 'egv' && <Egv />}
            {tela === 'veiculos' && <Veiculos vender={venderVeiculo} />}
            {tela === 'relatorios' && <Relatorios linhas={doPeriodo} {...comum} />}
            {tela === 'importacao' && (
              <Importacao
                linhas={linhas}
                importacoes={importacoes}
                aoImportar={(mes, texto) => aoSalvar(mes, texto)}
                recarregar={carregar}
              />
            )}
            {tela === 'formulario' && (
              <Formulario
                key={editando?.id ?? `novo-${editando?.tipo}-${editando?.veiculo_id ?? ''}`}
                inicial={editando}
                sugestoes={linhas}
                aoSalvar={aoSalvar}
                cancelar={() => ir('lancamentos')}
              />
            )}
          </>
        )}
        <div className="sv-foot">
          <span>Speed Veículos · Gestão comercial</span>
          <span>{email}</span>
        </div>
      </main>
    </div>
  );
}
