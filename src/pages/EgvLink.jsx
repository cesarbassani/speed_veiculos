import { useState } from 'react';
import { supabase } from '../supabase';
import { VALIDADES, mascaraFone, novoToken, sha256Hex } from '../lib/egv';

export default function EgvLink({ voltar }) {
  const [f, setF] = useState({ cliente: '', celular: '', vendedor: '', horas: '72' });
  const [pronto, setPronto] = useState(null); // { mensagem, whatsapp }
  const [erro, setErro] = useState('');
  const [gerando, setGerando] = useState(false);
  const [copiado, setCopiado] = useState(false);

  const muda = (k) => (e) => setF((a) => ({ ...a, [k]: k === 'celular' ? mascaraFone(e.target.value) : e.target.value }));

  const gerar = async (e) => {
    e.preventDefault();
    setErro('');
    setGerando(true);
    try {
      // O código vai só no link; o banco guarda apenas o hash dele.
      const token = novoToken();
      const horas = Number(f.horas) || 72;
      const cliente = f.cliente.trim().toUpperCase();
      const { error } = await supabase.from('egv_convites').insert({
        token_hash: await sha256Hex(token),
        cliente,
        celular: f.celular.trim(),
        vendedor: f.vendedor.trim().toUpperCase(),
        expira_em: new Date(Date.now() + horas * 3600 * 1000).toISOString(),
      });
      if (error) throw error;
      const link = `${window.location.origin}/ficha/${token}`;
      const validade = VALIDADES.find((v) => v.horas === horas)?.rotulo ?? `${horas} horas`;
      const mensagem =
        `Olá, ${cliente.split(' ')[0]}! Para dar andamento ao seu empréstimo com garantia de veículo, ` +
        `preencha sua ficha neste link seguro:\n${link}\n\n` +
        `O link vale por ${validade} e só pode ser usado uma vez.\nSpeed Veículos`;
      const numero = f.celular.replace(/\D/g, '');
      const destino = numero.length >= 10 ? `55${numero}` : '';
      setPronto({ mensagem, whatsapp: `https://wa.me/${destino}?text=${encodeURIComponent(mensagem)}` });
      setCopiado(false);
    } catch (err) {
      console.error(err);
      setErro('O link não foi gerado. Tente de novo.');
    }
    setGerando(false);
  };

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(pronto.mensagem);
      setCopiado(true);
    } catch {
      setErro('Não foi possível copiar. Selecione o texto e copie manualmente.');
    }
  };

  return (
    <section>
      <div className="sv-head">
        <div>
          <h1 className="sv-h1">Gerar link para o cliente</h1>
          <p className="sv-lead">O cliente preenche a ficha pelo celular, sem login. Os dados ficam em espera até você conferir.</p>
        </div>
      </div>
      {erro && <p className="sv-note bad">{erro}</p>}
      <div className="sv-card sv-estreito">
        {!pronto && (
          <form onSubmit={gerar}>
            <div className="sv-fs">
              <h4>Para quem é o link</h4>
              <label className="sv-f w4">Nome do cliente<input type="text" value={f.cliente} onChange={muda('cliente')} required /></label>
              <label className="sv-f">Celular (WhatsApp)<input type="tel" value={f.celular} onChange={muda('celular')} placeholder="(67) 90000-0000" /></label>
              <label className="sv-f w3">Vendedor da loja<input type="text" value={f.vendedor} onChange={muda('vendedor')} /></label>
              <label className="sv-f w3">
                Validade do link
                <select value={f.horas} onChange={muda('horas')}>
                  {VALIDADES.map((v) => (
                    <option key={v.horas} value={v.horas}>{v.rotulo}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="sv-acts">
              <button type="submit" className="sv-btn sv-btn-or" disabled={gerando}>{gerando ? 'Gerando…' : 'Gerar link'}</button>
              <button type="button" className="sv-btn sv-btn-o" onClick={voltar}>Voltar para EGV</button>
            </div>
          </form>
        )}
        {pronto && (
          <>
            <div className="sv-fs" style={{ marginBottom: 0 }}>
              <h4>Mensagem para enviar no WhatsApp</h4>
            </div>
            <p className="sv-msg">{pronto.mensagem}</p>
            <p className="sv-hint" style={{ marginBottom: 10 }}>
              Envie agora: por segurança o link não fica guardado no sistema e não pode ser exibido de novo. Se perder,
              cancele este e gere outro.
            </p>
            <div className="sv-acts">
              <a className="sv-btn sv-btn-or" href={pronto.whatsapp} target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a>
              <button type="button" className="sv-btn sv-btn-o" onClick={copiar}>{copiado ? 'Copiado' : 'Copiar mensagem'}</button>
              <button type="button" className="sv-btn sv-btn-o" onClick={voltar}>Voltar para EGV</button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
