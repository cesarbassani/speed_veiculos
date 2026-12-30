import { useEffect, useState } from 'react';
import { supabase } from '../supabase';

// Lido uma única vez, quando a página abre: o link do e-mail de recuperação traz
// "type=recovery" no endereço; um link vencido ou já usado traz um código de erro.
const hash = typeof window !== 'undefined' ? window.location.hash : '';
export const veioDeRecuperacao = hash.includes('type=recovery');
export const linkInvalido = hash.includes('error_code=') || hash.includes('error=access_denied');

const MINIMO = 8;

function Cartao({ children, onSubmit }) {
  const Tag = onSubmit ? 'form' : 'div';
  return (
    <div className="sv-login">
      <Tag className="sv-login-card" onSubmit={onSubmit}>
        <img src="/speed-logo.png" alt="Logomarca Speed Veículos" />
        {children}
      </Tag>
    </div>
  );
}

// Aparece quando o link de recuperação venceu ou já foi usado.
export function LinkInvalido({ irParaLogin }) {
  return (
    <Cartao>
      <h1>Link inválido</h1>
      <p>Este link de recuperação já foi usado ou venceu. Peça um novo link ao responsável pelo sistema.</p>
      <button type="button" className="sv-btn sv-btn-or" onClick={irParaLogin}>
        Ir para o login
      </button>
    </Cartao>
  );
}

// Aparece quando a pessoa chega pelo link de recuperação: ela já está autenticada
// pelo link e só precisa escolher a nova senha.
export default function NovaSenha({ email, aoConcluir }) {
  const [senha, setSenha] = useState('');
  const [confirma, setConfirma] = useState('');
  const [mostrar, setMostrar] = useState(false);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [pronto, setPronto] = useState(false);

  // Tira o código de acesso da barra de endereço.
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname);
  }, []);

  const salvar = async (e) => {
    e.preventDefault();
    setErro('');
    if (senha.length < MINIMO) return setErro(`A senha precisa ter pelo menos ${MINIMO} caracteres.`);
    if (senha !== confirma) return setErro('As duas senhas não são iguais.');
    setSalvando(true);
    const { error } = await supabase.auth.updateUser({ password: senha });
    setSalvando(false);
    if (error) {
      console.error(error);
      const codigo = error.code || '';
      if (codigo === 'same_password') setErro('A nova senha precisa ser diferente da atual.');
      else if (codigo === 'weak_password') setErro('Senha fraca. Use uma senha mais longa, com letras e números.');
      else setErro('A senha não foi alterada. Peça um novo link e tente de novo.');
      return undefined;
    }
    setSenha('');
    setConfirma('');
    setPronto(true);
    return undefined;
  };

  if (pronto) {
    return (
      <Cartao>
        <h1>Senha alterada</h1>
        <p>A nova senha já vale para os próximos acessos.</p>
        <button type="button" className="sv-btn sv-btn-or" onClick={aoConcluir}>
          Entrar no sistema
        </button>
      </Cartao>
    );
  }

  return (
    <Cartao onSubmit={salvar}>
      <h1>Nova senha</h1>
      <p>Defina a nova senha de {email}.</p>
      <label className="sv-f">
        Nova senha
        <input
          type={mostrar ? 'text' : 'password'}
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          autoComplete="new-password"
          minLength={MINIMO}
          required
          autoFocus
        />
      </label>
      <label className="sv-f">
        Repita a nova senha
        <input
          type={mostrar ? 'text' : 'password'}
          value={confirma}
          onChange={(e) => setConfirma(e.target.value)}
          autoComplete="new-password"
          minLength={MINIMO}
          required
        />
      </label>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
        <input type="checkbox" checked={mostrar} onChange={(e) => setMostrar(e.target.checked)} />
        Mostrar as senhas
      </label>
      {erro && <p className="sv-note bad">{erro}</p>}
      <button type="submit" className="sv-btn sv-btn-or" disabled={salvando}>
        {salvando ? 'Salvando…' : 'Salvar nova senha'}
      </button>
    </Cartao>
  );
}
