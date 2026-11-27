import { useEffect, useState } from 'react';
import { TIPOS, mesNome } from './lib/format';

export const Chip = ({ tipo, longo }) => (
  <span className={`sv-chip ${TIPOS[tipo]?.cls ?? ''}`}>{longo ? TIPOS[tipo]?.nome : TIPOS[tipo]?.curto}</span>
);

export const Situacao = ({ acerto }) => <span className={`sv-st s-${acerto.toLowerCase()}`}>{acerto}</span>;

export const Periodo = ({ meses, valor, onChange }) => (
  <label className="sv-per">
    Período
    <select className="sv-in" value={valor} onChange={(e) => onChange(e.target.value)}>
      <option value="">Todos os períodos</option>
      {meses.map((m) => (
        <option key={m} value={m}>
          {mesNome(m)}
        </option>
      ))}
    </select>
  </label>
);

export const Kpi = ({ rotulo, valor, sub }) => (
  <div className="sv-kpi">
    <span>{rotulo}</span>
    <b>{valor}</b>
    {sub && <small>{sub}</small>}
  </div>
);

// Botão de ação destrutiva: o primeiro clique pede confirmação, o segundo executa.
export function BotaoConfirmar({ rotulo, confirmar, onConfirm, className = 'sv-btn sv-btn-o' }) {
  const [armado, setArmado] = useState(false);
  useEffect(() => {
    if (!armado) return undefined;
    const t = setTimeout(() => setArmado(false), 4000);
    return () => clearTimeout(t);
  }, [armado]);
  return (
    <button
      type="button"
      className={`${className}${armado ? ' sv-btn-perigo' : ''}`}
      onClick={(e) => {
        e.stopPropagation();
        if (armado) {
          setArmado(false);
          onConfirm();
        } else setArmado(true);
      }}
    >
      {armado ? confirmar : rotulo}
    </button>
  );
}
