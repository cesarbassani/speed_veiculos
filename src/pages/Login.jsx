import { useState } from 'react';
import { supabase } from '../supabase';

// Só existe entrada: não há cadastro nem "esqueci a senha".
// O usuário ADMIN é criado manualmente no painel do Supabase.
export default function Login() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const entrar = async (e) => {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
    setEnviando(false);
    if (error) setErro('Usuário ou senha incorretos.');
  };

  return (
    <div className="sv-login">
      <form className="sv-login-card" onSubmit={entrar}>
        <img src="/speed-logo.png" alt="Logomarca Speed Veículos" />
        <h1>
          Speed <i>Veículos</i>
        </h1>
        <p>Gestão comercial · acesso restrito</p>
        <label className="sv-f">
          E-mail
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required autoFocus />
        </label>
        <label className="sv-f">
          Senha
          <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" required />
        </label>
        {erro && <p className="sv-note bad">{erro}</p>}
        <button type="submit" className="sv-btn sv-btn-or" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}
